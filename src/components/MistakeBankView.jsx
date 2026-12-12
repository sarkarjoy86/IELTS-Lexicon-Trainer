import React from 'react';
import {
  AlertTriangle,
  Headphones,
  Sparkles,
  Volume2,
  CheckCircle2,
  Trash2,
  Clock,
} from 'lucide-react';
import { VOCABULARY } from '../data/vocabulary';
import { computeCharDiff } from '../utils/spellingEngine';
import { speakWord } from '../utils/speechEngine';
import CharDiffVisualizer from './CharDiffVisualizer';

export default function MistakeBankView({
  wordStats,
  mistakeHistory,
  settings,
  onStartDictation,
  onOpenAiCoach,
  onClearMistake,
  onToggleMastered,
}) {
  const activeMistakeWords = VOCABULARY.filter(
    (v) => (wordStats[v.id]?.wrong || 0) > 0 && !wordStats[v.id]?.mastered
  ).sort((a, b) => (wordStats[b.id]?.wrong || 0) - (wordStats[a.id]?.wrong || 0));

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-rose-600 dark:text-rose-400">
            <AlertTriangle className="w-4 h-4" />
            Automatic Mistake Bank & Spaced Repetition
          </div>
          <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white">
            {activeMistakeWords.length} Words Need Spelling Reinforcement
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Every misspelled word is automatically logged here. Spell a mistake word right twice in a row to graduate it to Mastered!
          </p>
        </div>

        {activeMistakeWords.length > 0 && (
          <button
            type="button"
            onClick={() => onStartDictation({ mode: 'mistakes', categoryId: 'all' })}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm shadow-sm shrink-0 transition cursor-pointer"
          >
            <Headphones className="w-4 h-4" />
            Re-Practice All Mistakes
          </button>
        )}
      </div>

      {activeMistakeWords.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white">
            Your Mistake Bank is Spotless!
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            Start a CD-IELTS Dictation test or Quick Drill — any word you misspell will appear here with character-level diffs and Gemini AI memory mnemonics.
          </p>
        </div>
      ) : (
        <div className="space-y-3.5">
          {activeMistakeWords.map((item) => {
            const st = wordStats[item.id] || {};
            const lastWrong = st.lastTypedWrong || '';
            const diff = lastWrong ? computeCharDiff(lastWrong, item.word) : null;

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono-code text-lg font-extrabold text-slate-900 dark:text-white">
                        {item.word}
                      </span>
                      <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-rose-100 dark:bg-rose-950 text-rose-700 dark:text-rose-300">
                        Missed {st.wrong}x
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        • {item.categoryName}
                      </span>
                    </div>
                    {item.tip && (
                      <p className="text-xs text-amber-700 dark:text-amber-300 mt-1">
                        💡 {item.tip}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        speakWord(item.word, { accent: settings.accent, rate: settings.rate })
                      }
                      className="p-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-indigo-50 hover:text-indigo-600 transition cursor-pointer"
                      title="Listen"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => onOpenAiCoach(item, lastWrong)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 text-xs font-bold hover:bg-indigo-100 transition cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      AI Coach
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleMastered(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-xs font-bold hover:bg-emerald-100 transition cursor-pointer"
                      title="Mark as Mastered"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mastered
                    </button>

                    <button
                      type="button"
                      onClick={() => onClearMistake(item.id)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition cursor-pointer"
                      title="Dismiss from Mistake Bank"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {lastWrong && diff && (
                  <CharDiffVisualizer typed={lastWrong} target={item.word} diff={diff} />
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Chronological Mistake Log */}
      {mistakeHistory.length > 0 && (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-3">
            <Clock className="w-3.5 h-3.5" />
            Recent Spelling Error Timeline ({mistakeHistory.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {mistakeHistory.slice(0, 12).map((entry) => (
              <div
                key={entry.id}
                className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200/70 dark:border-slate-800 text-xs flex items-center justify-between gap-2"
              >
                <div className="font-mono-code truncate">
                  <span className="line-through text-rose-500 mr-1.5">{entry.typed}</span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400">
                    → {entry.word}
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 shrink-0">{entry.categoryName}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
