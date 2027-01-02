import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import {
  SPEECH_LANGUAGES,
  isWebSpeechSupported,
  startWebSpeechRecognition,
  type SpeechLanguageCode,
  type SpeechSessionHandle,
} from '../lib/speechRecognition';

interface VoiceInputButtonProps {
  language: SpeechLanguageCode;
  onLanguageChange?: (lang: SpeechLanguageCode) => void;
  showLanguageSelect?: boolean;
  onInterim?: (text: string) => void;
  onResult: (text: string) => void;
  onError?: (message: string) => void;
  onListeningChange?: (listening: boolean) => void;
  ariaLabel?: string;
  size?: 'sm' | 'md';
}

export function VoiceInputButton({
  language,
  onLanguageChange,
  showLanguageSelect = false,
  onInterim,
  onResult,
  onError,
  onListeningChange,
  ariaLabel = 'Speak input',
  size = 'sm',
}: VoiceInputButtonProps) {
  const [supported] = useState(() => isWebSpeechSupported());
  const [isListening, setIsListening] = useState(false);
  const sessionRef = useRef<SpeechSessionHandle | null>(null);

  useEffect(() => {
    return () => {
      sessionRef.current?.abort();
      sessionRef.current = null;
    };
  }, []);

  if (!supported) {
    return null;
  }

  const toggleListening = () => {
    if (isListening) {
      sessionRef.current?.stop();
      sessionRef.current = null;
      setIsListening(false);
      onListeningChange?.(false);
      return;
    }

    onError?.('');
    onInterim?.('');
    const handle = startWebSpeechRecognition({
      lang: language,
      onInterim: (text) => onInterim?.(text),
      onFinal: (text) => {
        onInterim?.('');
        if (text) onResult(text);
      },
      onError: (msg) => {
        onInterim?.('');
        onError?.(msg);
      },
      onEnd: () => {
        sessionRef.current = null;
        setIsListening(false);
        onListeningChange?.(false);
      },
    });

    if (handle) {
      sessionRef.current = handle;
      setIsListening(true);
      onListeningChange?.(true);
    }
  };

  const buttonClasses =
    size === 'md'
      ? 'min-h-[34px] px-2.5 text-xs'
      : 'min-h-[30px] px-2 text-xs';

  return (
    <span className="inline-flex items-center gap-1.5">
      {showLanguageSelect && onLanguageChange && (
        <select
          aria-label="Voice input language"
          value={language}
          onChange={(e) => onLanguageChange(e.target.value as SpeechLanguageCode)}
          disabled={isListening}
          className="h-[30px] rounded-md border border-slate-300 bg-white px-1.5 text-[11px] font-semibold text-[#102A43] transition-colors focus:border-[#168B66] focus:outline-none disabled:opacity-60"
        >
          {SPEECH_LANGUAGES.map((opt) => (
            <option key={opt.code} value={opt.code}>
              {opt.shortLabel}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        onClick={toggleListening}
        aria-pressed={isListening}
        aria-label={isListening ? 'Stop voice input' : ariaLabel}
        title={isListening ? 'Listening… tap to stop' : `${ariaLabel} (${SPEECH_LANGUAGES.find((l) => l.code === language)?.label ?? language})`}
        className={`inline-flex shrink-0 items-center gap-1 rounded-lg border font-semibold transition-colors ${buttonClasses} ${
          isListening
            ? 'animate-pulse border-red-400 bg-red-50 text-red-700 hover:bg-red-100'
            : 'border-slate-300 bg-white text-[#0F6E50] hover:border-[#168B66] hover:bg-[#F0FAF6]'
        }`}
      >
        {isListening ? (
          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
        )}
        <span>{isListening ? 'Stop' : 'Speak'}</span>
      </button>
    </span>
  );
}
