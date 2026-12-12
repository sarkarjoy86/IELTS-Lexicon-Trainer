import React, { useState } from 'react';
import {
  Flame,
  Target,
  CheckCircle2,
  AlertTriangle,
  Headphones,
  Gamepad2,
  BookOpen,
  Sparkles,
  Volume2,
  ShieldCheck,
  ChevronRight,
  Bookmark,
  CalendarClock,
  FileSpreadsheet,
} from 'lucide-react';
import { SOURCE_AUDIT_FIXES } from '../data/vocabulary';
import { speakWord } from '../utils/speechEngine';

const SPOTLIGHT_TRAPS = [
  'accommodation',
  'archaeology',
  'millennium',
  'stationery',
  'questionnaire',
  'parliament',
  'refrigerator',
  'canoeing',
  'brakes',
  'aluminium',
  'encyclopaedia',
  'colleague',
];

export default function DashboardView({
  metrics,
  allVocabulary,
  allCategories,
  wordStats,
  settings,
  onNavigate,
  onStartDictation,
  onOpenAiCoach,
  onOpenStudyPlan,
  onOpenCustomImporter,
}) {
  const [showAuditModal, setShowAuditModal] = useState(false);

  const trapItems = allVocabulary.filter((v) => SPOTLIGHT_TRAPS.includes(v.word));
  const goalPct = Math.min(100, Math.round((metrics.todayPracticed / metrics.dailyGoal) * 100));
  const masteryPct = Math.round((metrics.masteredCount / metrics.totalWords) * 100);
  const { smartPlan } = metrics;

  const categorySnapshots = allCategories.slice(0, 6).map((cat) => {
    const words = allVocabulary.filter((w) => w.categoryId === cat.id);
    const mastered = words.filter((w) => wordStats[w.id]?.mastered).length;
    const pct = words.length > 0 ? Math.round((mastered / words.length) * 100) : 0;
    return { ...cat, mastered, pct };
  });

  return (
    <div className="space-y-6">
      {/* First-Time Exam Timeline Prompt Banner if user hasn't configured days left yet */}
      {!smartPlan.isSetupComplete && (
        <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start sm:items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
              <CalendarClock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                How many days until you want to finish all {metrics.totalWords} words?
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Set your target days or IELTS exam date—we&apos;ll calculate your Daily Smart Mission across all categories automatically.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onOpenStudyPlan}
            className="px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold shrink-0 cursor-pointer"
          >
            Set My Target Days
          </button>
        </div>
      )}

      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-indigo-600 via-indigo-700 to-violet-700 text-white p-5 sm:p-7 shadow-md">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/15 backdrop-blur-xs text-xs font-semibold tracking-wide">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
              Zero-Error Audited • {metrics.totalWords} Terms (~1,200+ Words) • {allCategories.length} Categories
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Computer-Based IELTS Listening Spelling Master
            </h1>
            <p className="text-sm sm:text-base text-indigo-100/90 leading-relaxed">
              Your Smart Daily Mission selects <strong>{metrics.dailyGoal} words/day</strong> ({smartPlan.daysLeft}d plan) balanced across all categories, prioritizing mistakes, high-risk traps, and personal words.
            </p>
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onStartDictation({ mode: 'smart_mission', categoryId: 'all' })}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-white text-indigo-700 font-bold text-sm shadow-sm hover:bg-indigo-50 transition cursor-pointer"
            >
              <Headphones className="w-4 h-4" />
              Start Today&apos;s Mission ({metrics.dailyGoal})
            </button>
            <button
              type="button"
              onClick={onOpenCustomImporter}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-indigo-500/40 hover:bg-indigo-500/60 border border-white/25 text-white font-bold text-sm transition cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              + Add Personal Words
            </button>
          </div>
        </div>
      </div>

      {/* KPI Metrics Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Smart Daily Goal (Clickable to adjust Target Days!) */}
        <div
          onClick={onOpenStudyPlan}
          title="Click to adjust target days or exam countdown"
          className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 hover:border-indigo-400 p-4 shadow-2xs transition cursor-pointer"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Daily Mission ({smartPlan.daysLeft}d left)
            </span>
            <Target className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {metrics.todayPracticed}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / {metrics.dailyGoal} words
            </span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${goalPct}%` }}
            />
          </div>
        </div>

        {/* Mastery Progress */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Mastered Bank</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {metrics.masteredCount}
            </span>
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              / {metrics.totalWords} ({masteryPct}%)
            </span>
          </div>
          <div className="mt-2.5 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${masteryPct}%` }}
            />
          </div>
        </div>

        {/* Study Streak & Accuracy */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Streak &amp; Accuracy</span>
            <Flame className="w-4 h-4 text-amber-500" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
              {metrics.streakDays}d
            </span>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
              {metrics.overallAccuracy}% acc
            </span>
          </div>
          <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            {metrics.totalAttempts} total typing checks completed
          </p>
        </div>

        {/* Mistake & Bookmark Queue */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">Needs Review</span>
            <Bookmark className="w-4 h-4 text-rose-500" />
          </div>
          <div className="flex items-baseline gap-3">
            <div>
              <span className="text-2xl font-extrabold text-rose-600 dark:text-rose-400">
                {metrics.misspelledWordsCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">mistakes</span>
            </div>
            <div>
              <span className="text-lg font-bold text-amber-600 dark:text-amber-400">
                {metrics.bookmarkedCount}
              </span>
              <span className="text-xs text-slate-500 dark:text-slate-400 ml-1">saved</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('mistakes')}
            className="mt-2 text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-0.5 cursor-pointer"
          >
            Open Mistake Bank <ChevronRight className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Quick Mode Cards + 14-Day Activity Heatmap */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            type="button"
            onClick={() => onNavigate('study')}
            className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 hover:border-indigo-400 dark:hover:border-indigo-600 transition group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <BookOpen className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">
              {allCategories.length}-Category Word Bank
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Browse all {metrics.totalWords} IELTS + personal words with UK/AU/US audio &amp; flashcards.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onStartDictation({ mode: 'traps', categoryId: 'all' })}
            className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 hover:border-amber-400 dark:hover:border-amber-600 transition group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Hard Spelling Traps</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Drill notorious double-letter, silent-letter, and homophone traps tested in IELTS.
            </p>
          </button>

          <button
            type="button"
            onClick={() => onNavigate('drills')}
            className="text-left rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 hover:border-emerald-400 dark:hover:border-emerald-600 transition group cursor-pointer"
          >
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3 group-hover:scale-105 transition">
              <Gamepad2 className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Quick Drills &amp; Matching</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              Missing-letter puzzles, 4-choice audio trap decoys, and speed matching games.
            </p>
          </button>
        </div>

        {/* 14-Day Activity Chart */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 flex flex-col justify-between">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">14-Day Activity</h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Synced across PC &amp; Mobile</p>
            </div>
            <button
              type="button"
              onClick={() => setShowAuditModal(true)}
              className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70 hover:bg-emerald-100 transition cursor-pointer"
            >
              Audit Log ({SOURCE_AUDIT_FIXES.length})
            </button>
          </div>

          <div className="grid grid-cols-14 gap-1 items-end h-20 pt-2">
            {metrics.last14Days.map((day) => {
              const barHeight =
                day.practiced === 0
                  ? 12
                  : Math.min(100, Math.max(22, Math.round((day.practiced / metrics.dailyGoal) * 100)));
              return (
                <div key={day.date} className="flex flex-col items-center gap-1 h-full justify-end">
                  <div
                    title={`${day.date}: ${day.practiced} words (${day.accuracy}% accuracy)`}
                    style={{ height: `${barHeight}%` }}
                    className={`w-full rounded-t-sm transition-all ${
                      day.practiced === 0
                        ? 'bg-slate-100 dark:bg-slate-800'
                        : day.practiced >= metrics.dailyGoal
                          ? 'bg-emerald-500'
                          : 'bg-indigo-500'
                    }`}
                  />
                  <span className="text-[9px] text-slate-400">{day.label[0]}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Notorious IELTS Spelling Traps Spotlight + Category Progress */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                High-Risk IELTS Exam Trap Words
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Click speaker to hear pronunciation or sparkle for a live Gemini AI Memory Trick
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {trapItems.map((item) => {
              const isMastered = wordStats[item.id]?.mastered;
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 hover:border-indigo-300 dark:hover:border-indigo-700 transition"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-code font-bold text-sm text-slate-900 dark:text-white truncate">
                        {item.word}
                      </span>
                      {isMastered && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {item.tip || item.categoryName}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        speakWord(item.word, { accent: settings.accent, rate: settings.rate })
                      }
                      title="Listen"
                      className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-slate-800 hover:text-indigo-600 transition cursor-pointer"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAiCoach(item)}
                      title="AI Memory Trick"
                      className="p-1.5 rounded-lg text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Category Progress Quick Jump */}
        <div className="lg:col-span-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Categories Snapshot
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {allCategories.length} active IELTS &amp; personal categories
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('study')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
              >
                View all {allCategories.length} →
              </button>
            </div>

            <div className="space-y-2.5">
              {categorySnapshots.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => onStartDictation({ mode: 'category', categoryId: cat.id })}
                  className="p-2.5 rounded-xl border border-slate-200/70 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-700 transition cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {cat.name}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-medium">
                      {cat.mastered}/{cat.wordCount} ({cat.pct}%)
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-indigo-500 transition-all"
                      style={{ width: `${cat.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Zero-Error Spelling Audit Modal */}
      {showAuditModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
          onClick={() => setShowAuditModal(false)}
        >
          <div
            className="w-full max-w-2xl rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-xl max-h-[85vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 mb-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" /> Zero-Error Source Verification
                </span>
                <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                  Handout OCR &amp; Print Typo Corrections
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowAuditModal(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="space-y-2.5">
              {SOURCE_AUDIT_FIXES.map((fix, i) => (
                <div
                  key={i}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200/80 dark:border-slate-800 text-xs space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-mono-code">
                      <span className="line-through text-rose-600 dark:text-rose-400 mr-2">
                        {fix.original}
                      </span>
                      <span className="text-emerald-600 dark:text-emerald-400 font-bold">
                        → {fix.corrected}
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                      {fix.category}
                    </span>
                  </div>
                  <p className="text-slate-500 dark:text-slate-400">{fix.reason}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
