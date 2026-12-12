import React, { useState } from 'react';
import {
  KeyRound,
  ExternalLink,
  CheckCircle2,
  Cloud,
  Sparkles,
  ShieldCheck,
  X,
} from 'lucide-react';

export default function ApiKeyGuideModal({
  isOpen,
  onClose,
  currentKey = '',
  isLoggedIn = false,
  onSaveKey,
  onRequireLogin,
}) {
  const [inputKey, setInputKey] = useState(currentKey || '');
  const [savedBanner, setSavedBanner] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e) => {
    e.preventDefault();
    onSaveKey?.(inputKey.trim());
    setSavedBanner(true);
    setTimeout(() => {
      setSavedBanner(false);
    }, 2500);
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
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                How to Get Your Free Google Gemini API Key (60 Seconds)
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Power AI Spelling Coach, Custom Word Auto-Categorizer & Exam Context Sentences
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

        {/* Why add your own API key */}
        <div className="rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/70 p-3.5 text-xs text-indigo-900 dark:text-indigo-200 space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            Why use your own Gemini API Key?
          </div>
          <p className="leading-relaxed text-indigo-800/90 dark:text-indigo-200/90">
            Google provides a generous <strong>100% Free Tier</strong> Gemini API key to every Google account. Adding your own key unlocks dedicated, high-speed AI explanations for every word you practice and lets AI automatically audit &amp; categorize any personal words you paste from Excel or Word. Higher-tier keys deliver even faster responses and higher daily limits.
          </p>
        </div>

        {/* Step-by-Step Guide */}
        <div className="space-y-2.5">
          <div className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Step-by-Step Instructions
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-600 text-white font-bold text-[10px]">
                STEP 1
              </span>
              <h4 className="font-bold text-slate-900 dark:text-white">Open Google AI Studio</h4>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Visit Google&apos;s official AI Studio portal and sign in with your normal Gmail account.
              </p>
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-bold hover:underline pt-0.5"
              >
                Open aistudio.google.com/apikey <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-600 text-white font-bold text-[10px]">
                STEP 2
              </span>
              <h4 className="font-bold text-slate-900 dark:text-white">Click &ldquo;Create API Key&rdquo;</h4>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Click the blue <strong>Create API key</strong> button (select &ldquo;Create API key in new project&rdquo; if asked). No credit card is required for the free tier.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="inline-block px-2 py-0.5 rounded-md bg-indigo-600 text-white font-bold text-[10px]">
                STEP 3
              </span>
              <h4 className="font-bold text-slate-900 dark:text-white">Copy Your Key</h4>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Copy the generated key string (it usually starts with <code className="font-mono-code">AIza...</code>).
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 space-y-1.5">
              <span className="inline-block px-2 py-0.5 rounded-md bg-emerald-600 text-white font-bold text-[10px]">
                STEP 4
              </span>
              <h4 className="font-bold text-slate-900 dark:text-white">Paste &amp; Cloud Sync</h4>
              <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                Paste it below and click <strong>Save Key</strong>. When signed in, your key syncs securely via Firebase across your PC &amp; Mobile automatically!
              </p>
            </div>
          </div>
        </div>

        {/* Inline Paste & Save Form */}
        <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-slate-800 dark:text-slate-200">
              Paste Your Gemini API Key Here:
            </label>
            {isLoggedIn ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
                <Cloud className="w-3.5 h-3.5" /> Syncs across PC &amp; Mobile
              </span>
            ) : (
              <button
                type="button"
                onClick={() => {
                  onClose?.();
                  onRequireLogin?.();
                }}
                className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                Sign in to sync key across devices →
              </button>
            )}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={inputKey}
              onChange={(e) => setInputKey(e.target.value)}
              placeholder="AIzaSy..................................."
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-mono-code text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs transition cursor-pointer"
            >
              Save API Key
            </button>
          </div>

          {savedBanner && (
            <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
              API Key saved{isLoggedIn ? ' and synced to your cloud account!' : ' to this browser!'}
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
            Protected by Production Firestore Rules: only your authenticated account can read your saved settings.
          </p>
        </form>
      </div>
    </div>
  );
}
