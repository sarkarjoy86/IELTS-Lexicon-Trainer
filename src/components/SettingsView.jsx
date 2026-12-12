import React, { useState, useEffect } from 'react';
import {
  KeyRound,
  Volume2,
  Download,
  Upload,
  RotateCcw,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  Sliders,
  Target,
  FileSpreadsheet,
  Cloud,
  HelpCircle,
  AlertCircle,
} from 'lucide-react';
import { IELTS_ACCENTS, PLAYBACK_SPEEDS, speakWord } from '../utils/speechEngine';
import { getActiveApiKey, getGeminiProjectInfo, fetchAiSpellingCoach } from '../utils/geminiCoach';
import { SOURCE_AUDIT_FIXES, VOCABULARY } from '../data/vocabulary';

export default function SettingsView({
  settings,
  metrics,
  isVerifiedLogin,
  authUser,
  syncStatus,
  onRequireLogin,
  onOpenAuthModal,
  onOpenStudyPlan,
  onOpenCustomImporter,
  onOpenApiKeyGuide,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onResetProgress,
}) {
  const [apiInput, setApiInput] = useState(settings.customApiKey || '');
  const [keySavedMsg, setKeySavedMsg] = useState('');
  const [testStatus, setTestStatus] = useState(null);
  const [importMsg, setImportMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setApiInput(settings.customApiKey || '');
  }, [settings.customApiKey]);

  const projectInfo = getGeminiProjectInfo();
  const activeKey = getActiveApiKey(settings.customApiKey);
  const maskedActiveKey = activeKey
    ? `${activeKey.slice(0, 7)}••••••••••${activeKey.slice(-4)}`
    : 'Not Set';

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    if (!isVerifiedLogin && apiInput.trim()) {
      onRequireLogin?.('Sign in first so your Gemini API Key is securely stored in your cloud account across PC & Mobile.');
      return;
    }
    onUpdateSettings({ customApiKey: apiInput.trim() });
    setKeySavedMsg(
      apiInput.trim()
        ? '✓ Personal Gemini API Key saved & synced to your Firebase account!'
        : 'Reverted to system environment API key.'
    );
    setTimeout(() => setKeySavedMsg(''), 4000);
  };

  const handleTestCoach = async () => {
    if (!isVerifiedLogin) {
      onRequireLogin?.('Sign in to test and use the live Gemini AI Spelling Coach.');
      return;
    }
    setTestStatus('testing');
    const sampleWord = VOCABULARY.find((v) => v.word === 'accommodation') || VOCABULARY[0];
    const res = await fetchAiSpellingCoach({
      item: sampleWord,
      userAttempt: 'acomodation',
      customApiKey: apiInput.trim() || settings.customApiKey,
      bypassCache: true,
    });
    setTestStatus({
      ok: res.source === 'gemini-ai',
      source: res.source,
      msg:
        res.source === 'gemini-ai'
          ? `Live Gemini AI connected (${res.modelUsed || 'Flash'})! Sample mnemonic: "${res.mnemonic.slice(0, 95)}..."`
          : `Fallback Coach returned (${res.fallbackReason || 'no active key'}). Add a valid free Gemini API key for live AI responses.`,
    });
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        onImportJson(String(ev.target?.result || ''));
        setImportMsg('✓ Progress backup restored successfully!');
      } catch (err) {
        setImportMsg(`✗ Failed to import: ${err.message}`);
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="max-w-3xl mx-auto space-y-5">
      {/* 0. Cloud Account, Study Timeline & Personal Words Hub */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isVerifiedLogin
                  ? `Cloud Sync Active: ${authUser?.displayName || authUser?.email}`
                  : 'Guest Mode (Local Storage Only)'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {isVerifiedLogin
                  ? `Status: ${syncStatus === 'synced' ? 'All PC & Mobile progress synced ✓' : 'Syncing with Firestore...'}`
                  : 'Sign in to sync your daily mission, mistakes, custom words, and API key across PC & Mobile.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenAuthModal}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            {authUser ? 'Manage Account' : 'Sign In / Register'}
          </button>
        </div>

        {/* Smart Study Timeline + Personal Words Importer Triggers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-indigo-500" />
                Target-Days Study Plan
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {metrics.smartPlan.daysLeft} days left → <strong>{metrics.dailyGoal} words/day</strong>
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenStudyPlan}
              className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer"
            >
              Change Days
            </button>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-500" />
                Personal Vocabulary
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                <strong>{metrics.customWordsCount}</strong> custom words added
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenCustomImporter}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
            >
              + Paste Words
            </button>
          </div>
        </div>
      </div>

      {/* 1. Gemini AI Spelling Coach Configuration */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Google Gemini AI Spelling Coach
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Active Key: <code className="font-mono-code">{maskedActiveKey}</code>{' '}
                {settings.customApiKey ? '(Your Personal Key)' : `(${projectInfo.projectName})`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenApiKeyGuide}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 text-xs font-bold hover:bg-indigo-100 transition cursor-pointer"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            How to Get Free API Key
          </button>
        </div>

        <form onSubmit={handleSaveApiKey} className="space-y-2.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Personal Gemini API Key (syncs across PC &amp; Mobile via Firebase when signed in)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={apiInput}
              onChange={(e) => setApiInput(e.target.value)}
              placeholder="Paste your free AIza... key (or leave blank for default environment key)"
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-mono-code text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shrink-0 cursor-pointer"
            >
              Save Key
            </button>
            <button
              type="button"
              onClick={handleTestCoach}
              disabled={testStatus === 'testing'}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 text-xs font-bold shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              {testStatus === 'testing' ? 'Testing Live...' : 'Test Live API'}
            </button>
          </div>
          {keySavedMsg && (
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {keySavedMsg}
            </p>
          )}
          {testStatus && testStatus !== 'testing' && (
            <div
              className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                testStatus.ok
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-200'
              }`}
            >
              {testStatus.ok ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              )}
              <span>{testStatus.msg}</span>
            </div>
          )}
        </form>
      </div>

      {/* 2. IELTS Audio Pronunciation & Study Preferences */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-emerald-50 dark:bg-emerald-950/70 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <Sliders className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              IELTS Audio &amp; Exam Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize accents, playback speed, and strict capitalization
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Listening Accent (Matches Official IELTS Recording Distribution)
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {IELTS_ACCENTS.map((acc) => (
              <button
                key={acc.id}
                type="button"
                onClick={() => {
                  onUpdateSettings({ accent: acc.id });
                  speakWord('accommodation', { accent: acc.id, rate: settings.rate });
                }}
                className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                  settings.accent === acc.id
                    ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/50'
                    : 'border-slate-200 dark:border-slate-800 hover:border-indigo-400'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-bold text-slate-900 dark:text-white">
                    {acc.flag} {acc.label}
                  </span>
                  <Volume2 className="w-3.5 h-3.5 text-indigo-500" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{acc.desc}</p>
              </button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
            Audio Playback Speed
          </label>
          <div className="flex gap-2 max-w-sm">
            {PLAYBACK_SPEEDS.map((sp) => (
              <button
                key={sp.value}
                type="button"
                onClick={() => onUpdateSettings({ rate: sp.value })}
                className={`flex-1 py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  settings.rate === sp.value
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Auto-Play Dictation Audio
              </div>
              <div className="text-[11px] text-slate-500">Speak each word automatically</div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoPlayAudio}
              onChange={(e) => onUpdateSettings({ autoPlayAudio: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </label>

          <label className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-slate-800 dark:text-slate-200">
                Strict Proper-Noun Capitalization
              </div>
              <div className="text-[11px] text-slate-500">Require capitals on Monday, Egypt, etc.</div>
            </div>
            <input
              type="checkbox"
              checked={settings.strictCase}
              onChange={(e) => onUpdateSettings({ strictCase: e.target.checked })}
              className="w-4 h-4 accent-indigo-600"
            />
          </label>
        </div>
      </div>

      {/* 3. Backup, Export/Import & Reset */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Offline JSON Backup &amp; Portability
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Progress (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-bold hover:bg-slate-200 transition cursor-pointer">
            <Upload className="w-3.5 h-3.5" />
            Import Backup
            <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
          </label>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 text-xs font-bold hover:bg-rose-100 transition cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset Progress
            </button>
          ) : (
            <div className="inline-flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onResetProgress();
                  setConfirmReset(false);
                }}
                className="px-3 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
        {importMsg && (
          <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">{importMsg}</p>
        )}
      </div>

      {/* 4. Source Sheet Zero-Error Spelling Audit Log */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-3">
        <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 text-xs font-bold uppercase tracking-wider">
          <ShieldCheck className="w-4 h-4" />
          Zero-Error Handout Spelling Verification Log
        </div>
        <div className="space-y-2">
          {SOURCE_AUDIT_FIXES.map((fix, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200/70 dark:border-slate-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2"
            >
              <div>
                <span className="font-mono-code line-through text-rose-500 mr-2">{fix.original}</span>
                <span className="font-mono-code font-bold text-emerald-600 dark:text-emerald-400">
                  → {fix.corrected}
                </span>
                <p className="text-[11px] text-slate-500 mt-0.5">{fix.reason}</p>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 self-start sm:self-center shrink-0">
                {fix.category}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
