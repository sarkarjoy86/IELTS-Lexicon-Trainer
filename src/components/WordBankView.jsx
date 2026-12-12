import React, { useState, useMemo } from 'react';
import {
  Search,
  Volume2,
  Bookmark,
  CheckCircle2,
  Sparkles,
  Headphones,
  Layers,
  LayoutGrid,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  X,
  FileSpreadsheet,
} from 'lucide-react';
import { speakWord } from '../utils/speechEngine';

const STATUS_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'unlearned', label: 'Unlearned' },
  { id: 'mastered', label: 'Mastered' },
  { id: 'bookmarked', label: 'Bookmarked / Hard' },
  { id: 'misspelled', label: 'Frequently Misspelled' },
  { id: 'custom', label: 'My Personal Words' },
];

export default function WordBankView({
  allVocabulary,
  allCategories,
  wordStats,
  settings,
  onToggleBookmark,
  onToggleMastered,
  onOpenAiCoach,
  onStartDictation,
  onOpenCustomImporter,
}) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [speakingId, setSpeakingId] = useState(null);

  const [studyLayout, setStudyLayout] = useState('cards');
  const [deckIndex, setDeckIndex] = useState(0);
  const [hideSpellingInDeck, setHideSpellingInDeck] = useState(false);
  const [revealedInDeck, setRevealedInDeck] = useState(false);
  const [touchStartX, setTouchStartX] = useState(null);

  const filteredWords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allVocabulary.filter((item) => {
      if (selectedCategory !== 'all' && item.categoryId !== selectedCategory) {
        return false;
      }
      const st = wordStats[item.id];
      if (statusFilter === 'unlearned' && st?.mastered) return false;
      if (statusFilter === 'mastered' && !st?.mastered) return false;
      if (statusFilter === 'bookmarked' && !st?.bookmarked && item.difficulty !== 'hard') return false;
      if (statusFilter === 'misspelled' && !(st?.wrong > 0)) return false;
      if (statusFilter === 'custom' && !item.isCustom) return false;

      if (q) {
        const inWord = item.word.toLowerCase().includes(q);
        const inCat = item.categoryName.toLowerCase().includes(q);
        const inVariants = item.variants?.some((v) => v.toLowerCase().includes(q));
        return inWord || inCat || inVariants;
      }
      return true;
    });
  }, [allVocabulary, selectedCategory, statusFilter, searchQuery, wordStats]);

  const safeDeckIndex = filteredWords.length > 0 ? Math.min(deckIndex, filteredWords.length - 1) : 0;
  const currentDeckWord = filteredWords[safeDeckIndex] || null;

  const handleSpeak = (item) => {
    setSpeakingId(item.id);
    speakWord(item.word, {
      accent: settings.accent,
      rate: settings.rate,
      onEnd: () => setSpeakingId(null),
      onError: () => setSpeakingId(null),
    });
  };

  const handleNextCard = () => {
    if (!filteredWords.length) return;
    setRevealedInDeck(false);
    const nextIdx = (safeDeckIndex + 1) % filteredWords.length;
    setDeckIndex(nextIdx);
    if (settings.autoPlayAudio && filteredWords[nextIdx]) {
      handleSpeak(filteredWords[nextIdx]);
    }
  };

  const handlePrevCard = () => {
    if (!filteredWords.length) return;
    setRevealedInDeck(false);
    const prevIdx = (safeDeckIndex - 1 + filteredWords.length) % filteredWords.length;
    setDeckIndex(prevIdx);
    if (settings.autoPlayAudio && filteredWords[prevIdx]) {
      handleSpeak(filteredWords[prevIdx]);
    }
  };

  const activeCategoryMeta =
    selectedCategory === 'all'
      ? { name: `All ${allCategories.length} Categories`, wordCount: allVocabulary.length }
      : allCategories.find((c) => c.id === selectedCategory);

  return (
    <div className="flex flex-col lg:flex-row gap-5">
      {/* DESKTOP (PC) LEFT CATEGORY SIDEBAR */}
      <aside className="hidden lg:flex lg:flex-col w-68 shrink-0 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3 max-h-[calc(100vh-7.5rem)] sticky top-20">
        <div className="px-2 py-1.5 mb-2 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {allCategories.length} Categories
          </span>
          <span className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400">
            {allVocabulary.length} items
          </span>
        </div>

        <div className="overflow-y-auto space-y-1 pr-1">
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setDeckIndex(0);
            }}
            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-indigo-600 text-white shadow-xs'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            <span>All Categories</span>
            <span className="opacity-80">{allVocabulary.length}</span>
          </button>

          {allCategories.map((cat) => {
            const catWords = allVocabulary.filter((w) => w.categoryId === cat.id);
            const mastered = catWords.filter((w) => wordStats[w.id]?.mastered).length;
            const isSelected = selectedCategory === cat.id;

            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat.id);
                  setDeckIndex(0);
                }}
                className={`w-full text-left px-3 py-2 rounded-xl transition cursor-pointer ${
                  isSelected
                    ? 'bg-indigo-600 text-white shadow-xs'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                  <span className="truncate">{cat.name}</span>
                  <span className={`text-[11px] shrink-0 ${isSelected ? 'text-indigo-100' : 'text-slate-400'}`}>
                    {mastered}/{cat.wordCount}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* MAIN STUDY CONTENT (PC + MOBILE) */}
      <div className="flex-1 min-w-0 space-y-4">
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
                {activeCategoryMeta?.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Showing {filteredWords.length} vocabulary entries • Tap speaker for {settings.accent} audio
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onOpenCustomImporter}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-2xs transition cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5" />
                + Paste Excel / Words
              </button>

              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setStudyLayout('cards')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    studyLayout === 'cards'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <LayoutGrid className="w-3.5 h-3.5" /> List
                </button>
                <button
                  type="button"
                  onClick={() => setStudyLayout('flashcard')}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    studyLayout === 'flashcard'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" /> Deck
                </button>
              </div>

              <button
                type="button"
                onClick={() =>
                  onStartDictation({
                    mode: selectedCategory === 'all' ? 'smart_mission' : 'category',
                    categoryId: selectedCategory,
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
              >
                <Headphones className="w-3.5 h-3.5" />
                Dictate
              </button>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setDeckIndex(0);
                }}
                placeholder="Search any of the ~1,200+ IELTS or personal words, categories, or US/UK variants..."
                className="w-full pl-9 pr-8 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="lg:hidden">
              <select
                value={selectedCategory}
                onChange={(e) => {
                  setSelectedCategory(e.target.value);
                  setDeckIndex(0);
                }}
                aria-label="Select IELTS vocabulary category"
                className="w-full py-2.5 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-medium text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="all">All {allCategories.length} Categories ({allVocabulary.length})</option>
                {allCategories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name} ({cat.wordCount})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar">
            {STATUS_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setStatusFilter(f.id);
                  setDeckIndex(0);
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  statusFilter === f.id
                    ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredWords.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-2.5">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              {statusFilter === 'custom'
                ? 'You have not added any personal custom words yet.'
                : 'No vocabulary entries match this filter.'}
            </p>
            {statusFilter === 'custom' ? (
              <button
                type="button"
                onClick={onOpenCustomImporter}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold cursor-pointer"
              >
                + Paste Words from Excel / Word
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('all');
                  setSelectedCategory('all');
                }}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Reset all filters
              </button>
            )}
          </div>
        ) : studyLayout === 'flashcard' && currentDeckWord ? (
          <div
            onTouchStart={(e) => setTouchStartX(e.changedTouches[0].screenX)}
            onTouchEnd={(e) => {
              if (touchStartX === null) return;
              const delta = e.changedTouches[0].screenX - touchStartX;
              if (delta < -45) handleNextCard();
              if (delta > 45) handlePrevCard();
              setTouchStartX(null);
            }}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-8 shadow-sm max-w-2xl mx-auto space-y-6"
          >
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-semibold px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800">
                {currentDeckWord.categoryName}
              </span>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setHideSpellingInDeck((v) => !v);
                    setRevealedInDeck(false);
                  }}
                  className="inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400 cursor-pointer"
                >
                  {hideSpellingInDeck ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {hideSpellingInDeck ? 'Audio-First Mode' : 'Hide Spelling'}
                </button>
                <span className="font-mono-code font-semibold">
                  {safeDeckIndex + 1} / {filteredWords.length}
                </span>
              </div>
            </div>

            <div className="py-8 text-center space-y-4">
              <button
                type="button"
                onClick={() => handleSpeak(currentDeckWord)}
                className={`mx-auto w-16 h-16 rounded-2xl flex items-center justify-center shadow-md transition cursor-pointer ${
                  speakingId === currentDeckWord.id
                    ? 'bg-indigo-600 text-white scale-105'
                    : 'bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100'
                }`}
              >
                <Volume2 className="w-7 h-7" />
              </button>

              {hideSpellingInDeck && !revealedInDeck ? (
                <div className="space-y-2">
                  <p className="text-sm text-slate-500 dark:text-slate-400">
                    Listen &amp; visualize the spelling before revealing
                  </p>
                  <button
                    type="button"
                    onClick={() => setRevealedInDeck(true)}
                    className="px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 cursor-pointer"
                  >
                    Tap to Reveal Spelling
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="text-2xl sm:text-4xl font-extrabold font-mono-code tracking-tight text-slate-900 dark:text-white">
                    {currentDeckWord.word}
                  </div>
                  {currentDeckWord.variants?.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Accepted US/Variant:{' '}
                      <span className="font-mono-code">{currentDeckWord.variants.join(', ')}</span>
                    </p>
                  )}
                  {currentDeckWord.tip && (
                    <p className="text-xs text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 inline-block px-3 py-1 rounded-lg border border-amber-200 dark:border-amber-800/60">
                      💡 {currentDeckWord.tip}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-5 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handlePrevCard}
                className="flex flex-col items-center justify-center py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
                <span className="text-[10px] font-semibold mt-0.5">Prev</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleBookmark(currentDeckWord.id)}
                className={`flex flex-col items-center justify-center py-2.5 rounded-xl border transition cursor-pointer ${
                  wordStats[currentDeckWord.id]?.bookmarked
                    ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-600 dark:text-amber-400'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <Bookmark className="w-4 h-4" />
                <span className="text-[10px] font-semibold mt-0.5">Save</span>
              </button>

              <button
                type="button"
                onClick={() => onOpenAiCoach(currentDeckWord)}
                className="flex flex-col items-center justify-center py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800/60 cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                <span className="text-[10px] font-semibold mt-0.5">AI Trick</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleMastered(currentDeckWord.id)}
                className={`flex flex-col items-center justify-center py-2.5 rounded-xl border transition cursor-pointer ${
                  wordStats[currentDeckWord.id]?.mastered
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-300 dark:border-emerald-700 text-emerald-600 dark:text-emerald-400'
                    : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span className="text-[10px] font-semibold mt-0.5">Mastered</span>
              </button>

              <button
                type="button"
                onClick={handleNextCard}
                className="flex flex-col items-center justify-center py-2.5 rounded-xl bg-indigo-600 text-white hover:bg-indigo-700 transition cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
                <span className="text-[10px] font-semibold mt-0.5">Next</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {filteredWords.map((item) => {
              const st = wordStats[item.id] || {};
              const isSpeaking = speakingId === item.id;

              return (
                <div
                  key={item.id}
                  className={`rounded-2xl border p-3.5 transition flex flex-col justify-between gap-2.5 ${
                    st.mastered
                      ? 'bg-emerald-50/35 dark:bg-emerald-950/15 border-emerald-200/80 dark:border-emerald-900/50'
                      : st.wrong > 0
                        ? 'bg-rose-50/30 dark:bg-rose-950/15 border-rose-200/80 dark:border-rose-900/50'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono-code font-bold text-base text-slate-900 dark:text-white">
                            {item.word}
                          </span>
                          {item.isCustom && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300">
                              Personal
                            </span>
                          )}
                          {item.difficulty === 'hard' && (
                            <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300">
                              Trap
                            </span>
                          )}
                          {st.wrong > 0 && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 dark:bg-rose-950/80 text-rose-700 dark:text-rose-300">
                              {st.wrong}x missed
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {item.categoryName}
                          {item.variants?.length > 0 && (
                            <span className="ml-1 text-indigo-600 dark:text-indigo-400">
                              • US/Alt: {item.variants[0]}
                            </span>
                          )}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSpeak(item)}
                        aria-label={`Pronounce ${item.word}`}
                        className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition cursor-pointer ${
                          isSpeaking
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 dark:hover:bg-indigo-950/70 hover:text-indigo-600'
                        }`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>

                    {item.tip && (
                      <p className="mt-2 text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950/60 px-2.5 py-1.5 rounded-lg border border-slate-200/60 dark:border-slate-800">
                        💡 {item.tip}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800/80">
                    <button
                      type="button"
                      onClick={() => onOpenAiCoach(item, st.lastTypedWrong || '')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Memory Trick
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onToggleBookmark(item.id)}
                        title={st.bookmarked ? 'Remove bookmark' : 'Bookmark tricky word'}
                        className={`p-1.5 rounded-lg transition cursor-pointer ${
                          st.bookmarked
                            ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/60'
                            : 'text-slate-400 hover:text-amber-500 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Bookmark className="w-4 h-4" fill={st.bookmarked ? 'currentColor' : 'none'} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onToggleMastered(item.id)}
                        title={st.mastered ? 'Unmark mastered' : 'Mark as mastered'}
                        className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                          st.mastered
                            ? 'text-emerald-700 dark:text-emerald-300 bg-emerald-100/80 dark:bg-emerald-950/80'
                            : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {st.mastered ? 'Mastered' : 'Master'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
