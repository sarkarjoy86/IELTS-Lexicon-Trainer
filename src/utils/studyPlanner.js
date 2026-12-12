// Smart Target-Days Exam Countdown & Category-Balanced Daily Mission Engine

/**
 * Calculates remaining days and dynamic daily word target based on the user's
 * study plan (e.g. "Finish all words in 25 days" or specific exam date).
 */
export function computeSmartStudyPlan({
  allVocabulary,
  wordStats,
  studyPlan = {},
  todayPracticed = 0,
}) {
  const totalWords = allVocabulary.length;
  let masteredCount = 0;
  allVocabulary.forEach((w) => {
    if (wordStats[w.id]?.mastered) masteredCount++;
  });

  const remainingWords = Math.max(0, totalWords - masteredCount);

  const planMode = studyPlan.mode || 'target_days'; // 'target_days' | 'exam_date' | 'manual'
  const configuredDays = Number(studyPlan.targetDays) || 30;
  const startDateMs = studyPlan.startDateMs || Date.now();

  let daysLeft = configuredDays;

  if (planMode === 'exam_date' && studyPlan.examDate) {
    const examMs = new Date(studyPlan.examDate + 'T23:59:59').getTime();
    const diffDays = Math.ceil((examMs - Date.now()) / (1000 * 60 * 60 * 24));
    daysLeft = Math.max(1, diffDays);
  } else if (planMode === 'target_days') {
    const elapsedDays = Math.floor((Date.now() - startDateMs) / (1000 * 60 * 60 * 24));
    daysLeft = Math.max(1, configuredDays - elapsedDays);
  }

  let dailyGoal = Number(studyPlan.manualDailyGoal) || 25;
  if (planMode !== 'manual') {
    // Include words already mastered today so the daily bar doesn't shrink mid-session
    const effectivePool = remainingWords + todayPracticed;
    dailyGoal = remainingWords === 0 ? 15 : Math.max(5, Math.ceil(effectivePool / daysLeft));
  }

  // Group remaining unmastered counts by category so user sees how categories are distributed
  const categoryBreakdownMap = {};
  allVocabulary.forEach((w) => {
    if (!categoryBreakdownMap[w.categoryId]) {
      categoryBreakdownMap[w.categoryId] = {
        categoryId: w.categoryId,
        categoryName: w.categoryName,
        total: 0,
        mastered: 0,
        remaining: 0,
        isCustom: Boolean(w.isCustom),
      };
    }
    const bucket = categoryBreakdownMap[w.categoryId];
    bucket.total++;
    if (wordStats[w.id]?.mastered) {
      bucket.mastered++;
    } else {
      bucket.remaining++;
    }
  });

  const activeCategories = Object.values(categoryBreakdownMap).filter((c) => c.remaining > 0);

  return {
    planMode,
    targetDays: configuredDays,
    examDate: studyPlan.examDate || '',
    daysLeft,
    dailyGoal,
    totalWords,
    masteredCount,
    remainingWords,
    activeCategoriesCount: activeCategories.length,
    isSetupComplete: Boolean(studyPlan.isConfigured),
  };
}

/**
 * Builds Today's Smart Mission Queue across ALL categories intelligently:
 * 1. Priority 1 (up to 25%): Unmastered words from Mistake Bank (Spaced Repetition)
 * 2. Priority 2 (up to 20%): User's Personal Custom Words + Bookmarked / High-Risk Traps
 * 3. Priority 3 (remaining): Proportional Round-Robin across all unmastered IELTS categories
 *    (ordered from high-yield core categories to specialized topics)
 */
export function buildSmartDailyMissionQueue({
  allVocabulary,
  wordStats,
  dailyGoal = 30,
}) {
  const targetSize = Math.max(10, Math.min(80, dailyGoal));
  const pickedIds = new Set();
  const mission = [];

  const unmastered = allVocabulary.filter((w) => !wordStats[w.id]?.mastered);
  if (unmastered.length === 0) {
    // Everything mastered! Return a random refresher mix
    return [...allVocabulary].sort(() => Math.random() - 0.5).slice(0, targetSize);
  }

  // 1. Spaced Repetition Mistakes first (up to 25% of daily target)
  const mistakesQuota = Math.ceil(targetSize * 0.25);
  const mistakes = unmastered
    .filter((w) => (wordStats[w.id]?.wrong || 0) > 0)
    .sort((a, b) => (wordStats[b.id]?.wrong || 0) - (wordStats[a.id]?.wrong || 0));

  for (const item of mistakes.slice(0, mistakesQuota)) {
    mission.push(item);
    pickedIds.add(item.id);
  }

  // 2. Personal Custom Words + Bookmarked + High-Risk Traps (up to 25% of daily target)
  const priorityQuota = Math.ceil(targetSize * 0.25);
  const highPriority = unmastered.filter(
    (w) =>
      !pickedIds.has(w.id) &&
      (w.isCustom || wordStats[w.id]?.bookmarked || w.difficulty === 'hard')
  );

  for (const item of highPriority.slice(0, priorityQuota)) {
    mission.push(item);
    pickedIds.add(item.id);
  }

  // 3. Round-Robin Category Balancing across all remaining unmastered categories
  const byCategory = new Map();
  for (const w of unmastered) {
    if (pickedIds.has(w.id)) continue;
    if (!byCategory.has(w.categoryId)) {
      byCategory.set(w.categoryId, []);
    }
    byCategory.get(w.categoryId).push(w);
  }

  // Sort categories so categories with more remaining words contribute proportionally more
  const categoryQueues = Array.from(byCategory.values()).sort(
    (a, b) => b.length - a.length
  );

  let addedInPass = true;
  while (mission.length < targetSize && addedInPass) {
    addedInPass = false;
    for (const q of categoryQueues) {
      if (mission.length >= targetSize) break;
      if (q.length > 0) {
        const nextWord = q.shift();
        mission.push(nextWord);
        pickedIds.add(nextWord.id);
        addedInPass = true;
      }
    }
  }

  return mission;
}
