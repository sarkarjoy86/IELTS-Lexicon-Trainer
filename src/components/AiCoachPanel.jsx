import React, { useState, useEffect } from 'react';
import {
  Sparkles,
  Volume2,
  Lightbulb,
  BookOpenCheck,
  Target,
  SplitSquareHorizontal,
  RefreshCw,
  X,
  WifiOff,
} from 'lucide-react';
import { fetchAiSpellingCoach } from '../utils/geminiCoach';
import { speakWord } from '../utils/speechEngine';

/**
 * Displays the 4-part Gemini AI Spelling Coach breakdown either inline (during Dictation)
 * or inside a slide-over modal (when clicking "AI Memory Trick" on any word card).
 */
export default function AiCoachPanel({
  item,
  userAttempt = '',
  settings,
  onClose,
  isModal = false,
}) {
  const [loading, setLoading] = useState(true);
  const [coachData, setCoachData] = useState(null);
  const [speakingContext, setSpeakingContext] = useState(false);

  const loadCoaching = async () => {
    if (!item) return;
    setLoading(true);
    const res = await fetchAiSpellingCoach({
      item,
      userAttempt,
      customApiKey: settings?.customApiKey || '',
    });
    setCoachData(res);
    setLoading(false);
  };

  useEffect(() => {
    loadCoaching();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, userAttempt]);

  if (!item) return null;

  const handlePlayWord = () => {
    speakWord(item.word, {
      accent: settings?.accent || 'en-GB',
      rate: settings?.rate || 1.0,
    });
  };

  const handlePlaySentence = () => {
    if (!coachData?.contextSentence) return;
    const cleanSentence = coachData.contextSentence.replace(/^IELTS[^:]*:\s*/i, '').replace(/^"|"$/g, '');
    speakWord(cleanSentence, {
      accent: settings?.accent || 'en-GB',
      rate: settings?.rate || 1.0,
      onStart: () => setSpeakingContext(true),
      onEnd: () => setSpeakingContext(false),
      onError: () => setSpeakingContext(false),
    });
  };

  const content = (
    <div className="rounded-2xl border border-indigo-200/90 dark:border-indigo-900/70 bg-gradient-to-br from-indigo-50/90 via-white to-violet-50/80 dark:from-slate-900 dark:via-slate-900/95 dark:to-indigo-950/40 p-4 sm:p-5 shadow-lg">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                AI Spelling Coach: <span className="text-indigo-600 dark:text-indigo-400 font-mono-code">{item.word}</span>
              </h3>
              {coachData && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    coachData.source === 'gemini-ai'
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/70 dark:text-indigo-300'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 inline-flex items-center gap-1'
                  }`}
                >
                  {coachData.source === 'gemini-ai' ? (
                    'Gemini AI Live'
                  ) : (
                    <>
                      <WifiOff className="w-2.5 h-2.5" /> Smart Local Coach
                    </>
                  )}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Category: {item.categoryName}
              {item.variants?.length > 0 && ` • Also accepted: ${item.variants.join(', ')}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePlayWord}
            title="Pronounce word"
            className="p-2 rounded-lg bg-white dark:bg-slate-800 text-indigo-600 dark:text-indigo-400 border border-slate-200 dark:border-slate-700 hover:bg-indigo-50 dark:hover:bg-slate-700 transition cursor-pointer"
          >
            <Volume2 className="w-4 h-4" />
          </button>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              title="Close AI Coach"
              className="p-2 rounded-lg bg-white dark:bg-slate-800 text-slate-500 hover:text-slate-800 dark:hover:text-white border border-slate-200 dark:border-slate-700 transition cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-24 rounded-xl bg-slate-200/70 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-800 p-3.5 space-y-2"
            >
              <div className="h-3 w-1/2 rounded bg-slate-300 dark:bg-slate-700" />
              <div className="h-3 w-full rounded bg-slate-300/70 dark:bg-slate-700/70" />
              <div className="h-3 w-3/4 rounded bg-slate-300/70 dark:bg-slate-700/70" />
            </div>
          ))}
        </div>
      ) : (
        coachData && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {/* 1. Exact Mistake Analysis */}
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400 mb-1.5">
                <Target className="w-3.5 h-3.5" />
                1. {userAttempt ? 'Exact Mistake Analysis' : 'IELTS Trap Analysis'}
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {coachData.mistakeAnalysis}
              </p>
            </div>

            {/* 2. Syllable Breakdown & Pronunciation Tip */}
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1.5">
                <SplitSquareHorizontal className="w-3.5 h-3.5" />
                2. Syllables & Pronunciation Tip
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed font-mono-code">
                {coachData.syllableBreakdown}
              </p>
            </div>

            {/* 3. Memorable Mnemonic */}
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                3. Memory Trick / Mnemonic
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {coachData.mnemonic}
              </p>
            </div>

            {/* 4. IELTS Listening Context Sentence */}
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                    <BookOpenCheck className="w-3.5 h-3.5" />
                    4. IELTS Exam Context
                  </span>
                  <button
                    type="button"
                    onClick={handlePlaySentence}
                    className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-md border transition cursor-pointer ${
                      speakingContext
                        ? 'bg-emerald-600 text-white border-emerald-600'
                        : 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800 hover:bg-emerald-100'
                    }`}
                  >
                    <Volume2 className="w-3 h-3" />
                    Listen
                  </button>
                </div>
                <p className="text-xs sm:text-sm italic text-slate-700 dark:text-slate-200 leading-relaxed">
                  {coachData.contextSentence}
                </p>
              </div>
            </div>
          </div>
        )
      )}

      {!loading && coachData?.source !== 'gemini-ai' && (
        <div className="mt-3 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Generated via built-in IELTS linguistic coach ({coachData.fallbackReason || 'offline/quota guard'}). You can update your Gemini API key in Settings anytime.
          </span>
          <button
            type="button"
            onClick={loadCoaching}
            className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-medium shrink-0 ml-2 cursor-pointer"
          >
            <RefreshCw className="w-3 h-3" /> Retry API
          </button>
        </div>
      )}
    </div>
  );

  if (!isModal) return content;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-xs p-2 sm:p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl animate-in fade-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {content}
      </div>
    </div>
  );
}
