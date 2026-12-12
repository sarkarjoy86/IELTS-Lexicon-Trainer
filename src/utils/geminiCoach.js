// Google Gemini AI Spelling Coach Integration
// Supports both Google AI Studio & Vertex AI Express Mode API keys,
// localStorage response caching, and a zero-downtime Smart Linguistic Fallback Coach.

import { computeCharDiff } from './spellingEngine';

const DEFAULT_PROJECT = 'projects/106913100687';
const CACHE_STORAGE_KEY = 'ielts_ai_coach_cache_v1';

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
    // Cap cache at 150 entries to stay lightweight
    const keys = Object.keys(current);
    if (keys.length > 150) {
      delete current[keys[0]];
    }
    current[cacheKey] = data;
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Ignore storage quota warnings
  }
}

// Deterministic syllable splitter & offline fallback coach so users are never stranded offline or rate-limited
function buildSmartLocalCoach(item, userAttempt = '') {
  const word = item.word;
  const hasAttempt = Boolean(userAttempt && userAttempt.trim() && userAttempt.trim().toLowerCase() !== word.toLowerCase());
  const diff = hasAttempt ? computeCharDiff(userAttempt, word) : null;

  // Heuristic syllable segmentation
  const syllables = word
    .split(' ')
    .map((part) =>
      part
        .replace(/([aeiouy]+[^aeiouy\s-]{1})(?=[^aeiouy\s-][aeiouy])/gi, '$1·')
        .replace(/([aeiouy]{2})(?=[aeiouy])/gi, '$1·')
    )
    .join('  ');

  // Detect double letters for targeted tips
  const doubleMatches = [...word.matchAll(/([a-z])\1/gi)].map((m) => m[1].toLowerCase());
  const doubleNote = doubleMatches.length
    ? `Watch out for double ${doubleMatches.map((c) => `"${c.toUpperCase()}${c.toUpperCase()}"`).join(' and ')}.`
    : 'Listen carefully to unstressed vowel syllables in fast British speech.';

  const mistakeAnalysis = hasAttempt
    ? `You typed "${userAttempt}" instead of "${word}" (${diff.summary}). ${item.tip || doubleNote}`
    : item.tip
      ? `High-frequency IELTS trap alert: ${item.tip}`
      : `"${word}" has ${word.replace(/\s+/g, '').length} letters${item.variants?.length ? ` (also accepted: ${item.variants.join(', ')})` : ''}. ${doubleNote}`;

  const pronunciationTip = `${syllables} — ${doubleNote}`;

  const mnemonic = item.tip
    ? `Anchor Rule: ${item.tip}`
    : doubleMatches.length
      ? `Visual Anchor: Picture the twin letters (${doubleMatches.map((l) => l + l).join(', ')}) standing side-by-side inside "${word}".`
      : `Chunking Trick: Break "${word}" into smaller familiar chunks (${syllables.replace(/·/g, ' - ')}) as you type.`;

  const contextTemplates = {
    'Money matters': `IELTS Section 1: "Please note that payment must include the ${word.toLowerCase()} before Friday."`,
    'Studying at college/university': `IELTS Section 3: "All first-year students should check the ${word.toLowerCase()} with their tutor."`,
    'Health': `IELTS Section 2: "The fitness centre specialist emphasized ${word.toLowerCase()} during the orientation talk."`,
    'Touring': `IELTS Section 1: "Your booking confirmation covers the ${word.toLowerCase()} at no extra cost."`,
    'Transportations': `IELTS Section 2: "Passengers transferring to the ${word.toLowerCase()} should wait near Gate B."`,
    'Vehicles': `IELTS Section 1: "There is a regular ${word.toLowerCase()} operating between the station and city centre."`,
  };

  const contextSentence =
    contextTemplates[item.categoryName] ||
    `IELTS Listening (${item.categoryName}): "Could you write down '${word}' in Question 7 on the booking form?"`;

  return {
    mistakeAnalysis,
    syllableBreakdown: pronunciationTip,
    mnemonic,
    contextSentence,
    source: 'smart-fallback',
  };
}

/**
 * Calls Google Gemini API for structured 4-part IELTS Spelling Coaching.
 * Automatically tries Vertex Express endpoint (for AQ.* keys) and Generative Language endpoint.
 */
export async function fetchAiSpellingCoach({ item, userAttempt = '', customApiKey = '' }) {
  const cleanAttempt = (userAttempt || '').trim();
  const cacheKey = `${item.id}__${cleanAttempt.toLowerCase() || '_trick_'}`;
  const cached = readCoachCache()[cacheKey];
  if (cached) {
    return { ...cached, cached: true };
  }

  const apiKey = getActiveApiKey(customApiKey);
  if (!apiKey) {
    return buildSmartLocalCoach(item, cleanAttempt);
  }

  const prompt = `You are an expert IELTS Listening & Spelling Coach.
Target IELTS vocabulary word/phrase: "${item.word}" (Category: "${item.categoryName}"${item.variants?.length ? `, Accepted variants: ${item.variants.join(', ')}` : ''}).
${cleanAttempt ? `Student's misspelled attempt: "${cleanAttempt}".` : 'The student clicked "AI Memory Trick" to master this spelling before testing.'}

Return ONLY a valid JSON object with these exact 4 string keys (concise, vivid, student-friendly, max 2 sentences per field):
{
  "mistakeAnalysis": "${cleanAttempt ? 'Exact explanation of what went wrong in their attempt compared to the correct IELTS spelling.' : 'Why IELTS candidates commonly misspell this word (silent letters, double letters, UK vs US trap).'}",
  "syllableBreakdown": "Syllable-by-syllable breakdown with hyphenation and British pronunciation tip (e.g., ac-com-mo-da-tion — double C, double M).",
  "mnemonic": "A clever, unforgettable memory trick or mnemonic to never misspell this word again.",
  "contextSentence": "A realistic IELTS Listening exam sentence (Section 1-4 style) naturally using the word."
}`;

  const requestBody = {
    contents: [
      {
        role: 'user',
        parts: [{ text: prompt }],
      },
    ],
    generationConfig: {
      temperature: 0.4,
      maxOutputTokens: 450,
      responseMimeType: 'application/json',
    },
  };

  // AQ.* keys are typically Vertex AI Express Mode keys; AIza* keys are Google AI Studio keys.
  // We prioritize the matching endpoint first and fall back to the other seamlessly.
  const isVertexExpressKey = apiKey.startsWith('AQ.');
  const modelsToTry = ['gemini-2.5-flash', 'gemini-2.0-flash'];

  const endpoints = [];
  for (const model of modelsToTry) {
    const vertexUrl = `https://aiplatform.googleapis.com/v1/publishers/google/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    const studioUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    if (isVertexExpressKey) {
      endpoints.push(vertexUrl, studioUrl);
    } else {
      endpoints.push(studioUrl, vertexUrl);
    }
  }

  let lastError = null;

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!res.ok) {
        lastError = new Error(`API HTTP ${res.status}`);
        // If rate limited (429), break immediately to fallback gracefully
        if (res.status === 429) break;
        continue;
      }

      const data = await res.json();
      const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!rawText) continue;

      const cleanedJson = rawText.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
      const parsed = JSON.parse(cleanedJson);

      if (parsed.mistakeAnalysis && parsed.syllableBreakdown && parsed.mnemonic && parsed.contextSentence) {
        const result = {
          mistakeAnalysis: parsed.mistakeAnalysis,
          syllableBreakdown: parsed.syllableBreakdown,
          mnemonic: parsed.mnemonic,
          contextSentence: parsed.contextSentence,
          source: 'gemini-ai',
        };
        writeCoachCache(cacheKey, result);
        return result;
      }
    } catch (err) {
      lastError = err;
    }
  }

  // Graceful fallback so offline / rate-limited students still get full structured coaching
  const fallback = buildSmartLocalCoach(item, cleanAttempt);
  return {
    ...fallback,
    fallbackReason: lastError ? lastError.message : 'Offline / API unavailable',
  };
}
