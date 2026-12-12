import React, { useState } from 'react';
import { Calendar, Target, Sparkles, CheckCircle2, X } from 'lucide-react';

const QUICK_DAY_PRESETS = [
  { days: 15, label: '15 Days', tag: 'Crash Course' },
  { days: 25, label: '25 Days', tag: 'Fast Track' },
  { days: 30, label: '30 Days', tag: 'Recommended' },
  { days: 45, label: '45 Days', tag: 'Balanced' },
  { days: 60, label: '60 Days', tag: 'Steady' },
];

export default function StudyPlanModal({
  isOpen,
  onClose,
  studyPlan,
  metrics,
  onSavePlan,
}) {
  const [mode, setMode] = useState(studyPlan?.mode || 'target_days'); // 'target_days' | 'exam_date' | 'manual'
  const [targetDays, setTargetDays] = useState(studyPlan?.targetDays || 30);
  const [examDate, setExamDate] = useState(studyPlan?.examDate || '');
  const [manualGoal, setManualGoal] = useState(studyPlan?.manualDailyGoal || 25);

  if (!isOpen) return null;

  const remainingWords = Math.max(0, metrics.totalWords - metrics.masteredCount);

  let previewDays = Number(targetDays) || 30;
  if (mode === 'exam_date' && examDate) {
    const diff = Math.ceil(
      (new Date(examDate + 'T23:59:59').getTime() - Date.now()) / (1000 * 60 * 60 * 24)
    );
    previewDays = Math.max(1, diff);
  }

  const previewDailyGoal =
    mode === 'manual'
      ? Number(manualGoal) || 25
      : remainingWords === 0
        ? 15
        : Math.max(5, Math.ceil(remainingWords / Math.max(1, previewDays)));

  const handleSave = (e) => {
    e.preventDefault();
    onSavePlan({
      mode,
      targetDays: Math.max(1, Number(targetDays) || 30),
      examDate,
      manualDailyGoal: Math.max(5, Number(manualGoal) || 25),
    });
    onClose?.();
  };

  // Minimum date string for calendar picker = tomorrow
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDateStr = tomorrow.toISOString().split('T')[0];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6 shadow-2xl space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                Smart IELTS Study Timeline &amp; Daily Goal
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tell us how many days you have—we&apos;ll balance all categories automatically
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

        {/* Mode Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold">
          <button
            type="button"
            onClick={() => setMode('target_days')}
            className={`py-2 rounded-lg transition cursor-pointer ${
              mode === 'target_days'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Finish in X Days
          </button>
          <button
            type="button"
            onClick={() => setMode('exam_date')}
            className={`py-2 rounded-lg transition cursor-pointer ${
              mode === 'exam_date'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Exam Date
          </button>
          <button
            type="button"
            onClick={() => setMode('manual')}
            className={`py-2 rounded-lg transition cursor-pointer ${
              mode === 'manual'
                ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-slate-500'
            }`}
          >
            Custom Fixed
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {mode === 'target_days' && (
            <div className="space-y-3">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                In how many days do you want to master all {metrics.totalWords} words?
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {QUICK_DAY_PRESETS.map((p) => (
                  <button
                    key={p.days}
                    type="button"
                    onClick={() => setTargetDays(p.days)}
                    className={`p-2 rounded-xl border text-center transition cursor-pointer ${
                      Number(targetDays) === p.days
                        ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300'
                        : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="text-xs font-extrabold">{p.days}d</div>
                    <div className="text-[9px] opacity-75 truncate">{p.tag}</div>
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-3">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={targetDays}
                  onChange={(e) => setTargetDays(e.target.value)}
                  className="w-24 px-3 py-2 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono-code font-bold text-sm text-center text-slate-900 dark:text-white"
                />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  days to complete all base + personal vocabulary
                </span>
              </div>
            </div>
          )}

          {mode === 'exam_date' && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Select your IELTS Exam Date:
              </label>
              <div className="relative">
                <Calendar className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="date"
                  required
                  min={minDateStr}
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-white"
                />
              </div>
            </div>
          )}

          {mode === 'manual' && (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200">
                Words per day: <strong>{manualGoal}</strong>
              </label>
              <input
                type="range"
                min={5}
                max={120}
                step={5}
                value={manualGoal}
                onChange={(e) => setManualGoal(Number(e.target.value))}
                className="w-full accent-indigo-600 cursor-pointer"
              />
            </div>
          )}

          {/* Live Smart Distribution Summary Card */}
          <div className="rounded-xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-800/70 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 inline-flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                Calculated Daily Smart Mission
              </span>
              <span className="font-mono-code text-lg font-extrabold text-indigo-700 dark:text-indigo-300">
                {previewDailyGoal} words / day
              </span>
            </div>
            <p className="text-[11px] text-indigo-800/90 dark:text-indigo-200/85 leading-relaxed">
              {remainingWords} unmastered words remaining ({metrics.baseWordsCount} IELTS core
              {metrics.customWordsCount > 0 ? ` + ${metrics.customWordsCount} personal` : ''})
              {mode !== 'manual' ? ` over ${previewDays} day${previewDays > 1 ? 's' : ''}` : ''}.
              Each day&apos;s Smart Mission automatically mixes your past mistakes, high-risk spelling traps, and proportional picks across all categories.
            </p>
          </div>

          <button
            type="submit"
            className="w-full py-3 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs transition cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            Save Smart Study Plan
          </button>
        </form>
      </div>
    </div>
  );
}
