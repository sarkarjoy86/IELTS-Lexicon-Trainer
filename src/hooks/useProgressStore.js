import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { VOCABULARY, CATEGORIES } from '../data/vocabulary';
import { computeSmartStudyPlan } from '../utils/studyPlanner';
import {
  isFirebaseConfigured,
  isUserVerified,
  subscribeToAuthChanges,
  fetchCloudUserData,
  subscribeToCloudUserDoc,
  saveCloudUserState,
  savePersonalCustomWordsToCloud,
  deletePersonalCustomWordFromCloud,
} from '../utils/firebaseClient';

const STORAGE_KEY = 'ielts_listening_lexicon_v2';

function getTodayKey() {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

const DEFAULT_STUDY_PLAN = {
  mode: 'target_days', // 'target_days' | 'exam_date' | 'manual'
  targetDays: 30,
  examDate: '',
  manualDailyGoal: 25,
  startDateMs: Date.now(),
  isConfigured: false,
};

const DEFAULT_STATE = {
  wordStats: {},
  mistakeHistory: [],
  dailyActivity: {},
  customWords: [],
  studyPlan: DEFAULT_STUDY_PLAN,
  settings: {
    accent: 'en-GB',
    rate: 1.0,
    theme: 'dark',
    strictCase: false,
    autoPlayAudio: true,
    examTimerEnabled: false,
    customApiKey: '',
  },
};

function loadInitialLocalState() {
  try {
    // Migrate from v1 if v2 isn't saved yet
    const raw =
      localStorage.getItem(STORAGE_KEY) ||
      localStorage.getItem('ielts_listening_lexicon_v1');
    if (!raw) return DEFAULT_STATE;
    const parsed = JSON.parse(raw);
    return {
      ...DEFAULT_STATE,
      ...parsed,
      studyPlan: {
        ...DEFAULT_STUDY_PLAN,
        ...(parsed.studyPlan || {}),
      },
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return DEFAULT_STATE;
  }
}

// Merge local guest stats & cloud stats without losing mastered/bookmarked words
function mergeWordStats(localMap = {}, cloudMap = {}) {
  const merged = { ...localMap };
  for (const [wordId, cStat] of Object.entries(cloudMap)) {
    const lStat = merged[wordId];
    if (!lStat) {
      merged[wordId] = cStat;
    } else {
      const newerIsCloud = (cStat.lastPracticedAt || 0) >= (lStat.lastPracticedAt || 0);
      merged[wordId] = {
        attempts: Math.max(lStat.attempts || 0, cStat.attempts || 0),
        correct: Math.max(lStat.correct || 0, cStat.correct || 0),
        wrong: newerIsCloud ? cStat.wrong || 0 : lStat.wrong || 0,
        streak: newerIsCloud ? cStat.streak || 0 : lStat.streak || 0,
        mastered: Boolean(lStat.mastered || cStat.mastered),
        bookmarked: newerIsCloud ? Boolean(cStat.bookmarked) : Boolean(lStat.bookmarked),
        lastTypedWrong: newerIsCloud ? cStat.lastTypedWrong || null : lStat.lastTypedWrong || null,
        lastPracticedAt: Math.max(lStat.lastPracticedAt || 0, cStat.lastPracticedAt || 0),
      };
    }
  }
  return merged;
}

function mergeDailyActivity(localDaily = {}, cloudDaily = {}) {
  const merged = { ...localDaily };
  for (const [day, cAct] of Object.entries(cloudDaily)) {
    const lAct = merged[day];
    if (!lAct) {
      merged[day] = cAct;
    } else {
      merged[day] = {
        practiced: Math.max(lAct.practiced || 0, cAct.practiced || 0),
        correct: Math.max(lAct.correct || 0, cAct.correct || 0),
      };
    }
  }
  return merged;
}

export function useProgressStore() {
  const [state, setState] = useState(loadInitialLocalState);
  const [authUser, setAuthUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(isFirebaseConfigured);
  const [syncStatus, setSyncStatus] = useState('local'); // 'local' | 'syncing' | 'synced' | 'error'

  const isHydratingFromCloudRef = useRef(false);
  const lastRemoteTimestampRef = useRef(0);
  const saveTimerRef = useRef(null);

  const verifiedUser = isUserVerified(authUser) ? authUser : null;

  // 1. Always keep a fast local cache in localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore quota exceeded
    }
  }, [state]);

  // 2. Apply Dark/Light theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (state.settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.settings.theme]);

  // 3. Subscribe to Firebase Auth changes (persisted across sessions via browserLocalPersistence)
  useEffect(() => {
    const unsub = subscribeToAuthChanges((user) => {
      setAuthUser(user);
      setAuthLoading(false);
    });
    return () => unsub();
  }, []);

  // 4. Initial Cloud Hydration + Live Cross-Device Snapshot Listener when Verified User logs in
  useEffect(() => {
    if (!verifiedUser) {
      setSyncStatus('local');
      return undefined;
    }

    let cancelled = false;
    setSyncStatus('syncing');

    (async () => {
      try {
        const cloud = await fetchCloudUserData(verifiedUser.uid);
        if (cancelled) return;

        isHydratingFromCloudRef.current = true;
        setState((prev) => {
          const cData = cloud?.baseData || {};
          const mergedWordStats = mergeWordStats(prev.wordStats, cData.wordStats || {});
          const mergedDaily = mergeDailyActivity(prev.dailyActivity, cData.dailyActivity || {});
          const mergedSettings = {
            ...prev.settings,
            ...(cData.settings || {}),
            // Keep non-empty API key from either cloud or local
            customApiKey: cData.settings?.customApiKey || prev.settings.customApiKey || '',
          };
          const mergedPlan = cData.studyPlan?.isConfigured
            ? { ...DEFAULT_STUDY_PLAN, ...cData.studyPlan }
            : prev.studyPlan;

          const nextState = {
            ...prev,
            wordStats: mergedWordStats,
            dailyActivity: mergedDaily,
            mistakeHistory:
              (cData.mistakeHistory?.length || 0) >= prev.mistakeHistory.length
                ? cData.mistakeHistory || []
                : prev.mistakeHistory,
            customWords: cloud?.customWords || prev.customWords || [],
            studyPlan: mergedPlan,
            settings: mergedSettings,
          };

          // Push merged state back once so any prior guest progress is preserved in cloud
          saveCloudUserState(verifiedUser.uid, {
            wordStats: nextState.wordStats,
            dailyActivity: nextState.dailyActivity,
            mistakeHistory: nextState.mistakeHistory,
            studyPlan: nextState.studyPlan,
            settings: nextState.settings,
          }).catch(() => {});

          return nextState;
        });

        setSyncStatus('synced');
        setTimeout(() => {
          isHydratingFromCloudRef.current = false;
        }, 400);
      } catch (err) {
        console.warn('Cloud fetch error:', err);
        if (!cancelled) setSyncStatus('error');
      }
    })();

    // Real-time listener for updates made on another device (e.g., Mobile -> PC)
    const unsubDoc = subscribeToCloudUserDoc(verifiedUser.uid, (remoteDoc) => {
      const remoteTs = remoteDoc?.clientUpdatedAt || 0;
      if (remoteTs <= lastRemoteTimestampRef.current) return;
      lastRemoteTimestampRef.current = remoteTs;

      isHydratingFromCloudRef.current = true;
      setState((prev) => ({
        ...prev,
        wordStats: mergeWordStats(prev.wordStats, remoteDoc.wordStats || {}),
        dailyActivity: mergeDailyActivity(prev.dailyActivity, remoteDoc.dailyActivity || {}),
        mistakeHistory: remoteDoc.mistakeHistory || prev.mistakeHistory,
        studyPlan: remoteDoc.studyPlan
          ? { ...DEFAULT_STUDY_PLAN, ...remoteDoc.studyPlan }
          : prev.studyPlan,
        settings: {
          ...prev.settings,
          ...(remoteDoc.settings || {}),
        },
      }));
      setSyncStatus('synced');
      setTimeout(() => {
        isHydratingFromCloudRef.current = false;
      }, 300);
    });

    return () => {
      cancelled = true;
      unsubDoc();
    };
  }, [verifiedUser]);

  // 5. Debounced Cloud Save whenever user state mutates locally
  useEffect(() => {
    if (!verifiedUser || isHydratingFromCloudRef.current) return undefined;

    setSyncStatus('syncing');
    if (saveTimerRef.current) clearTimeout(saveTimerRef.current);

    saveTimerRef.current = setTimeout(async () => {
      try {
        lastRemoteTimestampRef.current = Date.now() + 2000;
        await saveCloudUserState(verifiedUser.uid, {
          wordStats: state.wordStats,
          dailyActivity: state.dailyActivity,
          mistakeHistory: state.mistakeHistory,
          studyPlan: state.studyPlan,
          settings: state.settings,
        });
        setSyncStatus('synced');
      } catch (err) {
        console.warn('Cloud save failed:', err);
        setSyncStatus('error');
      }
    }, 900);

    return () => {
      if (saveTimerRef.current) clearTimeout(saveTimerRef.current);
    };
  }, [
    verifiedUser,
    state.wordStats,
    state.dailyActivity,
    state.mistakeHistory,
    state.studyPlan,
    state.settings,
  ]);

  // Unified Vocabulary = 922 Base Audited Words + User's Personal Custom Words
  const allVocabulary = useMemo(() => {
    if (!state.customWords || state.customWords.length === 0) return VOCABULARY;
    return [...VOCABULARY, ...state.customWords];
  }, [state.customWords]);

  // Unified Categories = 37 Base Categories + dynamic counts / any custom category
  const allCategories = useMemo(() => {
    const map = new Map();
    CATEGORIES.forEach((c) => {
      map.set(c.id, { ...c });
    });

    (state.customWords || []).forEach((cw) => {
      if (map.has(cw.categoryId)) {
        const existing = map.get(cw.categoryId);
        existing.wordCount += 1;
      } else {
        map.set(cw.categoryId, {
          id: cw.categoryId,
          name: cw.categoryName || 'Personal Custom Vocabulary',
          group: 'Personal Custom',
          icon: 'Sparkles',
          sheetPage: 3,
          wordCount: 1,
          isCustomCategory: true,
        });
      }
    });

    return Array.from(map.values());
  }, [state.customWords]);

  const updateSettings = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        ...patch,
      },
    }));
  }, []);

  const updateStudyPlan = useCallback((patch) => {
    setState((prev) => ({
      ...prev,
      studyPlan: {
        ...prev.studyPlan,
        ...patch,
        startDateMs: patch.targetDays ? Date.now() : prev.studyPlan.startDateMs,
        isConfigured: true,
      },
    }));
  }, []);

  const addPersonalCustomWords = useCallback(
    async (analyzedItems) => {
      const existingLower = new Set(allVocabulary.map((v) => v.word.toLowerCase()));
      const now = Date.now();
      const newEntries = [];

      analyzedItems.forEach((item, idx) => {
        const cleanWord = (item.word || '').trim();
        if (!cleanWord || existingLower.has(cleanWord.toLowerCase())) return;
        existingLower.add(cleanWord.toLowerCase());

        const catId = item.categoryId || 'custom-personal';
        const id = `custom__${catId}__${cleanWord.toLowerCase().replace(/[^a-z0-9]+/g, '-')}_${now}_${idx}`;
        newEntries.push({
          id,
          index: allVocabulary.length + newEntries.length + 1,
          word: cleanWord,
          variants: Array.isArray(item.variants) ? item.variants : [],
          categoryId: catId,
          categoryName: item.categoryName || 'Personal Custom Vocabulary',
          group: 'Personal Custom',
          difficulty: item.difficulty || 'medium',
          tip: item.tip || null,
          isPhrase: cleanWord.includes(' ') || cleanWord.includes('-'),
          isCustom: true,
          isQualityIeltsWord: Boolean(item.isQualityIeltsWord),
          createdAt: now,
        });
      });

      if (newEntries.length === 0) return 0;

      setState((prev) => ({
        ...prev,
        customWords: [...(prev.customWords || []), ...newEntries],
      }));

      if (verifiedUser) {
        await savePersonalCustomWordsToCloud(verifiedUser.uid, newEntries, true);
      }

      return newEntries.length;
    },
    [allVocabulary, verifiedUser]
  );

  const removePersonalCustomWord = useCallback(
    async (wordId) => {
      setState((prev) => ({
        ...prev,
        customWords: (prev.customWords || []).filter((w) => w.id !== wordId),
      }));
      if (verifiedUser) {
        await deletePersonalCustomWordFromCloud(verifiedUser.uid, wordId);
      }
    },
    [verifiedUser]
  );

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
            lastPracticedAt: Date.now(),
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
            lastPracticedAt: Date.now(),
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
      const autoMastered = isCorrect ? existing.mastered || newStreak >= 2 : false;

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
            lastPracticedAt: Date.now(),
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
    setState((prev) => ({
      ...DEFAULT_STATE,
      ...parsed,
      studyPlan: {
        ...DEFAULT_STUDY_PLAN,
        ...(parsed.studyPlan || prev.studyPlan),
      },
      settings: {
        ...DEFAULT_STATE.settings,
        ...(parsed.settings || {}),
      },
    }));
  }, []);

  const resetAllProgress = useCallback(() => {
    setState((prev) => ({
      ...DEFAULT_STATE,
      customWords: prev.customWords,
      studyPlan: prev.studyPlan,
      settings: prev.settings,
    }));
  }, []);

  // Derived analytics & Smart Study Plan metrics
  const metrics = useMemo(() => {
    const today = getTodayKey();
    const todayStats = state.dailyActivity[today] || { practiced: 0, correct: 0 };

    let masteredCount = 0;
    let bookmarkedCount = 0;
    let misspelledWordsCount = 0;
    let totalAttempts = 0;
    let totalCorrect = 0;

    allVocabulary.forEach((v) => {
      const st = state.wordStats[v.id];
      if (!st) return;
      if (st.mastered) masteredCount++;
      if (st.bookmarked) bookmarkedCount++;
      if (st.wrong > 0 && !st.mastered) misspelledWordsCount++;
      totalAttempts += st.attempts || 0;
      totalCorrect += st.correct || 0;
    });

    const smartPlan = computeSmartStudyPlan({
      allVocabulary,
      wordStats: state.wordStats,
      studyPlan: state.studyPlan,
      todayPracticed: todayStats.practiced,
    });

    // Consecutive daily streak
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

    const overallAccuracy =
      totalAttempts > 0 ? Math.round((totalCorrect / totalAttempts) * 100) : 100;

    return {
      totalWords: allVocabulary.length,
      baseWordsCount: VOCABULARY.length,
      customWordsCount: (state.customWords || []).length,
      masteredCount,
      unlearnedCount: allVocabulary.length - masteredCount,
      bookmarkedCount,
      misspelledWordsCount,
      totalAttempts,
      totalCorrect,
      overallAccuracy,
      todayPracticed: todayStats.practiced,
      todayCorrect: todayStats.correct,
      dailyGoal: smartPlan.dailyGoal,
      smartPlan,
      streakDays,
      last14Days,
    };
  }, [state, allVocabulary]);

  return {
    state,
    authUser,
    verifiedUser,
    authLoading,
    syncStatus,
    setAuthUser,
    allVocabulary,
    allCategories,
    customWords: state.customWords || [],
    studyPlan: state.studyPlan,
    settings: state.settings,
    wordStats: state.wordStats,
    mistakeHistory: state.mistakeHistory,
    metrics,
    updateSettings,
    updateStudyPlan,
    addPersonalCustomWords,
    removePersonalCustomWord,
    toggleBookmark,
    toggleMastered,
    recordAttempt,
    clearMistakeForWord,
    exportProgressJson,
    importProgressJson,
    resetAllProgress,
  };
}
