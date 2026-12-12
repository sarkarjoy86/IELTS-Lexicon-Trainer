// Web Speech API Pronunciation Engine supporting authentic IELTS Listening Accents
// Accents: British (en-GB), Australian (en-AU), North American (en-US)

export const IELTS_ACCENTS = [
  { id: 'en-GB', label: 'British (UK)', short: 'UK', flag: '🇬🇧', desc: 'Primary IELTS Accent (~60%)' },
  { id: 'en-AU', label: 'Australian (AU)', short: 'AU', flag: '🇦🇺', desc: 'Common Section 1 & 3 Accent' },
  { id: 'en-US', label: 'American (US)', short: 'US', flag: '🇺🇸', desc: 'North American IELTS Accent' },
];

export const PLAYBACK_SPEEDS = [
  { value: 0.75, label: '0.75x', desc: 'Slow Study' },
  { value: 1.0, label: '1.0x', desc: 'Exam Speed' },
  { value: 1.25, label: '1.25x', desc: 'Fast Drill' },
];

let cachedVoices = [];

function loadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  const list = window.speechSynthesis.getVoices();
  if (list && list.length > 0) {
    cachedVoices = list;
  }
  return cachedVoices;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = loadVoices;
  }
}

function pickBestVoice(accentCode) {
  const voices = loadVoices();
  if (!voices.length) return null;

  const targetLang = accentCode.toLowerCase();
  const langPrefix = targetLang.split('-')[0];

  // 1. Exact locale match preferring Natural / Google / Microsoft / Apple premium voices
  const exactMatches = voices.filter((v) => v.lang.toLowerCase().replace('_', '-') === targetLang);
  if (exactMatches.length > 0) {
    const premium = exactMatches.find((v) =>
      /(natural|google|siri|daniel|serena|karen|catherine|samantha|libby|ryan|sonia|natasha)/i.test(v.name)
    );
    return premium || exactMatches[0];
  }

  // 2. Fallback to any English voice if device lacks Australian/UK pack
  const englishMatches = voices.filter((v) => v.lang.toLowerCase().startsWith(langPrefix));
  if (englishMatches.length > 0) {
    const ukFallback = englishMatches.find((v) => v.lang.toLowerCase().includes('gb'));
    return ukFallback || englishMatches[0];
  }

  return voices[0];
}

export function isSpeechSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking() {
  if (isSpeechSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function speakWord(text, { accent = 'en-GB', rate = 1.0, onStart, onEnd, onError } = {}) {
  if (!isSpeechSupported() || !text) {
    onError?.(new Error('Speech synthesis is not supported in this browser.'));
    return;
  }

  try {
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    const selectedVoice = pickBestVoice(accent);
    if (selectedVoice) {
      utterance.voice = selectedVoice;
      utterance.lang = selectedVoice.lang;
    } else {
      utterance.lang = accent;
    }

    utterance.rate = rate;
    utterance.pitch = 1.0;

    utterance.onstart = () => onStart?.();
    utterance.onend = () => onEnd?.();
    utterance.onerror = (e) => {
      if (e.error !== 'interrupted' && e.error !== 'canceled') {
        onError?.(e);
      } else {
        onEnd?.();
      }
    };

    window.speechSynthesis.speak(utterance);
  } catch (err) {
    onError?.(err);
  }
}
