import React, { useState, useMemo } from 'react';
import {
  FileSpreadsheet,
  Sparkles,
  Trash2,
  CheckCircle2,
  KeyRound,
  Lock,
  X,
  Volume2,
  AlertCircle,
} from 'lucide-react';
import {
  extractRawWordsFromText,
  analyzeAndCategorizeCustomWords,
  hasAnyActiveApiKey,
} from '../utils/geminiCoach';
import { speakWord } from '../utils/speechEngine';

export default function CustomWordsImporterModal({
  isOpen,
  onClose,
  isVerifiedLogin,
  onRequireLogin,
  onOpenApiKeyGuide,
  settings,
  allCategories,
  allVocabulary,
  customWords = [],
  onAddAnalyzedWords,
  onRemoveCustomWord,
}) {
  const [rawInput, setRawInput] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const parsedCandidates = useMemo(() => {
    const rawList = extractRawWordsFromText(rawInput);
    const existingSet = new Set(allVocabulary.map((w) => w.word.toLowerCase()));
    return rawList.filter((w) => !existingSet.has(w.toLowerCase()));
  }, [rawInput, allVocabulary]);

  if (!isOpen) return null;

  const hasApiKey = hasAnyActiveApiKey(settings.customApiKey);

  const handleAnalyzeAndSave = async (e) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    if (!isVerifiedLogin) {
      onRequireLogin?.('Sign in with a verified email or Google account to save personal words to your cloud database.');
      return;
    }

    if (!hasApiKey) {
      onOpenApiKeyGuide?.();
      return;
    }

    if (parsedCandidates.length === 0) {
      setErrorMsg('No new words detected (duplicates already in the 1,200-word bank are skipped automatically).');
      return;
    }

    setAnalyzing(true);
    try {
      const analyzed = await analyzeAndCategorizeCustomWords({
        rawWords: parsedCandidates,
        existingCategories: allCategories,
        customApiKey: settings.customApiKey,
      });

      const addedCount = await onAddAnalyzedWords(analyzed);
      setRawInput('');
      setSuccessMsg(
        `✓ Added ${addedCount} spell-checked & categorized words to your personal cloud bank and updated your Daily Study Goal!`
      );
    } catch (err) {
      if (err.code === 'API_KEY_REQUIRED') {
        onOpenApiKeyGuide?.();
      } else {
        setErrorMsg(`AI categorization failed: ${err.message}. Check your Gemini API Key in Settings.`);
      }
    } finally {
      setAnalyzing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl max-h-[90vh] overflow-y-auto space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <FileSpreadsheet className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Add Personal Words (Excel, Word Doc, CSV or Text Paste)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Gemini AI audits spelling, assigns categories, adds audio pronunciation &amp; updates your Target-Days Daily Goal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Gate 1: Require Verified Cloud Login */}
        {!isVerifiedLogin ? (
          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 p-5 text-center space-y-3">
            <Lock className="w-8 h-8 text-amber-600 dark:text-amber-400 mx-auto" />
            <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Cloud Sign-In Required for Personal Vocabulary
            </h4>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-md mx-auto leading-relaxed">
              Sign in with Google or a verified email so your custom vocabulary list is permanently stored in your Firebase database and synced across PC &amp; Mobile.
            </p>
            <button
              type="button"
              onClick={() => {
                onClose?.();
                onRequireLogin?.('Sign in to add and sync your personal custom vocabulary.');
              }}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
            >
              Sign In / Create Free Account
            </button>
          </div>
        ) : (
          <form onSubmit={handleAnalyzeAndSave} className="space-y-4">
            {/* API Key Status Check */}
            {!hasApiKey && (
              <div className="rounded-xl bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200 dark:border-indigo-800 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs text-indigo-900 dark:text-indigo-200">
                  <strong>Gemini API Key Needed:</strong> AI spelling audit &amp; auto-categorization requires an active Gemini API key.
                </div>
                <button
                  type="button"
                  onClick={onOpenApiKeyGuide}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-600 text-white text-xs font-bold shrink-0 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Free API Key Guide
                </button>
              </div>
            )}

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <label className="font-bold text-slate-700 dark:text-slate-200">
                  Paste directly from Excel columns, MS Word bullets, CSV, or plain text:
                </label>
                <span className="font-mono-code font-bold text-indigo-600 dark:text-indigo-400">
                  {parsedCandidates.length} new word{parsedCandidates.length === 1 ? '' : 's'} detected
                </span>
              </div>

              <textarea
                rows={5}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder={'Example paste from Excel or Word:\n1. itinerary\n2. meteorological\npharmaceutical, symposium, botanical garden\narchaeological site\tcommuter'}
                className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-mono-code text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {parsedCandidates.length > 0 && (
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800">
                {parsedCandidates.slice(0, 40).map((w, idx) => (
                  <span
                    key={idx}
                    className="px-2 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-mono-code text-[11px] font-semibold border border-indigo-200/70 dark:border-indigo-800/70"
                  >
                    {w}
                  </span>
                ))}
                {parsedCandidates.length > 40 && (
                  <span className="text-[11px] text-slate-500 px-1">
                    +{parsedCandidates.length - 40} more
                  </span>
                )}
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            {successMsg && (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenApiKeyGuide}
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> How to get a free Gemini API key?
              </button>

              <button
                type="submit"
                disabled={analyzing || parsedCandidates.length === 0}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-xs transition cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                {analyzing
                  ? 'Gemini AI Auditing & Categorizing...'
                  : `Audit, Categorize & Add (${parsedCandidates.length})`}
              </button>
            </div>
          </form>
        )}

        {/* User's Saved Personal Custom Words List */}
        {customWords.length > 0 && (
          <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Your Cloud Personal Words ({customWords.length})
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-52 overflow-y-auto pr-1">
              {customWords.map((cw) => (
                <div
                  key={cw.id}
                  className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mono-code font-bold text-xs text-slate-900 dark:text-white truncate">
                      {cw.word}
                    </div>
                    <div className="text-[10px] text-indigo-600 dark:text-indigo-400 truncate">
                      {cw.categoryName}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        speakWord(cw.word, { accent: settings.accent, rate: settings.rate })
                      }
                      className="p-1.5 rounded-lg text-slate-500 hover:text-indigo-600 cursor-pointer"
                      title="Listen"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomWord(cw.id)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Delete custom word"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
