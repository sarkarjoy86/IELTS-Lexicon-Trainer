import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Volume2,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Sparkles,
  Bookmark,
  HelpCircle,
  ArrowRight,
  Timer,
  Keyboard,
  Trophy,
  SlidersHorizontal,
} from 'lucide-react';
import { CATEGORIES, VOCABULARY } from '../data/vocabulary';
import { evaluateSpelling } from '../utils/spellingEngine';
import { speakWord, IELTS_ACCENTS, PLAYBACK_SPEEDS } from '../utils/speechEngine';
import CharDiffVisualizer from './CharDiffVisualizer';
import AiCoachPanel from './AiCoachPanel';

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const EXAM_SECONDS_PER_WORD = 15;

export default function DictationView({
  initialConfig,
  wordStats,
  settings,
  onUpdateSettings,
  onRecordAttempt,
  onToggleBookmark,
}) {
  const [mode, setMode] = useState(initialConfig?.mode || 'mix'); // 'mix' | 'category' | 'traps' | 'mistakes'
  const [categoryId, setCategoryId] = useState(initialConfig?.categoryId || 'studying-at-college-university');
  const [queue, setQueue] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);

  const [typed, setTyped] = useState('');
  const [result, setResult] = useState(null); // output of evaluateSpelling
  const [showHint, setShowHint] = useState(false);
  const [showAiCoach, setShowAiCoach] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Muscle-memory correction field after a wrong attempt
  const [reinforceText, setReinforceText] = useState('');

  // Session stats
  const [sessionStats, setSessionStats] = useState({ answered: 0, correct: 0, streak: 0 });

  // Optional Exam Timer
  const [timeLeft, setTimeLeft] = useState(EXAM_SECONDS_PER_WORD);

  const inputRef = useRef(null);

  // Sync external launch config (e.g. clicking "Dictate" from Dashboard or Word Bank)
  useEffect(() => {
    if (initialConfig?.mode) {
      setMode(initialConfig.mode);
      if (initialConfig.categoryId && initialConfig.categoryId !== 'all') {
        setCategoryId(initialConfig.categoryId);
      }
    }
  }, [initialConfig]);

  // Build practice queue whenever mode or category changes
  const buildQueue = useCallback(() => {
    let pool = [];
    if (mode === 'category') {
      pool = VOCABULARY.filter((v) => v.categoryId === categoryId);
    } else if (mode === 'traps') {
      pool = VOCABULARY.filter((v) => v.difficulty === 'hard' || wordStats[v.id]?.bookmarked);
    } else if (mode === 'mistakes') {
      pool = VOCABULARY.filter((v) => (wordStats[v.id]?.wrong || 0) > 0 && !wordStats[v.id]?.mastered);
      // Sort highest error count first (spaced repetition priority)
      pool.sort((a, b) => (wordStats[b.id]?.wrong || 0) - (wordStats[a.id]?.wrong || 0));
    } else {
      // Smart mix prioritizing unmastered words
      const unmastered = VOCABULARY.filter((v) => !wordStats[v.id]?.mastered);
      pool = unmastered.length >= 20 ? unmastered : VOCABULARY;
    }

    const finalQueue = mode === 'mistakes' ? pool.slice(0, 30) : shuffleArray(pool).slice(0, 25);
    setQueue(finalQueue);
    setCurrentIndex(0);
    setTyped('');
    setResult(null);
    setShowHint(false);
    setShowAiCoach(false);
    setReinforceText('');
    setSessionStats({ answered: 0, correct: 0, streak: 0 });
    setTimeLeft(EXAM_SECONDS_PER_WORD);
  }, [mode, categoryId, wordStats]);

  // Rebuild queue ONLY when mode or categoryId changes (not on every wordStats update mid-session!)
  useEffect(() => {
    buildQueue();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, categoryId]);

  const currentItem = queue[currentIndex] || null;
  const isSessionFinished = queue.length > 0 && currentIndex >= queue.length;

  const playCurrentAudio = useCallback(
    (overrideRate) => {
      if (!currentItem) return;
      setIsSpeaking(true);
      speakWord(currentItem.word, {
        accent: settings.accent,
        rate: overrideRate || settings.rate,
        onEnd: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    },
    [currentItem, settings.accent, settings.rate]
  );

  // Auto-play audio & focus input whenever moving to a new word
  useEffect(() => {
    if (currentItem && !result && !isSessionFinished) {
      inputRef.current?.focus();
      setTimeLeft(EXAM_SECONDS_PER_WORD);
      if (settings.autoPlayAudio) {
        const t = setTimeout(() => playCurrentAudio(), 160);
        return () => clearTimeout(t);
      }
    }
  }, [currentItem, result, isSessionFinished, settings.autoPlayAudio, playCurrentAudio]);

  const handleSubmit = useCallback(
    (forcedTimeout = false) => {
      if (!currentItem || result) return;
      const evalRes = evaluateSpelling(forcedTimeout ? typed : typed, currentItem, {
        strictCase: settings.strictCase,
      });
      setResult(evalRes);
      onRecordAttempt(currentItem, { isCorrect: evalRes.isCorrect, typed });

      setSessionStats((prev) => ({
        answered: prev.answered + 1,
        correct: prev.correct + (evalRes.isCorrect ? 1 : 0),
        streak: evalRes.isCorrect ? prev.streak + 1 : 0,
      }));

      // Automatically open Gemini AI Spelling Coach when a word is misspelled!
      if (!evalRes.isCorrect) {
        setShowAiCoach(true);
      }
    },
    [currentItem, result, typed, settings.strictCase, onRecordAttempt]
  );

  const handleNextWord = useCallback(() => {
    setTyped('');
    setResult(null);
    setShowHint(false);
    setShowAiCoach(false);
    setReinforceText('');
    setCurrentIndex((idx) => idx + 1);
  }, []);

  // Optional Exam Timer tick
  useEffect(() => {
    if (!settings.examTimerEnabled || !currentItem || result || isSessionFinished) return;
    if (timeLeft <= 0) {
      handleSubmit(true);
      return;
    }
    const timer = setInterval(() => {
      setTimeLeft((t) => t - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [settings.examTimerEnabled, currentItem, result, isSessionFinished, timeLeft, handleSubmit]);

  // PC Keyboard-first shortcuts (Alt+R / Ctrl+Space to replay, Alt+H hint, Alt+A AI Coach, Alt+B Bookmark, Enter next)
  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.altKey && e.key.toLowerCase() === 'r') || (e.ctrlKey && e.code === 'Space')) {
        e.preventDefault();
        playCurrentAudio();
      } else if (e.altKey && e.key.toLowerCase() === 'h') {
        e.preventDefault();
        setShowHint((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setShowAiCoach((v) => !v);
      } else if (e.altKey && e.key.toLowerCase() === 'b' && currentItem) {
        e.preventDefault();
        onToggleBookmark(currentItem.id);
      } else if (e.key === 'Enter' && result) {
        // Allow pressing Enter anywhere after checking to advance to next word
        if (document.activeElement?.dataset?.reinforce === 'true') {
          if (reinforceText.trim().toLowerCase() === currentItem?.word.toLowerCase()) {
            e.preventDefault();
            handleNextWord();
          }
          return;
        }
        e.preventDefault();
        handleNextWord();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [playCurrentAudio, result, handleNextWord, currentItem, onToggleBookmark, reinforceText]);

  // Build masked hint (e.g., "a _ _ o m _ _ _ _ _ _ _ n (13 chars)")
  const maskedHint = currentItem
    ? currentItem.word
        .split('')
        .map((ch, idx) => {
          if (ch === ' ' || ch === '-' || ch === "'") return ch;
          if (idx === 0 || idx === currentItem.word.length - 1) return ch;
          return '_';
        })
        .join(' ')
    : '';

  return (
    <div className="max-w-4xl mx-auto space-y-4">
      {/* Mode & Audio Exam Controls Header */}
      <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-3.5 sm:p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          {/* Practice Mode Tabs */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'mix', label: 'Random IELTS Mix' },
              { id: 'category', label: 'By Category' },
              { id: 'traps', label: 'Hard Traps' },
              { id: 'mistakes', label: 'Mistakes Only' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setMode(tab.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                  mode === tab.id
                    ? 'bg-indigo-600 text-white shadow-2xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Exam Timer Toggle */}
          <button
            type="button"
            onClick={() => onUpdateSettings({ examTimerEnabled: !settings.examTimerEnabled })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              settings.examTimerEnabled
                ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-300 dark:border-amber-700 text-amber-700 dark:text-amber-300'
                : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400'
            }`}
          >
            <Timer className="w-3.5 h-3.5" />
            {settings.examTimerEnabled ? `15s Timer ON` : 'Exam Timer'}
          </button>
        </div>

        {/* Category Dropdown (when By Category is active) + Accent & Speed Quick Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          {mode === 'category' ? (
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              aria-label="Choose category for dictation"
              className="py-2 px-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name} ({cat.wordCount} words)
                </option>
              ))}
            </select>
          ) : (
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-500" />
              <span>
                Computer-Delivered IELTS Simulation (Auto-correct & browser spellcheck disabled)
              </span>
            </div>
          )}

          {/* Quick Accent & Speed Switcher */}
          <div className="flex items-center gap-2 flex-wrap">
            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
              {IELTS_ACCENTS.map((acc) => (
                <button
                  key={acc.id}
                  type="button"
                  onClick={() => onUpdateSettings({ accent: acc.id })}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    settings.accent === acc.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {acc.flag} {acc.short}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-0.5">
              {PLAYBACK_SPEEDS.map((sp) => (
                <button
                  key={sp.value}
                  type="button"
                  onClick={() => onUpdateSettings({ rate: sp.value })}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                    settings.rate === sp.value
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Empty Mistakes State */}
      {queue.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
            <CheckCircle2 className="w-6 h-6" />
          </div>
          <h3 className="text-lg font-bold text-slate-900 dark:text-white">
            Zero Active Mistakes in Your Queue!
          </h3>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            You haven&apos;t missed any unmastered words yet, or you&apos;ve cleared your Mistake Bank. Switch to Random IELTS Mix or Hard Traps to test yourself!
          </p>
          <button
            type="button"
            onClick={() => setMode('traps')}
            className="px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold hover:bg-indigo-700 transition cursor-pointer"
          >
            Practice Hard IELTS Traps
          </button>
        </div>
      ) : isSessionFinished ? (
        /* SESSION SUMMARY SCREEN */
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-indigo-600 text-white flex items-center justify-center mx-auto shadow-md">
            <Trophy className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">
              Dictation Set Complete!
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              You scored {sessionStats.correct} / {sessionStats.answered} (
              {sessionStats.answered > 0
                ? Math.round((sessionStats.correct / sessionStats.answered) * 100)
                : 100}
              % IELTS spelling accuracy)
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={buildQueue}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm transition cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Start New Set
            </button>
            {sessionStats.correct < sessionStats.answered && (
              <button
                type="button"
                onClick={() => {
                  if (mode === 'mistakes') {
                    buildQueue();
                  } else {
                    setMode('mistakes');
                  }
                }}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-sm transition cursor-pointer"
              >
                Re-Test Missed Words Now
              </button>
            )}
          </div>
        </div>
      ) : (
        /* ACTIVE COMPUTER-BASED IELTS DICTATION CONSOLE */
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 p-4 sm:p-7 shadow-xs space-y-5">
          {/* Progress Bar + Session Counters */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="font-bold text-slate-800 dark:text-slate-200">
                  Question {currentIndex + 1} of {queue.length}
                </span>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                  {currentItem.categoryName}
                </span>
              </div>

              <div className="flex items-center gap-3 font-semibold">
                {settings.examTimerEnabled && !result && (
                  <span
                    className={`font-mono-code px-2 py-0.5 rounded-md ${
                      timeLeft <= 5
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300 animate-pulse'
                        : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    ⏱ {timeLeft}s
                  </span>
                )}
                <span className="text-emerald-600 dark:text-emerald-400">
                  ✓ {sessionStats.correct}/{sessionStats.answered}
                </span>
              </div>
            </div>

            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-indigo-600 transition-all duration-300"
                style={{ width: `${Math.round(((currentIndex + 1) / queue.length) * 100)}%` }}
              />
            </div>
          </div>

          {/* Audio Play Centerpiece */}
          <div className="flex flex-col items-center justify-center py-3 sm:py-5 space-y-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => playCurrentAudio()}
                className={`w-20 h-20 rounded-2xl flex flex-col items-center justify-center gap-1 shadow-md transition cursor-pointer ${
                  isSpeaking
                    ? 'bg-indigo-600 text-white scale-105 ring-4 ring-indigo-500/30'
                    : 'bg-indigo-600 hover:bg-indigo-700 text-white'
                }`}
              >
                <Volume2 className="w-8 h-8" />
                <span className="text-[10px] font-bold uppercase tracking-wider">
                  {isSpeaking ? 'Playing' : 'Listen'}
                </span>
              </button>

              <div className="flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={() => playCurrentAudio(0.72)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  🐢 Slow (0.7x)
                </button>
                <button
                  type="button"
                  onClick={() => setShowHint((v) => !v)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 transition cursor-pointer"
                >
                  <HelpCircle className="w-3.5 h-3.5 text-amber-500" />
                  Hint
                </button>
              </div>
            </div>

            {showHint && !result && (
              <div className="text-center bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-4 py-2 rounded-xl">
                <div className="font-mono-code text-sm font-bold text-amber-900 dark:text-amber-200 tracking-wider">
                  {maskedHint}
                </div>
                <div className="text-[11px] text-amber-700 dark:text-amber-400 mt-0.5">
                  {currentItem.isPhrase ? 'Multi-word / hyphenated phrase' : 'Single word'} •{' '}
                  {currentItem.word.length} characters total
                </div>
              </div>
            )}
          </div>

          {/* Exam Typing Input Form (Zero Mobile Autocorrect / Spellcheck) */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!result) {
                handleSubmit(false);
              } else {
                handleNextWord();
              }
            }}
            className="space-y-3"
          >
            <div className="relative">
              <input
                ref={inputRef}
                type="text"
                value={typed}
                disabled={Boolean(result)}
                onChange={(e) => setTyped(e.target.value)}
                placeholder="Type the exact IELTS spelling you hear..."
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="off"
                spellCheck={false}
                data-gramm="false"
                className={`w-full px-4 py-3.5 sm:py-4 rounded-2xl font-mono-code text-base sm:text-xl font-bold text-center border-2 transition focus:outline-none ${
                  !result
                    ? 'bg-slate-50 dark:bg-slate-950 border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15'
                    : result.isCorrect
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 text-emerald-800 dark:text-emerald-200'
                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-500 text-rose-800 dark:text-rose-200'
                }`}
              />

              <button
                type="button"
                onClick={() => onToggleBookmark(currentItem.id)}
                title="Bookmark word (Alt+B)"
                className={`absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-xl transition cursor-pointer ${
                  wordStats[currentItem.id]?.bookmarked
                    ? 'text-amber-500 bg-amber-50 dark:bg-amber-950/70'
                    : 'text-slate-400 hover:text-amber-500'
                }`}
              >
                <Bookmark
                  className="w-5 h-5"
                  fill={wordStats[currentItem.id]?.bookmarked ? 'currentColor' : 'none'}
                />
              </button>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2.5">
              {!result ? (
                <button
                  type="submit"
                  className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-sm shadow-sm transition cursor-pointer"
                >
                  Check Spelling (Enter ↵)
                </button>
              ) : (
                <div className="w-full flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => setShowAiCoach((v) => !v)}
                    className="sm:w-auto inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 font-bold text-sm hover:bg-indigo-100 transition cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4" />
                    {showAiCoach ? 'Hide AI Coach' : 'AI Spelling Coach'}
                  </button>

                  <button
                    type="button"
                    onClick={handleNextWord}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-3.5 px-6 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-sm shadow-sm hover:opacity-95 transition cursor-pointer"
                  >
                    Next Word (Enter ↵)
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          </form>

          {/* EVALUATION FEEDBACK BANNER + CHARACTER DIFF + AI COACH */}
          {result && (
            <div className="space-y-4 pt-2 animate-in fade-in duration-150">
              {result.isCorrect ? (
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                        Correct IELTS Spelling!{' '}
                        {result.isVariantMatch && (
                          <span className="text-xs font-semibold ml-1 px-2 py-0.5 rounded-full bg-emerald-200/70 dark:bg-emerald-900 text-emerald-900 dark:text-emerald-200">
                            Accepted US/Variant • UK Primary: {currentItem.word}
                          </span>
                        )}
                      </h4>
                      {currentItem.tip && (
                        <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1">
                          💡 Exam Note: {currentItem.tip}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-rose-600 dark:text-rose-400">
                      <XCircle className="w-4 h-4" />
                      {result.reason === 'capitalization'
                        ? 'Check Capitalization (Strict Proper-Noun Mode ON)'
                        : 'Incorrect Spelling — Added to Mistake Bank'}
                    </span>
                    {currentItem.variants?.length > 0 && (
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Also accepted: <code className="font-mono-code">{currentItem.variants.join(', ')}</code>
                      </span>
                    )}
                  </div>

                  {/* Smart Character-Level Mistake Checker */}
                  <CharDiffVisualizer
                    typed={typed}
                    target={result.closestTarget || currentItem.word}
                    diff={result.diff}
                  />

                  {/* Muscle-Memory Retype Reinforcement Box */}
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950/70 border border-slate-200 dark:border-slate-800 p-3 flex flex-col sm:flex-row sm:items-center gap-2.5">
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                      ✍️ Muscle-Memory Fix: Retype{' '}
                      <strong className="font-mono-code text-indigo-600 dark:text-indigo-400">
                        {currentItem.word}
                      </strong>
                    </span>
                    <input
                      type="text"
                      data-reinforce="true"
                      value={reinforceText}
                      onChange={(e) => setReinforceText(e.target.value)}
                      placeholder={`Type "${currentItem.word}" to lock it in...`}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="off"
                      spellCheck={false}
                      className={`flex-1 px-3 py-1.5 rounded-lg font-mono-code text-sm border focus:outline-none ${
                        reinforceText.trim().toLowerCase() === currentItem.word.toLowerCase()
                          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white'
                      }`}
                    />
                  </div>
                </div>
              )}

              {/* Gemini AI Spelling Coach Breakdown */}
              {showAiCoach && (
                <AiCoachPanel
                  item={currentItem}
                  userAttempt={result.isCorrect ? '' : typed}
                  settings={settings}
                  onClose={() => setShowAiCoach(false)}
                />
              )}
            </div>
          )}

          {/* PC Keyboard Shortcuts Footer Hint */}
          <div className="hidden lg:flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Keyboard className="w-3.5 h-3.5" />
              CD-IELTS Keyboard Controls:
            </span>
            <div className="flex items-center gap-3">
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono-code">
                  Enter
                </kbd>{' '}
                Submit / Next
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono-code">
                  Ctrl+Space
                </kbd>{' '}
                Replay Audio
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono-code">
                  Alt+H
                </kbd>{' '}
                Hint
              </span>
              <span>
                <kbd className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono-code">
                  Alt+A
                </kbd>{' '}
                AI Coach
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
