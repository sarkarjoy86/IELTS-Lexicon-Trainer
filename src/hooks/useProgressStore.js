import { useState, useEffect, useCallback, useMemo } from 'react';
import { VOCABULARY } from '../data/vocabulary';

const STORAGE_KEY = 'ielts_listening_lexicon_v1';

function getTodayKey() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const DEFAULT_STATE = {
  wordStats: {}, // { [id]: { attempts, correct, wrong, streak, mastered, bookmarked, lastTypedWrong, lastPracticedAt } }
  mistakeHistory: [], // [{ id, wordId, word, typed, categoryName, timestamp }]
  dailyActivity: {}, // { [YYYY-MM-DD]: { practiced: 0, correct: 0 } }
  settings: {
    accent: 'en-GB',
    rate: 1.0,
    theme: 'dark',
    strictCase: false,
    dailyGoal: 25,
    autoPlayAudio: true,
    examTimerEnabled: false,
    customApiKey: '',
  },
};

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

export function useProgressStore() {
  const [state, setState] = useState(loadInitialState);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded
    }
  }, [state]);

  // Apply Dark/Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  const updateSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const toggleBookmark = useCallback((wordId) => {
    setState((prev) => {
      const existing = prev.wordStats[wordId] || {
        attempts: 0,
        correct: 0,
        wrong: 0,
        streak: 0,
        mastered: false,
        bookmarked: false,
      };
      return {
        ...prev,
        wordStats: {
          ...prev.wordStats,
          [wordId]: {
            ...existing,
            bookmarked: !existing.bookmarked,
          },
        },
      };
    });
  }, []);

  const toggleMastered = useCallback((wordId) => {
    setState((prev) => {
      const existing = prev.wordStats[wordId] || {
        attempts: 0,
        correct: 0,
        wrong: 0,
        streak: 0,
        mastered: false,
        bookmarked: false,
      };
      return {
        ...prev,
        wordStats: {
          ...prev.wordStats,
          [wordId]: {
            ...existing,
            mastered: !existing.mastered,
          },
        },
      };
    });
  }, []);

  const recordAttempt = useCallback((item, { isCorrect, typed }) => {
    const today = getTodayKey();
    const now = Date.now();

    setState((prev) => {
      const existing = prev.wordStats[item.id] || {
        attempts: 0,
        correct: 0,
        wrong: 0,
        streak: 0,
        mastered: false,
        bookmarked: false,
      };

      const newStreak = isCorrect ? existing.streak + 1 : 0;
      // Auto-master after 3 consecutive correct answers (or keep mastered if previously mastered and answered right)
      const autoMastered = isCorrect
        ? existing.mastered || newStreak >= 2
        : false;

      const updatedWordStat = {
        ...existing,
        attempts: existing.attempts + 1,
        correct: existing.correct + (isCorrect ? 1 : 0),
        wrong: existing.wrong + (isCorrect ? 0 : 1),
        streak: newStreak,
        mastered: autoMastered,
        lastTypedWrong: isCorrect ? existing.lastTypedWrong : typed,
        lastPracticedAt: now,
      };

      const todayStats = prev.dailyActivity[today] || { practiced: 0, correct: 0 };
      const updatedDaily = {
        ...prev.dailyActivity,
        [today]: {
          practiced: todayStats.practiced + 1,
          correct: todayStats.correct + (isCorrect ? 1 : 0),
        },
      };

      let updatedMistakes = prev.mistakeHistory;
      if (!isCorrect && typed && typed.trim()) {
        const entry = {
          id: `${item.id}_${now}`,
          wordId: item.id,
          word: item.word,
          typed: typed.trim(),
          categoryName: item.categoryName,
          timestamp: now,
        };
        updatedMistakes = [entry, ...prev.mistakeHistory].slice(0, 150);
      }

      return {
        ...prev,
        wordStats: {
          ...prev.wordStats,
          [item.id]: updatedWordStat,
        },
        dailyActivity: updatedDaily,
        mistakeHistory: updatedMistakes,
      };
    });
  }, []);

  const clearMistakeForWord = useCallback((wordId) => {
    setState((prev) => {
      const existing = prev.wordStats[wordId];
      if (!existing) return prev;
      return {
        ...prev,
        wordStats: {
          ...prev.wordStats,
          [wordId]: {
            ...existing,
            wrong: 0,
            lastTypedWrong: null,
          },
        },
      };
    });
  }, []);

  const exportProgressJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ielts-spelling-progress-${getTodayKey()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [state]);

  const importProgressJson = useCallback((jsonString) => {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object' || !parsed.wordStats) {
      throw new Error('Invalid progress backup file.');
    }
    setState({
      ...DEFAULT_STATE,
      ...parsed,
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
      },
    });
  }, []);

  const resetAllProgress = useCallback(() => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      settings: prev.settings,
    }));
  }, []);

  // Derived analytics metrics
  const metrics = useMemo(() => {
    const today = getTodayKey();
    const todayStats = state.dailyActivity[today] || { practiced: 0, correct: 0 };

    let masteredCount = 0;
    let bookmarkedCount = 0;
    let misspelledWordsCount = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;

    VOCABULARY.forEach((v) => {
      const st = state.wordStats[v.id];
      if (!st) return;
      if (st.mastered) masteredCount++;
      if (st.bookmarked) bookmarkedCount++;
      if (st.wrong > 0 && !st.mastered) misspelledWordsCount++;
      totalAttempts += st.attempts || 0;
      totalCorrect += st.correct || 0;
    });

    // Calculate consecutive daily streak
    let streakDays = 0;
    const cursor = new Date();
    for (let d = 0; d < 365; d++) {
      const y = cursor.getFullYear();
      const m = String(cursor.getMonth() + 1).padStart(2, '0');
      const day = String(cursor.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      if (state.dailyActivity[key]?.practiced > 0) {
        streakDays++;
      } else if (d > 0) {
        break;
      }
      cursor.setDate(cursor.getDate() - 1);
    }

    // Build last 14 days activity array for heatmap/chart
    const last14Days = [];
    for (let i = 13; i >= 0; i--) {
      const dt = new Date();
      dt.setDate(dt.getDate() - i);
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const day = String(dt.getDate()).padStart(2, '0');
      const key = `${y}-${m}-${day}`;
      const act = state.dailyActivity[key] || { practiced: 0, correct: 0 };
      last14Days.push({
        date: key,
        label: dt.toLocaleDateString('en-US', { weekday: 'short' }),
        practiced: act.practiced,
        correct: act.correct,
        accuracy: act.practiced > 0 ? Math.round((act.correct / act.practiced) * 100) : 0,
      });
    }

    const overallAccuracy = totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 100;

    return {
      totalWords: VOCABULARY.length,
      masteredCount,
      unlearnedCount: VOCABULARY.length - masteredCount,
      bookmarkedCount,
      misspelledWordsCount,
      totalAttempts,
      totalCorrect,
      overallAccuracy,
      todayPracticed: todayStats.practiced,
      todayCorrect: todayStats.correct,
      dailyGoal: state.settings.dailyGoal || 25,
      streakDays,
      last14Days,
    };
  }, [state]);

  return {
    state,
    settings: state.settings,
    wordStats: state.wordStats,
    mistakeHistory: state.mistakeHistory,
    metrics,
    updateSettings,
    toggleBookmark,
    toggleMastered,
    recordAttempt,
    clearMistakeForWord,
    exportProgressJson,
    importProgressJson,
    resetAllProgress,
  };
}
