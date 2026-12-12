import React, { useState, useEffect, useCallback } from 'react';
import {
  Puzzle,
  Headphones,
  Grid2X2,
  Volume2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { speakWord } from '../utils/speechEngine';

function pickRandom(arr, count) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, count);
}

// Realistic IELTS misspelling decoy generator for Multiple-Choice Audio Trap Quiz
function generateMisspellingDecoys(word) {
  const decoys = new Set();
  const clean = word;

  // 1. Drop a double letter (e.g. accommodation -> acommodation / accomodation)
  const doubleMatch = clean.match(/([a-z])\1/i);
  if (doubleMatch) {
    decoys.add(clean.replace(/([a-z])\1/i, '$1'));
  }

  // 2. Double a single consonant in the middle (l, m, n, r, s, t, c, p)
  const midConsonant = clean.slice(1, -1).match(/[lmnrstcp]/i);
  if (midConsonant) {
    const idx = clean.indexOf(midConsonant[0], 1);
    decoys.add(clean.slice(0, idx) + clean[idx] + clean.slice(idx));
  }

  // 3. Swap vowel pairs (ie <-> ei, ea <-> ae, ou <-> uo, ance <-> ence, ery <-> ary)
  const swaps = [
    ['ie', 'ei'],
    ['ei', 'ie'],
    ['ance', 'ence'],
    ['ence', 'ance'],
    ['ery', 'ary'],
    ['ary', 'ery'],
    ['our', 'oar'],
    ['tion', 'sion'],
    ['sion', 'tion'],
    ['ea', 'ee'],
    ['ee', 'ea'],
    ['ph', 'f'],
    ['ae', 'ea'],
  ];
  for (const [from, to] of swaps) {
    if (clean.toLowerCase().includes(from)) {
      const reg = new RegExp(from, 'i');
      decoys.add(clean.replace(reg, to));
    }
  }

  // 4. Swap two adjacent interior vowels/consonants if still need decoys
  for (let i = 1; i < clean.length - 2 && decoys.size < 5; i++) {
    if (clean[i] !== clean[i + 1] && /[a-z]/i.test(clean[i]) && /[a-z]/i.test(clean[i + 1])) {
      const mutated =
        clean.slice(0, i) + clean[i + 1] + clean[i] + clean.slice(i + 2);
      if (mutated.toLowerCase() !== clean.toLowerCase()) {
        decoys.add(mutated);
      }
    }
  }

  // Filter out the actual word and return 3 distinct decoys
  const filtered = Array.from(decoys).filter(
    (d) => d.toLowerCase() !== clean.toLowerCase()
  );

  // Fallback synthetic vowel mutation if very short word
  const vowels = ['a', 'e', 'i', 'o', 'u'];
  let vIdx = 0;
  while (filtered.length < 3) {
    const mutated = clean.replace(/[aeiou]/i, vowels[vIdx % vowels.length]);
    if (mutated.toLowerCase() !== clean.toLowerCase() && !filtered.includes(mutated)) {
      filtered.push(mutated);
    } else {
      filtered.push(clean + (vIdx === 0 ? 'e' : 's'));
    }
    vIdx++;
  }

  return pickRandom([...filtered.slice(0, 3), clean], 4);
}

// Masks 2-3 tricky interior letters for Missing-Letter Drill
function createMissingLetterPuzzle(word) {
  const chars = word.split('');
  const candidateIndices = [];
  for (let i = 1; i < chars.length - 1; i++) {
    if (/[a-z]/i.test(chars[i])) {
      candidateIndices.push(i);
    }
  }
  const blankCount = Math.min(3, Math.max(1, Math.floor(candidateIndices.length / 3)));
  const chosen = new Set(pickRandom(candidateIndices, blankCount));
  return {
    chars,
    blankIndices: Array.from(chosen).sort((a, b) => a - b),
  };
}

export default function QuickDrillsView({
  allVocabulary,
  settings,
  onRecordAttempt,
  onOpenAiCoach,
}) {
  const [activeDrill, setActiveDrill] = useState('mcq'); // 'mcq' | 'missing' | 'matching'

  // --- 1. AUDIO 4-CHOICE TRAP QUIZ STATE ---
  const [mcqItem, setMcqItem] = useState(null);
  const [mcqOptions, setMcqOptions] = useState([]);
  const [mcqPicked, setMcqPicked] = useState(null);
  const [mcqScore, setMcqScore] = useState({ right: 0, total: 0 });

  const nextMcqQuestion = useCallback(() => {
    const pool = allVocabulary.filter((v) => v.word.length >= 5);
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setMcqItem(chosen);
    setMcqOptions(generateMisspellingDecoys(chosen.word));
    setMcqPicked(null);
    if (settings.autoPlayAudio) {
      speakWord(chosen.word, { accent: settings.accent, rate: settings.rate });
    }
  }, [allVocabulary, settings.accent, settings.autoPlayAudio, settings.rate]);

  // --- 2. MISSING-LETTER DRILL STATE ---
  const [missingItem, setMissingItem] = useState(null);
  const [puzzle, setPuzzle] = useState(null);
  const [blankValues, setBlankValues] = useState({});
  const [missingChecked, setMissingChecked] = useState(null);

  const nextMissingPuzzle = useCallback(() => {
    const pool = allVocabulary.filter((v) => v.word.length >= 6 && !v.word.includes(' '));
    const chosen = pool[Math.floor(Math.random() * pool.length)];
    setMissingItem(chosen);
    setPuzzle(createMissingLetterPuzzle(chosen.word));
    setBlankValues({});
    setMissingChecked(null);
    if (settings.autoPlayAudio) {
      speakWord(chosen.word, { accent: settings.accent, rate: settings.rate });
    }
  }, [allVocabulary, settings.accent, settings.autoPlayAudio, settings.rate]);

  // --- 3. AUDIO-TO-SPELLING MATCHING GAME STATE ---
  const [matchPairs, setMatchPairs] = useState([]);
  const [shuffledWords, setShuffledWords] = useState([]);
  const [selectedAudioId, setSelectedAudioId] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [wrongFlashId, setWrongFlashId] = useState(null);

  const initMatchBoard = useCallback(() => {
    const six = pickRandom(allVocabulary, 6);
    setMatchPairs(six);
    setShuffledWords(pickRandom(six, 6));
    setSelectedAudioId(null);
    setMatchedIds([]);
    setWrongFlashId(null);
  }, [allVocabulary]);

  useEffect(() => {
    if (activeDrill === 'mcq' && !mcqItem) nextMcqQuestion();
    if (activeDrill === 'missing' && !missingItem) nextMissingPuzzle();
    if (activeDrill === 'matching' && matchPairs.length === 0) initMatchBoard();
  }, [activeDrill, mcqItem, missingItem, matchPairs.length, nextMcqQuestion, nextMissingPuzzle, initMatchBoard]);

  const handlePickMcq = (opt) => {
    if (mcqPicked || !mcqItem) return;
    setMcqPicked(opt);
    const isCorrect = opt === mcqItem.word;
    setMcqScore((s) => ({ right: s.right + (isCorrect ? 1 : 0), total: s.total + 1 }));
    onRecordAttempt(mcqItem, { isCorrect, typed: opt });
  };

  const handleCheckMissing = (e) => {
    e.preventDefault();
    if (!missingItem || !puzzle) return;
    if (missingChecked !== null) {
      nextMissingPuzzle();
      return;
    }
    const reconstructed = puzzle.chars
      .map((ch, idx) => (puzzle.blankIndices.includes(idx) ? blankValues[idx] || '_' : ch))
      .join('');
    const isCorrect = reconstructed.toLowerCase() === missingItem.word.toLowerCase();
    setMissingChecked(isCorrect);
    onRecordAttempt(missingItem, { isCorrect, typed: reconstructed });
  };

  const handleSelectAudioTile = (item) => {
    if (matchedIds.includes(item.id)) return;
    setSelectedAudioId(item.id);
    speakWord(item.word, { accent: settings.accent, rate: settings.rate });
  };

  const handleSelectSpellingTile = (item) => {
    if (!selectedAudioId || matchedIds.includes(item.id)) return;
    if (item.id === selectedAudioId) {
      setMatchedIds((prev) => [...prev, item.id]);
      setSelectedAudioId(null);
      onRecordAttempt(item, { isCorrect: true, typed: item.word });
    } else {
      setWrongFlashId(item.id);
      setTimeout(() => setWrongFlashId(null), 550);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Drill Selector Tabs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          {
            id: 'mcq',
            title: 'Audio 4-Choice Trap Quiz',
            desc: 'Spot the true IELTS spelling among realistic decoys',
            icon: Headphones,
          },
          {
            id: 'missing',
            title: 'Missing-Letter Drill',
            desc: 'Fill in tricky interior vowel & consonant clusters',
            icon: Puzzle,
          },
          {
            id: 'matching',
            title: 'Audio ↔ Word Match',
            desc: 'Listen to 6 spoken clips and pair with exact spellings',
            icon: Grid2X2,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeDrill === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveDrill(tab.id)}
              className={`text-left p-3.5 rounded-2xl border transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 text-slate-800 dark:text-slate-200 hover:border-indigo-400'
              }`}
            >
              <div className="flex items-center gap-2 font-bold text-sm">
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.title}</span>
              </div>
              <p className={`text-[11px] mt-1 ${active ? 'text-indigo-100' : 'text-slate-500 dark:text-slate-400'}`}>
                {tab.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* 1. AUDIO 4-CHOICE DECOY QUIZ */}
      {activeDrill === 'mcq' && mcqItem && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 space-y-6">
          <div className="flex items-center justify-between text-xs">
            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-slate-600 dark:text-slate-300">
              Category: {mcqItem.categoryName}
            </span>
            <span className="font-bold text-emerald-600 dark:text-emerald-400">
              Score: {mcqScore.right} / {mcqScore.total}
            </span>
          </div>

          <div className="text-center space-y-3">
            <button
              type="button"
              onClick={() =>
                speakWord(mcqItem.word, { accent: settings.accent, rate: settings.rate })
              }
              className="mx-auto w-16 h-16 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-md transition cursor-pointer"
            >
              <Volume2 className="w-7 h-7" />
            </button>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Listen carefully and choose the <strong>only correctly spelled</strong> IELTS word:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {mcqOptions.map((opt) => {
              const isTrue = opt === mcqItem.word;
              const isSelected = mcqPicked === opt;
              let btnStyle =
                'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:border-indigo-400';

              if (mcqPicked) {
                if (isTrue) {
                  btnStyle =
                    'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 text-emerald-800 dark:text-emerald-200 ring-2 ring-emerald-500/20';
                } else if (isSelected) {
                  btnStyle =
                    'bg-rose-50 dark:bg-rose-950/60 border-rose-500 text-rose-800 dark:text-rose-200';
                } else {
                  btnStyle = 'opacity-50 bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800';
                }
              }

              return (
                <button
                  key={opt}
                  type="button"
                  disabled={Boolean(mcqPicked)}
                  onClick={() => handlePickMcq(opt)}
                  className={`p-4 rounded-xl border-2 font-mono-code font-bold text-base sm:text-lg flex items-center justify-between transition cursor-pointer ${btnStyle}`}
                >
                  <span>{opt}</span>
                  {mcqPicked && isTrue && <CheckCircle2 className="w-5 h-5 text-emerald-500" />}
                  {mcqPicked && isSelected && !isTrue && <XCircle className="w-5 h-5 text-rose-500" />}
                </button>
              );
            })}
          </div>

          {mcqPicked && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => onOpenAiCoach(mcqItem, mcqPicked === mcqItem.word ? '' : mcqPicked)}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <Sparkles className="w-4 h-4" />
                Explain with Gemini AI Coach
              </button>

              <button
                type="button"
                onClick={nextMcqQuestion}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
              >
                Next Challenge <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      )}

      {/* 2. MISSING-LETTER TRAP DRILL */}
      {activeDrill === 'missing' && missingItem && puzzle && (
        <form
          onSubmit={handleCheckMissing}
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-7 space-y-6 text-center"
        >
          <div className="flex items-center justify-between text-xs">
            <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold text-slate-600 dark:text-slate-300">
              {missingItem.categoryName}
            </span>
            <button
              type="button"
              onClick={nextMissingPuzzle}
              className="inline-flex items-center gap-1 text-slate-500 hover:text-indigo-600 font-semibold cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Skip
            </button>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() =>
                speakWord(missingItem.word, { accent: settings.accent, rate: settings.rate })
              }
              className="mx-auto w-14 h-14 rounded-2xl bg-indigo-600 hover:bg-indigo-700 text-white flex items-center justify-center shadow-sm transition cursor-pointer"
            >
              <Volume2 className="w-6 h-6" />
            </button>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Fill in the missing letters to complete the IELTS word:
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1.5 font-mono-code text-xl sm:text-2xl font-bold">
            {puzzle.chars.map((ch, idx) => {
              const isBlank = puzzle.blankIndices.includes(idx);
              if (!isBlank) {
                return (
                  <span
                    key={idx}
                    className="w-9 h-11 sm:w-10 sm:h-12 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 inline-flex items-center justify-center"
                  >
                    {ch}
                  </span>
                );
              }
              return (
                <input
                  key={idx}
                  type="text"
                  maxLength={1}
                  disabled={missingChecked !== null}
                  value={blankValues[idx] || ''}
                  onChange={(e) => {
                    const val = e.target.value.slice(-1);
                    setBlankValues((prev) => ({ ...prev, [idx]: val }));
                    if (val) {
                      const nextInput = e.target.nextElementSibling;
                      if (nextInput && nextInput.tagName === 'INPUT') {
                        nextInput.focus();
                      }
                    }
                  }}
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  spellCheck={false}
                  className={`w-9 h-11 sm:w-10 sm:h-12 rounded-xl text-center border-2 focus:outline-none uppercase sm:lowercase ${
                    missingChecked === null
                      ? 'border-indigo-400 bg-indigo-50/50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-200 focus:ring-2 focus:ring-indigo-500'
                      : missingChecked
                        ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300'
                        : 'border-rose-500 bg-rose-50 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300'
                  }`}
                />
              );
            })}
          </div>

          {missingChecked !== null && (
            <div className="text-sm font-semibold">
              {missingChecked ? (
                <span className="text-emerald-600 dark:text-emerald-400">
                  ✓ Spot on! Spelling: <code className="font-mono-code">{missingItem.word}</code>
                </span>
              ) : (
                <span className="text-rose-600 dark:text-rose-400">
                  ✗ Correct spelling: <code className="font-mono-code font-bold">{missingItem.word}</code>
                </span>
              )}
            </div>
          )}

          <div>
            <button
              type="submit"
              className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer"
            >
              {missingChecked === null ? 'Verify Letters' : 'Next Puzzle →'}
            </button>
          </div>
        </form>
      )}

      {/* 3. AUDIO-TO-SPELLING MATCHING SPRINT */}
      {activeDrill === 'matching' && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 sm:p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                Audio ↔ Spelling Pair Matcher
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                1. Tap an audio clip on the left • 2. Tap its matching IELTS spelling on the right
              </p>
            </div>
            <button
              type="button"
              onClick={initMatchBoard}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200 transition cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> New Board
            </button>
          </div>

          {matchedIds.length === matchPairs.length && matchPairs.length > 0 ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
              <h4 className="text-lg font-extrabold text-slate-900 dark:text-white">
                All 6 IELTS Words Matched!
              </h4>
              <button
                type="button"
                onClick={initMatchBoard}
                className="px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
              >
                Play Another Round
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:gap-5">
              {/* Left Column: Spoken Audio Clips */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Spoken Audio
                </div>
                {matchPairs.map((item, idx) => {
                  const isMatched = matchedIds.includes(item.id);
                  const isSelected = selectedAudioId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleSelectAudioTile(item)}
                      className={`w-full p-3.5 rounded-xl border-2 flex items-center justify-between text-xs sm:text-sm font-bold transition cursor-pointer ${
                        isMatched
                          ? 'opacity-40 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-700'
                          : isSelected
                            ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                            : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2">
                        <Volume2 className="w-4 h-4 shrink-0" />
                        Audio Clip #{idx + 1}
                      </span>
                      {isMatched && <CheckCircle2 className="w-4 h-4" />}
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Shuffled Written Words */}
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  IELTS Spelling
                </div>
                {shuffledWords.map((item) => {
                  const isMatched = matchedIds.includes(item.id);
                  const isWrong = wrongFlashId === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={isMatched}
                      onClick={() => handleSelectSpellingTile(item)}
                      className={`w-full p-3.5 rounded-xl border-2 text-left font-mono-code text-xs sm:text-sm font-bold truncate transition cursor-pointer ${
                        isMatched
                          ? 'opacity-40 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 text-emerald-700'
                          : isWrong
                            ? 'bg-rose-100 dark:bg-rose-950 border-rose-500 text-rose-700 dark:text-rose-300'
                            : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-900 dark:text-white hover:border-indigo-400'
                      }`}
                    >
                      {item.word}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
