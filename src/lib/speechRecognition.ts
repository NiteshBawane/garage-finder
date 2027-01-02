/**
 * Unified speech recognition helper:
 * - Primary engine: Browser Web Speech API (instant, zero model download, supports EN/HI/MR).
 * - Optional TinyASR adapter: Implements the `models.json` per-code version resolver
 *   from INTEGRATION.md so offline TinyASR WASM models can be plugged in later.
 */

export type SpeechLanguageCode = 'en-IN' | 'hi-IN' | 'mr-IN';

export interface SpeechLanguageOption {
  code: SpeechLanguageCode;
  shortLabel: string;
  label: string;
  tinyAsrCode: string;
}

export const SPEECH_LANGUAGES: SpeechLanguageOption[] = [
  { code: 'en-IN', shortLabel: 'EN', label: 'English (India)', tinyAsrCode: 'en' },
  { code: 'hi-IN', shortLabel: 'हि', label: 'Hindi (हिन्दी)', tinyAsrCode: 'hi' },
  { code: 'mr-IN', shortLabel: 'म', label: 'Marathi (मराठी)', tinyAsrCode: 'mr' },
];

export const TINYASR_MODELS_URL =
  'https://huggingface.co/TelegramMessenger/TinyASR/resolve/main/models.json';

const STORAGE_KEY = 'gf_speech_lang';

export interface TinyAsrModelEntry {
  languages: string[];
  model: string;
  version: number;
}

function normalizeLangCode(code: string): string {
  return code.trim().toLowerCase().replace(/_/g, '-');
}

/**
 * Exact per-code version resolution rule from TinyASR INTEGRATION.md:
 * For each language code, pick the entry with the highest `version <= libVersion`.
 * On equal version, the first entry in file order wins.
 */
export function resolveTinyAsrModels(
  entries: TinyAsrModelEntry[],
  libVersion: number
): Record<string, TinyAsrModelEntry> {
  const best: Record<string, TinyAsrModelEntry> = {};
  for (const entry of entries) {
    if (entry.version > libVersion) continue;
    for (const rawCode of entry.languages) {
      const code = normalizeLangCode(rawCode);
      if (!(code in best) || entry.version > best[code].version) {
        best[code] = entry;
      }
    }
  }
  return best;
}

export function getSavedSpeechLanguage(): SpeechLanguageCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'en-IN' || saved === 'hi-IN' || saved === 'mr-IN') {
      return saved;
    }
  } catch {
    // Ignore storage access errors in private browsing
  }
  return 'en-IN';
}

export function saveSpeechLanguage(code: SpeechLanguageCode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, code);
  } catch {
    // Ignore storage access errors
  }
}

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  readonly isFinal: boolean;
  readonly length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  readonly resultIndex: number;
  readonly results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  readonly error: string;
}

interface SpeechRecognitionInstanceLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionInstanceLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isWebSpeechSupported(): boolean {
  return getSpeechRecognitionCtor() !== null;
}

export interface SpeechSessionHandle {
  stop: () => void;
  abort: () => void;
}

function mapSpeechError(errorCode: string): string {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'Microphone permission was denied. Allow mic access in your browser to use voice input.';
    case 'no-speech':
      return 'No speech detected. Tap the mic and speak clearly.';
    case 'audio-capture':
      return 'No microphone was found on this device.';
    case 'network':
      return 'Voice recognition needs an internet connection in this browser.';
    case 'aborted':
      return '';
    default:
      return 'Voice input could not complete. Please try again.';
  }
}

export function cleanSpokenQuery(text: string): string {
  return text.trim().replace(/[.!?।]+$/u, '').trim();
}

export function startWebSpeechRecognition(options: {
  lang: SpeechLanguageCode;
  continuous?: boolean;
  onInterim?: (transcript: string) => void;
  onFinal: (transcript: string) => void;
  onError?: (message: string) => void;
  onEnd?: () => void;
}): SpeechSessionHandle | null {
  const Ctor = getSpeechRecognitionCtor();
  if (!Ctor) {
    options.onError?.(
      'Voice input is not supported in this browser. Try Chrome, Edge, or Android Chrome.'
    );
    return null;
  }

  const recognition = new Ctor();
  recognition.lang = options.lang;
  recognition.continuous = Boolean(options.continuous);
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onresult = (event) => {
    let interimText = '';
    let finalText = '';

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const result = event.results[i];
      const text = result[0]?.transcript ?? '';
      if (result.isFinal) {
        finalText += text;
      } else {
        interimText += text;
      }
    }

    if (interimText.trim()) {
      options.onInterim?.(interimText.trim());
    }
    if (finalText.trim()) {
      options.onFinal(cleanSpokenQuery(finalText));
    }
  };

  recognition.onerror = (event) => {
    const message = mapSpeechError(event.error);
    if (message) {
      options.onError?.(message);
    }
  };

  recognition.onend = () => {
    options.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    options.onError?.('Microphone is already active or unavailable. Please try again.');
    return null;
  }

  return {
    stop: () => {
      try {
        recognition.stop();
      } catch {
        // Ignore stop errors when already inactive
      }
    },
    abort: () => {
      try {
        recognition.abort();
      } catch {
        // Ignore abort errors when already inactive
      }
    },
  };
}
