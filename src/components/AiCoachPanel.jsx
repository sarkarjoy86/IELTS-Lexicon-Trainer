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
  Lock,
  KeyRound,
} from 'lucide-react';
import { fetchAiSpellingCoach } from '../utils/geminiCoach';
import { speakWord } from '../utils/speechEngine';

// Renders **bold** segments returned by Gemini cleanly without raw asterisks
function renderFormattedText(text) {
  if (!text || typeof text !== 'string') return text;
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function AiCoachPanel({
  item,
  userAttempt = '',
  settings,
  isVerifiedLogin = false,
  onRequireLogin,
  onOpenApiKeyGuide,
  onClose,
  isModal = false,
}) {
  const [loading, setLoading] = useState(true);
  const [coachData, setCoachData] = useState(null);
  const [speakingContext, setSpeakingContext] = useState(false);

  const loadCoaching = async (bypassCache = false) => {
    if (!item || !isVerifiedLogin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const res = await fetchAiSpellingCoach({
      item,
      userAttempt,
      customApiKey: settings?.customApiKey || '',
      bypassCache,
    });
    setCoachData(res);
    setLoading(false);
  };

  useEffect(() => {
    loadCoaching(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [item?.id, userAttempt, isVerifiedLogin, settings?.customApiKey]);

  if (!item) return null;

  const handlePlayWord = () => {
    speakWord(item.word, {
      accent: settings?.accent || 'en-GB',
      rate: settings?.rate || 1.0,
    });
  };

  const handlePlaySentence = () => {
    if (!coachData?.contextSentence) return;
    const cleanSentence = coachData.contextSentence
      .replace(/^IELTS[^:]*:\s*/i, '')
      .replace(/^"|"$/g, '');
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
                AI Spelling Coach:{' '}
                <span className="text-indigo-600 dark:text-indigo-400 font-mono-code">
                  {item.word}
                </span>
              </h3>
              {isVerifiedLogin && coachData && (
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    coachData.source === 'gemini-ai'
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/70 dark:text-emerald-200'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300 inline-flex items-center gap-1'
                  }`}
                >
                  {coachData.source === 'gemini-ai' ? (
                    `Gemini AI Live${coachData.modelUsed ? ` (${coachData.modelUsed})` : ''}`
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

      {/* Login Gate for Gemini AI API Usage */}
      {!isVerifiedLogin ? (
        <div className="rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-200/80 dark:border-indigo-800/70 p-5 text-center space-y-3">
          <Lock className="w-7 h-7 text-indigo-600 dark:text-indigo-400 mx-auto" />
          <div className="space-y-1">
            <h4 className="text-sm font-bold text-slate-900 dark:text-white">
              Sign In to Unlock Live Gemini AI Spelling Coach
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
              Sign in with Google or a verified email to get live Gemini AI mistake analysis, custom memory mnemonics, and PC ↔ Mobile cloud progress sync.
            </p>
            {item.tip && (
              <p className="text-xs font-medium text-amber-700 dark:text-amber-300 pt-1">
                💡 Quick Built-In Tip: {item.tip}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              onClose?.();
              onRequireLogin?.('Sign in to use Gemini AI Spelling Coach and sync your progress across devices.');
            }}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
          >
            Sign In / Create Free Account
          </button>
        </div>
      ) : loading ? (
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
                {renderFormattedText(coachData.mistakeAnalysis)}
              </p>
            </div>

            {/* 2. Syllable Breakdown & Pronunciation Tip */}
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 mb-1.5">
                <SplitSquareHorizontal className="w-3.5 h-3.5" />
                2. Syllables &amp; Pronunciation Tip
              </div>
              <p className="text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 leading-relaxed font-mono-code">
                {renderFormattedText(coachData.syllableBreakdown)}
              </p>
            </div>

            {/* 3. Memorable Mnemonic */}
            <div className="rounded-xl bg-white/90 dark:bg-slate-900/85 border border-slate-200/80 dark:border-slate-800 p-3.5">
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                3. Memory Trick / Mnemonic
              </div>
              <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                {renderFormattedText(coachData.mnemonic)}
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
                  {renderFormattedText(coachData.contextSentence)}
                </p>
              </div>
            </div>
          </div>
        )
      )}

      {isVerifiedLogin && !loading && coachData?.source !== 'gemini-ai' && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span>
            Fallback Coach active ({coachData?.fallbackReason || 'no key / rate limit'}). Add your own free Gemini API Key for live AI coaching!
          </span>
          <div className="flex items-center gap-3">
            {onOpenApiKeyGuide && (
              <button
                type="button"
                onClick={onOpenApiKeyGuide}
                className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline font-bold cursor-pointer"
              >
                <KeyRound className="w-3 h-3" /> Get Free API Key
              </button>
            )}
            <button
              type="button"
              onClick={() => loadCoaching(true)}
              className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:underline font-medium cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" /> Retry
            </button>
          </div>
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
