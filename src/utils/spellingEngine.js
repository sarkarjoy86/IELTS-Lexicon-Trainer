// IELTS Listening Spelling Verification & Character-Level Visual Diff Engine

// Common UK <-> US algorithmic transformations accepted by IELTS
const UK_US_RULES = [
  [/colour/g, 'color'],
  [/honour/g, 'honor'],
  [/favour/g, 'favor'],
  [/labour/g, 'labor'],
  [/neighbour/g, 'neighbor'],
  [/behaviour/g, 'behavior'],
  [/humour/g, 'humor'],
  [/centre/g, 'center'],
  [/theatre/g, 'theater'],
  [/metre/g, 'meter'],
  [/litre/g, 'liter'],
  [/fibre/g, 'fiber'],
  [/catalogue/g, 'catalog'],
  [/dialogue/g, 'dialog'],
  [/programme/g, 'program'],
  [/travell/g, 'travel'],
  [/cancell/g, 'cancel'],
  [/snorkell/g, 'snorkel'],
  [/jewellery/g, 'jewelry'],
  [/aluminium/g, 'aluminum'],
  [/archaeology/g, 'archeology'],
  [/encyclopaedia/g, 'encyclopedia'],
  [/paediatric/g, 'pediatric'],
  [/defence/g, 'defense'],
  [/offence/g, 'offense'],
  [/licence/g, 'license'],
  [/practise/g, 'practice'],
  [/fertiliser/g, 'fertilizer'],
  [/organis/g, 'organiz'],
  [/realis/g, 'realiz'],
  [/recognis/g, 'recogniz'],
  [/specialis/g, 'specializ'],
  [/analys/g, 'analyz'],
  [/grey/g, 'gray'],
  [/yoghurt/g, 'yogurt'],
  [/cheque/g, 'check'],
  [/fulfilment/g, 'fulfillment'],
];

function normalizeSpaces(str) {
  return str
    .trim()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ');
}

export function generateAcceptedForms(item) {
  const forms = new Set();
  const baseList = [item.word, ...(item.variants || [])];

  baseList.forEach((form) => {
    const clean = normalizeSpaces(form);
    forms.add(clean);
    // Apply UK -> US rule variants automatically
    let usVariant = clean.toLowerCase();
    UK_US_RULES.forEach(([ukRegex, usRepl]) => {
      if (ukRegex.test(usVariant)) {
        const transformed = usVariant.replace(ukRegex, usRepl);
        forms.add(transformed);
      }
    });
  });

  return Array.from(forms);
}

/**
 * Checks user input against IELTS Listening standards.
 *Note: Official Computer-Delivered IELTS accepts ALL CAPS or standard case.
 * If strictCase is enabled in settings, proper nouns must match capitalization unless typed in ALL CAPS.
 */
export function evaluateSpelling(userInput, item, options = { strictCase: false }) {
  const raw = normalizeSpaces(userInput || '');
  if (!raw) {
    return {
      isCorrect: false,
      matchedVariant: null,
      isVariantMatch: false,
      reason: 'empty',
      diff: computeCharDiff('', item.word),
    };
  }

  const isAllCaps = raw.length > 1 && raw === raw.toUpperCase() && /[A-Z]/.test(raw);
  const acceptedForms = generateAcceptedForms(item);

  for (const form of acceptedForms) {
    const exactMatch = raw === form;
    const caseInsensitiveMatch = raw.toLowerCase() === form.toLowerCase();

    if (exactMatch || (!options.strictCase && caseInsensitiveMatch) || (options.strictCase && isAllCaps && caseInsensitiveMatch)) {
      const isPrimary = form.toLowerCase() === normalizeSpaces(item.word).toLowerCase();
      return {
        isCorrect: true,
        matchedVariant: form,
        isVariantMatch: !isPrimary,
        reason: isPrimary ? 'exact' : 'accepted_variant',
        diff: computeCharDiff(raw, form),
      };
    }
  }

  // Check if only capitalization failed under strictCase
  if (options.strictCase) {
    const caseOnlyForm = acceptedForms.find((f) => f.toLowerCase() === raw.toLowerCase());
    if (caseOnlyForm) {
      return {
        isCorrect: false,
        matchedVariant: null,
        isVariantMatch: false,
        reason: 'capitalization',
        diff: computeCharDiff(raw, item.word, true),
      };
    }
  }

  // Pick closest accepted form so US spellers see diff against US if closer, or primary UK
  let bestTarget = item.word;
  let bestDist = Infinity;
  for (const form of acceptedForms) {
    const d = levenshteinDistance(raw.toLowerCase(), form.toLowerCase());
    if (d < bestDist) {
      bestDist = d;
      bestTarget = form;
    }
  }

  return {
    isCorrect: false,
    matchedVariant: null,
    isVariantMatch: false,
    closestTarget: bestTarget,
    editDistance: bestDist,
    reason: 'misspelled',
    diff: computeCharDiff(raw, bestTarget, false),
  };
}

export function levenshteinDistance(a, b) {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost
      );
    }
  }
  return dp[m][n];
}

/**
 * Character-level alignment & swap detector for visual mistake feedback.
 * Produces structured tokens for both user's typed attempt and the target spelling:
 * token types: 'correct' | 'wrong' | 'extra' | 'missing' | 'swapped'
 */
export function computeCharDiff(typedRaw, targetRaw, caseSensitive = false) {
  const typed = normalizeSpaces(typedRaw);
  const target = normalizeSpaces(targetRaw);

  const a = caseSensitive ? typed : typed.toLowerCase();
  const b = caseSensitive ? target : target.toLowerCase();

  const m = a.length;
  const n = b.length;

  // DP matrix for alignment
  const dp = Array.from({ length: m + 1 }, () => new Array(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j - 1] + cost, // match or substitution
        dp[i - 1][j] + 1,        // extra char in typed
        dp[i][j - 1] + 1         // missing char from target
      );
    }
  }

  // Backtrack to build raw alignment ops
  const ops = [];
  let i = m;
  let j = n;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && a[i - 1] === b[j - 1] && dp[i][j] === dp[i - 1][j - 1]) {
      ops.push({ type: 'correct', typedChar: typed[i - 1], targetChar: target[j - 1] });
      i--;
      j--;
    } else if (i > 0 && j > 0 && dp[i][j] === dp[i - 1][j - 1] + 1) {
      ops.push({ type: 'wrong', typedChar: typed[i - 1], targetChar: target[j - 1] });
      i--;
      j--;
    } else if (j > 0 && (i === 0 || dp[i][j] === dp[i][j - 1] + 1)) {
      ops.push({ type: 'missing', typedChar: null, targetChar: target[j - 1] });
      j--;
    } else {
      ops.push({ type: 'extra', typedChar: typed[i - 1], targetChar: null });
      i--;
    }
  }
  ops.reverse();

  // Post-process adjacent substitutions to detect swapped letters (e.g., "ie" vs "ei")
  for (let k = 0; k < ops.length - 1; k++) {
    const curr = ops[k];
    const next = ops[k + 1];
    if (
      curr.type === 'wrong' &&
      next.type === 'wrong' &&
      curr.typedChar?.toLowerCase() === next.targetChar?.toLowerCase() &&
      next.typedChar?.toLowerCase() === curr.targetChar?.toLowerCase()
    ) {
      curr.type = 'swapped';
      next.type = 'swapped';
      k++;
    }
  }

  // Summarize diagnostics for quick human feedback
  const missingChars = ops.filter((o) => o.type === 'missing').map((o) => o.targetChar);
  const extraChars = ops.filter((o) => o.type === 'extra').map((o) => o.typedChar);
  const swappedCount = ops.filter((o) => o.type === 'swapped').length / 2;
  const wrongPairs = ops
    .filter((o) => o.type === 'wrong')
    .map((o) => `"${o.typedChar}" → "${o.targetChar}"`);

  const summaryParts = [];
  if (swappedCount > 0) {
    summaryParts.push(`${swappedCount} swapped pair${swappedCount > 1 ? 's' : ''}`);
  }
  if (missingChars.length > 0) {
    summaryParts.push(`Missing: ${missingChars.map((c) => (c === ' ' ? '[space]' : `"${c}"`)).join(', ')}`);
  }
  if (extraChars.length > 0) {
    summaryParts.push(`Extra: ${extraChars.map((c) => (c === ' ' ? '[space]' : `"${c}"`)).join(', ')}`);
  }
  if (wrongPairs.length > 0) {
    summaryParts.push(`Replaced: ${wrongPairs.join(', ')}`);
  }

  return {
    ops,
    summary: summaryParts.join(' • ') || 'Exact match!',
    stats: {
      missing: missingChars.length,
      extra: extraChars.length,
      swapped: swappedCount,
      wrong: wrongPairs.length,
    },
  };
}
