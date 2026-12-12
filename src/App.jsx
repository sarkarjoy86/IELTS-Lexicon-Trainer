import React, { useState } from 'react';
import {
  LayoutDashboard,
  BookOpen,
  Headphones,
  Gamepad2,
  AlertTriangle,
  Settings,
  Sun,
  Moon,
  Flame,
  GraduationCap,
  Target,
} from 'lucide-react';
import { useProgressStore } from './hooks/useProgressStore';
import { IELTS_ACCENTS, PLAYBACK_SPEEDS } from './utils/speechEngine';
import DashboardView from './components/DashboardView';
import WordBankView from './components/WordBankView';
import DictationView from './components/DictationView';
import QuickDrillsView from './components/QuickDrillsView';
import MistakeBankView from './components/MistakeBankView';
import SettingsView from './components/SettingsView';
import AiCoachPanel from './components/AiCoachPanel';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', mobileLabel: 'Home', icon: LayoutDashboard },
  { id: 'study', label: 'Word Bank (1,200w)', mobileLabel: 'Study', icon: BookOpen },
  { id: 'dictation', label: 'CD-IELTS Dictation', mobileLabel: 'Dictate', icon: Headphones },
  { id: 'drills', label: 'Quick Drills', mobileLabel: 'Drills', icon: Gamepad2 },
  { id: 'mistakes', label: 'Mistake Bank', mobileLabel: 'Mistakes', icon: AlertTriangle },
  { id: 'settings', label: 'Settings & Audit', mobileLabel: 'Settings', icon: Settings },
];

export default function App() {
  const {
    settings,
    wordStats,
    mistakeHistory,
    metrics,
    updateSettings,
    toggleBookmark,
    toggleMastered,
    recordAttempt,
    clearMistakeForWord,
    exportProgressJson,
    importProgressJson,
    resetAllProgress,
  } = useProgressStore();

  const [activeTab, setActiveTab] = useState('dashboard');
  const [dictationConfig, setDictationConfig] = useState({ mode: 'mix', categoryId: 'all' });
  const [modalCoachState, setModalCoachState] = useState(null); // { item, attempt }

  const handleStartDictation = (config) => {
    setDictationConfig(config);
    setActiveTab('dictation');
  };

  const handleOpenAiCoach = (item, attempt = '') => {
    setModalCoachState({ item, attempt });
  };

  const cycleAccent = () => {
    const idx = IELTS_ACCENTS.findIndex((a) => a.id === settings.accent);
    const next = IELTS_ACCENTS[(idx + 1) % IELTS_ACCENTS.length];
    updateSettings({ accent: next.id });
  };

  const cycleRate = () => {
    const idx = PLAYBACK_SPEEDS.findIndex((s) => s.value === settings.rate);
    const next = PLAYBACK_SPEEDS[(idx + 1) % PLAYBACK_SPEEDS.length];
    updateSettings({ rate: next.value });
  };

  const currentAccent = IELTS_ACCENTS.find((a) => a.id === settings.accent) || IELTS_ACCENTS[0];
  const dailyGoalPct = Math.min(100, Math.round((metrics.todayPracticed / metrics.dailyGoal) * 100));

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* =====================================================================
          DESKTOP (PC) DEDICATED LEFT PRODUCTIVITY SIDEBAR (lg and up)
      ====================================================================== */}
      <aside className="hidden lg:flex lg:flex-col w-68 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200/80 dark:border-slate-800 h-screen sticky top-0 justify-between p-4">
        <div className="space-y-6">
          {/* Brand Logo */}
          <div
            onClick={() => setActiveTab('dashboard')}
            className="flex items-center gap-3 px-2 cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <GraduationCap className="w-6 h-6" />
            </div>
            <div>
              <div className="font-extrabold text-sm tracking-tight text-slate-900 dark:text-white">
                IELTS Lexicon Pro
              </div>
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                CD-IELTS Listening & Spelling
              </div>
            </div>
          </div>

          {/* Primary Navigation */}
          <nav className="space-y-1">
            {NAV_ITEMS.map((nav) => {
              const Icon = nav.icon;
              const isActive = activeTab === nav.id;
              const showBadge = nav.id === 'mistakes' && metrics.misspelledWordsCount > 0;
              return (
                <button
                  key={nav.id}
                  type="button"
                  onClick={() => setActiveTab(nav.id)}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-semibold transition cursor-pointer ${
                    isActive
                      ? 'bg-indigo-600 text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{nav.label}</span>
                  </span>
                  {showBadge && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        isActive
                          ? 'bg-white text-indigo-700'
                          : 'bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300'
                      }`}
                    >
                      {metrics.misspelledWordsCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* PC Bottom Daily Goal & Exam Shortcuts Card */}
        <div className="space-y-3">
          <div className="rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                <Target className="w-3.5 h-3.5 text-indigo-500" />
                Daily Goal
              </span>
              <span className="font-mono-code font-bold text-indigo-600 dark:text-indigo-400">
                {metrics.todayPracticed}/{metrics.dailyGoal}
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-indigo-600 transition-all duration-500"
                style={{ width: `${dailyGoalPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
              <span>Mastered: {metrics.masteredCount}/{metrics.totalWords}</span>
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-semibold">
                <Flame className="w-3 h-3" /> {metrics.streakDays}d
              </span>
            </div>
          </div>
        </div>
      </aside>

      {/* =====================================================================
          MOBILE DEDICATED TOP COMPACT HEADER (< lg)
      ====================================================================== */}
      <header className="lg:hidden sticky top-0 z-30 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5 flex items-center justify-between">
        <div
          onClick={() => setActiveTab('dashboard')}
          className="flex items-center gap-2 cursor-pointer"
        >
          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <GraduationCap className="w-4 h-4" />
          </div>
          <div>
            <div className="font-extrabold text-xs tracking-tight text-slate-900 dark:text-white leading-tight">
              IELTS Lexicon
            </div>
            <div className="text-[10px] text-slate-500 dark:text-slate-400">
              {metrics.masteredCount}/{metrics.totalWords} mastered
            </div>
          </div>
        </div>

        {/* Mobile Ergonomic One-Tap Pills (Accent, Speed, Theme, Settings) */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={cycleAccent}
            title="Tap to switch UK / AU / US Accent"
            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-bold text-slate-800 dark:text-slate-200"
          >
            {currentAccent.flag} {currentAccent.short}
          </button>

          <button
            type="button"
            onClick={cycleRate}
            title="Tap to switch audio speed"
            className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-mono-code font-bold text-indigo-600 dark:text-indigo-400"
          >
            {settings.rate}x
          </button>

          <button
            type="button"
            onClick={() =>
              updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
            }
            aria-label="Toggle dark mode"
            className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
          >
            {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label="Settings"
            className={`p-1.5 rounded-lg ${
              activeTab === 'settings'
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
            }`}
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* =====================================================================
          MAIN WORKSPACE CANVAS (PC Top Utility Bar + Active View)
      ====================================================================== */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Desktop (PC) Top Utility Bar */}
        <header className="hidden lg:flex items-center justify-between px-7 py-3.5 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200/80 dark:border-slate-800 sticky top-0 z-20">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200">
            {NAV_ITEMS.find((n) => n.id === activeTab)?.label}
          </div>

          <div className="flex items-center gap-3">
            {/* Global IELTS Accent Selector */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {IELTS_ACCENTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => updateSettings({ accent: acc.id })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    settings.accent === acc.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {acc.flag} {acc.short}
                </button>
              ))}
            </div>

            {/* Global Audio Speed Selector */}
            <div className="inline-flex items-center rounded-xl bg-slate-100 dark:bg-slate-800 p-1">
              {PLAYBACK_SPEEDS.map((sp) => (
                <button
                  key={sp.value}
                  type="button"
                  onClick={() => updateSettings({ rate: sp.value })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${
                    settings.rate === sp.value
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>

            {/* Streak & Accuracy Badge */}
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200/80 dark:border-amber-800/60 text-xs font-bold text-amber-700 dark:text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              {metrics.streakDays}d • {metrics.overallAccuracy}%
            </div>

            {/* Theme Switcher */}
            <button
              type="button"
              onClick={() =>
                updateSettings({ theme: settings.theme === 'dark' ? 'light' : 'dark' })
              }
              title="Switch Dark / Light theme"
              className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 transition cursor-pointer"
            >
              {settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* Active View Container (extra bottom padding on mobile for fixed Bottom Nav) */}
        <main className="flex-1 p-3.5 sm:p-5 lg:p-7 pb-24 lg:pb-8 max-w-7xl w-full mx-auto">
          {activeTab === 'dashboard' && (
            <DashboardView
              metrics={metrics}
              wordStats={wordStats}
              settings={settings}
              onNavigate={setActiveTab}
              onStartDictation={handleStartDictation}
              onOpenAiCoach={handleOpenAiCoach}
            />
          )}

          {activeTab === 'study' && (
            <WordBankView
              wordStats={wordStats}
              settings={settings}
              onToggleBookmark={toggleBookmark}
              onToggleMastered={toggleMastered}
              onOpenAiCoach={handleOpenAiCoach}
              onStartDictation={handleStartDictation}
            />
          )}

          {activeTab === 'dictation' && (
            <DictationView
              initialConfig={dictationConfig}
              wordStats={wordStats}
              settings={settings}
              onUpdateSettings={updateSettings}
              onRecordAttempt={recordAttempt}
              onToggleBookmark={toggleBookmark}
            />
          )}

          {activeTab === 'drills' && (
            <QuickDrillsView
              settings={settings}
              onRecordAttempt={recordAttempt}
              onOpenAiCoach={handleOpenAiCoach}
            />
          )}

          {activeTab === 'mistakes' && (
            <MistakeBankView
              wordStats={wordStats}
              mistakeHistory={mistakeHistory}
              settings={settings}
              onStartDictation={handleStartDictation}
              onOpenAiCoach={handleOpenAiCoach}
              onClearMistake={clearMistakeForWord}
              onToggleMastered={toggleMastered}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onUpdateSettings={updateSettings}
              onExportJson={exportProgressJson}
              onImportJson={importProgressJson}
              onResetProgress={resetAllProgress}
            />
          )}
        </main>
      </div>

      {/* =====================================================================
          MOBILE DEDICATED FIXED BOTTOM NAVIGATION BAR (< lg)
      ====================================================================== */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-2 pt-1.5 pb-safe">
        <div className="grid grid-cols-5 gap-1">
          {NAV_ITEMS.slice(0, 5).map((nav) => {
            const Icon = nav.icon;
            const isActive = activeTab === nav.id;
            const showBadge = nav.id === 'mistakes' && metrics.misspelledWordsCount > 0;
            return (
              <button
                key={nav.id}
                type="button"
                onClick={() => setActiveTab(nav.id)}
                className={`relative flex flex-col items-center justify-center py-1.5 rounded-xl transition ${
                  isActive
                    ? 'text-indigo-600 dark:text-indigo-400 font-bold'
                    : 'text-slate-500 dark:text-slate-400 font-medium'
                }`}
              >
                <div
                  className={`px-3 py-1 rounded-full transition ${
                    isActive ? 'bg-indigo-50 dark:bg-indigo-950/80' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <span className="text-[10px] mt-0.5">{nav.mobileLabel}</span>
                {showBadge && (
                  <span className="absolute top-1 right-3 min-w-[16px] h-4 px-1 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center">
                    {metrics.misspelledWordsCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Global Slide-Up / Modal Gemini AI Spelling Coach */}
      {modalCoachState && (
        <AiCoachPanel
          isModal
          item={modalCoachState.item}
          userAttempt={modalCoachState.attempt}
          settings={settings}
          onClose={() => setModalCoachState(null)}
        />
      )}
    </div>
  );
}
