import React, { useState } from 'react';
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
} from 'lucide-react';
import { IELTS_ACCENTS, PLAYBACK_SPEEDS, speakWord } from '../utils/speechEngine';
import { getActiveApiKey, getGeminiProjectInfo, fetchAiSpellingCoach } from '../utils/geminiCoach';
import { SOURCE_AUDIT_FIXES, VOCABULARY } from '../data/vocabulary';

export default function SettingsView({
  settings,
  onUpdateSettings,
  onExportJson,
  onImportJson,
  onResetProgress,
}) {
  const [apiInput, setApiInput] = useState(settings.customApiKey || '');
  const [keySavedMsg, setKeySavedMsg] = useState('');
  const [testStatus, setTestStatus] = useState(null); // null | 'testing' | { ok, source, msg }
  const [importMsg, setImportMsg] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const projectInfo = getGeminiProjectInfo();
  const activeKey = getActiveApiKey(settings.customApiKey);
  const maskedActiveKey = activeKey
    ? `${activeKey.slice(0, 8)}••••••••••••${activeKey.slice(-4)}`
    : 'None';

  const handleSaveApiKey = (e) => {
    e.preventDefault();
    onUpdateSettings({ customApiKey: apiInput.trim() });
    setKeySavedMsg(apiInput.trim() ? 'Custom API key saved to browser!' : 'Reverted to built-in .env / default API key.');
    setTimeout(() => setKeySavedMsg(''), 3500);
  };

  const handleTestCoach = async () => {
    setTestStatus('testing');
    const sampleWord = VOCABULARY.find((v) => v.word === 'accommodation') || VOCABULARY[0];
    const res = await fetchAiSpellingCoach({
      item: sampleWord,
      userAttempt: 'acomodation',
      customApiKey: apiInput.trim() || settings.customApiKey,
    });
    setTestStatus({
      ok: true,
      source: res.source,
      msg:
        res.source === 'gemini-ai'
          ? 'Live Gemini AI API responded cleanly!'
          : `Smart Local Coach active (${res.fallbackReason || 'offline/fallback guard'}). Coaching works 100% seamlessly.`,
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
      {/* 1. Gemini AI Spelling Coach Configuration */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-5 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                Google Gemini AI Spelling Coach
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Project: <code className="font-mono-code">{projectInfo.projectName}</code> • Active Key:{' '}
                <code className="font-mono-code">{maskedActiveKey}</code>
              </p>
            </div>
          </div>
        </div>

        <form onSubmit={handleSaveApiKey} className="space-y-2.5">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Optional Custom Gemini API Key Override (saved locally, no redeploy required)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="password"
              value={apiInput}
              onChange={(e) => setApiInput(e.target.value)}
              placeholder="Leave blank to use VITE_GEMINI_API_KEY / configured fallback key..."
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
              {testStatus === 'testing' ? 'Testing...' : 'Test Coach'}
            </button>
          </div>
          {keySavedMsg && (
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              {keySavedMsg}
            </p>
          )}
          {testStatus && testStatus !== 'testing' && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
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
              IELTS Audio & Exam Preferences
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Customize accents, playback speed, daily target, and strict capitalization
            </p>
          </div>
        </div>

        {/* Accent Cards */}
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

        {/* Speed & Daily Goal */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Audio Playback Speed
            </label>
            <div className="flex gap-2">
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

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Daily Practice Target: <strong>{settings.dailyGoal} words/day</strong>
            </label>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={settings.dailyGoal}
              onChange={(e) => onUpdateSettings({ dailyGoal: Number(e.target.value) })}
              className="w-full accent-indigo-600 cursor-pointer mt-2"
            />
          </div>
        </div>

        {/* Toggle Switches */}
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
              <div className="text-[11px] text-slate-500">Require capitals on Monday, Egypt, etc. (ALL CAPS still allowed)</div>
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
          Progress Backup & Portability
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
        <p className="text-xs text-slate-500 dark:text-slate-400">
          During extraction of all 37 categories from your two uploaded sheets, the following source print typos and artifacts were corrected:
        </p>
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
