// Google Gemini AI Spelling Coach & Custom Vocabulary Categorizer
// Upgraded to Gemini 3.8 / 3.5 Flash with automatic future-proof model discovery,
// localStorage response caching, and zero-downtime Smart Linguistic Fallback.

import { computeCharDiff } from './spellingEngine.js';

const DEFAULT_PROJECT = 'projects/106913100687';
const CACHE_STORAGE_KEY = 'ielts_ai_coach_cache_v2';

// Live verified models in priority order (1.2s ultra-low latency first, then deeper flash fallbacks)
const PREFERRED_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash',
  'gemini-3.8-flash',
];

let dynamicallyDiscoveredModel = null;

export function getActiveApiKey(customKeyFromSettings = '') {
  if (customKeyFromSettings && customKeyFromSettings.trim()) {
    return customKeyFromSettings.trim();
  }
  const envKey = import.meta.env.VITE_GEMINI_API_KEY;
  if (envKey && envKey.trim()) {
    return envKey.trim();
  }
  return '';
}

export function hasAnyActiveApiKey(customKeyFromSettings = '') {
  return Boolean(getActiveApiKey(customKeyFromSettings));
}

export function getGeminiProjectInfo() {
  return {
    projectName: import.meta.env.VITE_GEMINI_PROJECT_NAME || DEFAULT_PROJECT,
    projectNumber: import.meta.env.VITE_GEMINI_PROJECT_NUMBER || '106913100687',
  };
}

function readCoachCache() {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function writeCoachCache(cacheKey, data) {
  try {
    const current = readCoachCache();
    const keys = Object.keys(current);
    if (keys.length > 250) {
      delete current[keys[0]];
    }
    current[cacheKey] = data;
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota warnings
  }
}

// Auto-discover an available Flash text model if pinned model IDs ever rotate in the future
async function discoverWorkingFlashModel(apiKey) {
  if (dynamicallyDiscoveredModel) return dynamicallyDiscoveredModel;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`
    );
    if (!res.ok) return null;
    const data = await res.json();
    const candidates = (data.models || []).filter((m) => {
      const name = (m.name || '').toLowerCase();
      const supportsGen = (m.supportedGenerationMethods || []).includes('generateContent');
      const isExcluded = /(tts|image|transcribe|robotics|computer-use|lyria|banana)/.test(name);
      return supportsGen && !isExcluded && name.includes('gemini') && name.includes('flash');
    });
    if (candidates.length > 0) {
      // Prefer latest flash model
      const chosen = candidates[candidates.length - 1].name.replace(/^models\//, '');
      dynamicallyDiscoveredModel = chosen;
      return chosen;
    }
  } catch {
    // Ignore discovery failure
  }
  return null;
}

/**
 * Low-level resilient JSON call to Google Gemini Generative Language API.
 */
async function callGeminiJson({ prompt, apiKey, maxOutputTokens = 1400, temperature = 0.35 }) {
  const modelsToAttempt = [...PREFERRED_MODELS];
  let lastError = null;
  let sawAll404 = true;

  const trySingleModel = async (modelName) => {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 16000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: {
            temperature,
            maxOutputTokens,
            responseMimeType: 'application/json',
          },
        }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (!res.ok) {
        let errDetail = `API HTTP ${res.status}`;
        try {
          const errJson = await res.json();
          if (errJson?.error?.message) {
            errDetail = `HTTP ${res.status}: ${errJson.error.message.slice(0, 90)}`;
          }
        } catch {
          // Ignore body parse failure
        }
        const err = new Error(errDetail);
        err.status = res.status;
        throw err;
      }

      const data = await res.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      // Skip internal thought parts on reasoning-capable Gemini 3.x models
      const answerPart = parts.find((p) => !p.thought && typeof p.text === 'string') || parts[0];
      const rawText = answerPart?.text;
      if (!rawText) {
        throw new Error('Empty response from Gemini');
      }

      const cleanedJson = rawText
        .replace(/^```json\s*/i, '')
        .replace(/```\s*$/i, '')
        .trim();
      return { parsed: JSON.parse(cleanedJson), modelUsed: modelName };
    } finally {
      clearTimeout(timeoutId);
    }
  };

  for (const model of modelsToAttempt) {
    try {
      return await trySingleModel(model);
    } catch (err) {
      lastError = err;
      if (err.status !== 404) {
        sawAll404 = false;
      }
      // Invalid API key (400 API_KEY_INVALID / 401) or Quota exceeded (429): stop retrying other models if key itself is invalid
      if (err.status === 400 || err.status === 401) {
        break;
      }
    }
  }

  // Future-proof auto-discovery fallback if model names ever change
  if (sawAll404) {
    const discovered = await discoverWorkingFlashModel(apiKey);
    if (discovered && !modelsToAttempt.includes(discovered)) {
      try {
        return await trySingleModel(discovered);
      } catch (err) {
        lastError = err;
      }
    }
  }

  throw lastError || new Error('Gemini API request failed');
}

// Deterministic offline fallback coach so users are never stranded offline or without a key
function buildSmartLocalCoach(item, userAttempt = '') {
  const word = item.word;
  const hasAttempt = Boolean(
    userAttempt && userAttempt.trim() && userAttempt.trim().toLowerCase() !== word.toLowerCase()
  );
  const diff = hasAttempt ? computeCharDiff(userAttempt, word) : null;

  const syllables = word
    .split(' ')
    .map((part) =>
      part
        .replace(/([aeiouy]+[^aeiouy\s-]{1})(?=[^aeiouy\s-][aeiouy])/gi, '$1·')
        .replace(/([aeiouy]{2})(?=[aeiouy])/gi, '$1·')
    )
    .join('  ');

  const doubleMatches = [...word.matchAll(/([a-z])\1/gi)].map((m) => m[1].toLowerCase());
  const doubleNote = doubleMatches.length
    ? `Watch out for double ${doubleMatches.map((c) => `"${c.toUpperCase()}${c.toUpperCase()}"`).join(' and ')}.`
    : 'Listen carefully to unstressed vowel syllables in fast British speech.';

  const mistakeAnalysis = hasAttempt
    ? `You typed "${userAttempt}" instead of "${word}" (${diff.summary}). ${item.tip || doubleNote}`
    : item.tip
      ? `High-frequency IELTS trap alert: ${item.tip}`
      : `"${word}" has ${word.replace(/\s+/g, '').length} letters${
          item.variants?.length ? ` (also accepted: ${item.variants.join(', ')})` : ''
        }. ${doubleNote}`;

  const pronunciationTip = `${syllables} — ${doubleNote}`;

  const mnemonic = item.tip
    ? `Anchor Rule: ${item.tip}`
    : doubleMatches.length
      ? `Visual Anchor: Picture the twin letters (${doubleMatches.map((l) => l + l).join(', ')}) standing side-by-side inside "${word}".`
      : `Chunking Trick: Break "${word}" into smaller familiar chunks (${syllables.replace(/·/g, ' - ')}) as you type.`;

  const contextSentence = `IELTS Listening (${item.categoryName}): "Please write '${word}' clearly in the booking form answer box."`;

  return {
    mistakeAnalysis,
    syllableBreakdown: pronunciationTip,
    mnemonic,
    contextSentence,
    source: 'smart-fallback',
  };
}

/**
 * Calls Google Gemini API for word-specific 4-part IELTS Spelling Coaching.
 */
export async function fetchAiSpellingCoach({
  item,
  userAttempt = '',
  customApiKey = '',
  bypassCache = false,
}) {
  const cleanAttempt = (userAttempt || '').trim();
  const cacheKey = `${item.id}__${cleanAttempt.toLowerCase() || '_trick_'}`;

  if (!bypassCache) {
    const cached = readCoachCache()[cacheKey];
    if (cached && cached.source === 'gemini-ai') {
      return { ...cached, cached: true };
    }
  }

  const apiKey = getActiveApiKey(customApiKey);
  if (!apiKey) {
    return {
      ...buildSmartLocalCoach(item, cleanAttempt),
      fallbackReason: 'No Gemini API Key configured yet',
    };
  }

  const prompt = `You are an elite Cambridge IELTS Listening & Spelling Coach.
Target IELTS vocabulary word/phrase: "${item.word}" (Category: "${item.categoryName}"${
    item.variants?.length ? `, Accepted US/variants: ${item.variants.join(', ')}` : ''
  }).
${
  cleanAttempt
    ? `Student's misspelled attempt: "${cleanAttempt}". Analyze this exact mistake against "${item.word}".`
    : `Give a specific, tailored spelling analysis strictly for "${item.word}".`
}

Return ONLY a valid JSON object with these exact 4 string keys (concise, vivid, student-friendly, max 2 sentences per field):
{
  "mistakeAnalysis": "${
    cleanAttempt
      ? 'Exact explanation of what went wrong in their attempt compared to the correct IELTS spelling.'
      : 'Why IELTS candidates specifically misspell THIS word (silent letters, vowel schwa, double consonants, or UK vs US trap).'
  }",
  "syllableBreakdown": "Syllable-by-syllable breakdown with hyphens and British pronunciation tip specific to this word (e.g., ac-com-mo-da-tion — double C, double M).",
  "mnemonic": "A creative, unforgettable memory trick or mnemonic uniquely crafted for "${item.word}".",
  "contextSentence": "A realistic IELTS Listening exam transcript sentence (Section 1-4) naturally featuring '${item.word}'."
}`;

  try {
    const { parsed, modelUsed } = await callGeminiJson({
      prompt,
      apiKey,
      maxOutputTokens: 1200,
      temperature: 0.4,
    });

    if (
      parsed.mistakeAnalysis &&
      parsed.syllableBreakdown &&
      parsed.mnemonic &&
      parsed.contextSentence
    ) {
      const result = {
        mistakeAnalysis: parsed.mistakeAnalysis,
        syllableBreakdown: parsed.syllableBreakdown,
        mnemonic: parsed.mnemonic,
        contextSentence: parsed.contextSentence,
        source: 'gemini-ai',
        modelUsed,
      };
      writeCoachCache(cacheKey, result);
      return result;
    }
    throw new Error('Incomplete JSON structure returned');
  } catch (err) {
    const fallback = buildSmartLocalCoach(item, cleanAttempt);
    return {
      ...fallback,
      fallbackReason: err.message || 'Offline / API limit',
    };
  }
}

/**
 * Raw text multi-format parser for pasted Excel columns, Word docs, CSV, or line lists.
 */
export function extractRawWordsFromText(rawText) {
  if (!rawText || !rawText.trim()) return [];

  // Split by newlines, tabs (Excel), commas, semicolons, or bullet characters
  const tokens = rawText
    .split(/[\r\n\t,;•●▪|]+/)
    .map((line) =>
      line
        // Strip leading numbering like "1. ", "2) ", "- "
        .replace(/^\s*(\d+[.)\]]|[-*–—])\s*/, '')
        // Strip surrounding quotes
        .replace(/^["']+|["']+$/g, '')
        .replace(/\s+/g, ' ')
        .trim()
    )
    .filter((token) => {
      if (token.length < 2 || token.length > 55) return false;
      // Must contain at least two letters and look like English words/phrases
      if (!/[a-zA-Z]{2,}/.test(token)) return false;
      // Ignore common Excel header words
      if (/^(word|words|vocabulary|category|meaning|sl|no|serial|index)$/i.test(token)) {
        return false;
      }
      return true;
    });

  // Deduplicate case-insensitively while preserving clean casing
  const seen = new Set();
  const unique = [];
  for (const t of tokens) {
    const lower = t.toLowerCase();
    if (!seen.has(lower)) {
      seen.add(lower);
      unique.push(t);
    }
  }
  return unique;
}

/**
 * Uses Gemini AI to spell-check, standardize to IELTS British English, map US variants,
 * and auto-categorize user-pasted words into the 37 IELTS categories (or a custom category).
 */
export async function analyzeAndCategorizeCustomWords({
  rawWords,
  existingCategories,
  customApiKey = '',
}) {
  const apiKey = getActiveApiKey(customApiKey);
  if (!apiKey) {
    const noKeyErr = new Error('API_KEY_REQUIRED');
    noKeyErr.code = 'API_KEY_REQUIRED';
    throw noKeyErr;
  }

  const categoryListStr = existingCategories.map((c) => `${c.id}: "${c.name}"`).join('\n');
  const results = [];

  // Process in batches of 30 words for reliable structured JSON output
  const batchSize = 30;
  for (let i = 0; i < rawWords.length; i += batchSize) {
    const batch = rawWords.slice(i, i + batchSize);
    const prompt = `You are a Cambridge IELTS Vocabulary Auditor.
A student pasted these words/phrases to add to their IELTS Listening practice bank:
${JSON.stringify(batch)}

Available IELTS Categories (id: "Name"):
${categoryListStr}
custom-personal: "Personal Custom Vocabulary"

For each pasted item:
1. Audit & correct any spelling mistake to standard British IELTS spelling ("word"). Keep proper nouns capitalized, regular words lowercase.
2. Pick the best matching "categoryId" and "categoryName" from the list above (use an existing category whenever it fits!).
3. Add "variants" array (e.g. valid US spelling if different from UK, else []).
4. Set "difficulty" to "easy", "medium", or "hard" (based on IELTS spelling difficulty).
5. Write a short 1-sentence spelling or listening "tip" (max 14 words).
6. Set "isQualityIeltsWord": true if it is a genuine, useful English vocabulary word/phrase suitable for IELTS Listening.

Return ONLY a JSON object with an "items" array:
{
  "items": [
    {
      "original": "pasted text",
      "word": "corrected British IELTS spelling",
      "categoryId": "matching-id",
      "categoryName": "Matching Category Name",
      "variants": [],
      "difficulty": "medium",
      "tip": "Short spelling tip.",
      "isQualityIeltsWord": true
    }
  ]
}`;

    const { parsed } = await callGeminiJson({
      prompt,
      apiKey,
      maxOutputTokens: 3500,
      temperature: 0.2,
    });

    if (Array.isArray(parsed?.items)) {
      results.push(...parsed.items);
    }
  }

  return results;
}
