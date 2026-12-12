import React from 'react';
import { AlertCircle, ArrowLeftRight, MinusCircle, PlusCircle } from 'lucide-react';

/**
 * Renders an intuitive, character-by-character visual diff comparing the user's
 * misspelled attempt against the target IELTS spelling.
 */
export default function CharDiffVisualizer({ typed, target, diff }) {
  if (!diff || !diff.ops) return null;

  return (
    <div className="rounded-xl border border-rose-200 dark:border-rose-900/60 bg-rose-50/70 dark:bg-rose-950/25 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
          <AlertCircle className="w-3.5 h-3.5" />
          Character-Level Spelling Diff
        </span>
        {diff.summary && (
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/80 px-2.5 py-0.5 rounded-full border border-slate-200/80 dark:border-slate-800">
            {diff.summary}
          </span>
        )}
      </div>

      {/* Side-by-side aligned character boxes */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {/* User's Attempt */}
        <div className="bg-white dark:bg-slate-900/90 rounded-lg p-3 border border-slate-200/80 dark:border-slate-800">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 dark:text-slate-500 mb-1.5">
            Your Attempt
          </div>
          <div className="flex flex-wrap items-center gap-1 font-mono-code text-base sm:text-lg">
            {typed ? (
              diff.ops.map((op, idx) => {
                if (op.type === 'correct') {
                  return (
                    <span
                      key={idx}
                      className="inline-flex items-center justify-center min-w-[1.5rem] h-8 px-1 rounded bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/60 font-semibold"
                    >
                      {op.typedChar === ' ' ? '␣' : op.typedChar}
                    </span>
                  );
                }
                if (op.type === 'missing') {
                  return (
                    <span
                      key={idx}
                      title={`Missing "${op.targetChar}"`}
                      className="inline-flex items-center justify-center min-w-[1.5rem] h-8 px-1 rounded border-2 border-dashed border-amber-400 dark:border-amber-500/80 bg-amber-50/60 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 font-bold"
                    >
                      _
                    </span>
                  );
                }
                if (op.type === 'swapped') {
                  return (
                    <span
                      key={idx}
                      title="Swapped adjacent characters"
                      className="inline-flex items-center justify-center min-w-[1.5rem] h-8 px-1 rounded bg-amber-100 dark:bg-amber-900/50 text-amber-800 dark:text-amber-200 border border-amber-300 dark:border-amber-700 font-bold"
                    >
                      {op.typedChar === ' ' ? '␣' : op.typedChar}
                    </span>
                  );
                }
                if (op.type === 'extra') {
                  return (
                    <span
                      key={idx}
                      title={`Extra character "${op.typedChar}"`}
                      className="inline-flex items-center justify-center min-w-[1.5rem] h-8 px-1 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200 border border-rose-300 dark:border-rose-700 line-through decoration-2 font-bold"
                    >
                      {op.typedChar === ' ' ? '␣' : op.typedChar}
                    </span>
                  );
                }
                // wrong substitution
                return (
                  <span
                    key={idx}
                    title={`Should be "${op.targetChar}"`}
                    className="inline-flex items-center justify-center min-w-[1.5rem] h-8 px-1 rounded bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-200 border border-rose-300 dark:border-rose-700 font-bold"
                  >
                    {op.typedChar === ' ' ? '␣' : op.typedChar}
                  </span>
                );
              })
            ) : (
              <span className="text-sm italic text-slate-400">(No letters typed)</span>
            )}
          </div>
        </div>

        {/* Correct Target Spelling */}
        <div className="bg-white dark:bg-slate-900/90 rounded-lg p-3 border border-emerald-200/90 dark:border-emerald-900/60">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400 mb-1.5">
            Correct IELTS Spelling ({target.length} chars)
          </div>
          <div className="flex flex-wrap items-center gap-1 font-mono-code text-base sm:text-lg">
            {diff.ops
              .filter((op) => op.type !== 'extra')
              .map((op, idx) => {
                const isHighlight = op.type !== 'correct';
                return (
                  <span
                    key={idx}
                    className={`inline-flex items-center justify-center min-w-[1.5rem] h-8 px-1 rounded font-semibold ${
                      isHighlight
                        ? 'bg-indigo-100 dark:bg-indigo-900/70 text-indigo-800 dark:text-indigo-200 border-2 border-indigo-400 dark:border-indigo-500 shadow-xs'
                        : 'bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50'
                    }`}
                  >
                    {op.targetChar === ' ' ? '␣' : op.targetChar}
                  </span>
                );
              })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-400/80 inline-block" /> Matched
        </span>
        <span className="inline-flex items-center gap-1">
          <PlusCircle className="w-3 h-3 text-amber-500" /> <code className="font-mono-code">_</code> Missing letter
        </span>
        <span className="inline-flex items-center gap-1">
          <MinusCircle className="w-3 h-3 text-rose-500" /> Strikethrough = Extra letter
        </span>
        <span className="inline-flex items-center gap-1">
          <ArrowLeftRight className="w-3 h-3 text-amber-600" /> Amber = Swapped pair
        </span>
      </div>
    </div>
  );
}
