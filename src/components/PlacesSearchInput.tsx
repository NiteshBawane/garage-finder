import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { useMapsLibrary } from '@vis.gl/react-google-maps';
import { Loader2, MapPin, X } from 'lucide-react';

export interface SelectedPlaceLocation {
  label: string;
  address: string;
  lat: number;
  lng: number;
  placeId: string | null;
}

interface PlacesSearchInputProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
  onSelectPlace: (place: SelectedPlaceLocation) => void;
  biasCenter?: { lat: number; lng: number };
  placeholder?: string;
  ariaInvalid?: boolean;
  ariaDescribedBy?: string;
  className?: string;
}

const CHANDRAPUR_CENTER = { lat: 19.9615, lng: 79.2961 };

function isQuotaError(err: unknown): boolean {
  const text = String(err ?? '');
  return (
    text.includes('RESOURCE_EXHAUSTED') ||
    text.includes('OVER_QUERY_LIMIT') ||
    text.includes('QuotaExceededError') ||
    text.includes('429')
  );
}

/**
 * Modern Places API (New) autocomplete input using AutocompleteSuggestion + AutocompleteSessionToken.
 */
export function PlacesSearchInput({
  id,
  value,
  onChange,
  onSelectPlace,
  biasCenter,
  placeholder = 'Chandrapur, Tukum, Civil Lines, MIDC…',
  ariaInvalid,
  ariaDescribedBy,
  className = '',
}: PlacesSearchInputProps) {
  const placesLib = useMapsLibrary('places');

  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastFetchedKeyRef = useRef<string | null>(null);
  const lastSelectedTextRef = useRef<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const [retryCount, setRetryCount] = useState(0);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);

  const trimmed = value.trim();
  const isCurrentLocationPlaceholder = trimmed.toLowerCase().includes('current location');
  const biasLat = biasCenter?.lat ?? CHANDRAPUR_CENTER.lat;
  const biasLng = biasCenter?.lng ?? CHANDRAPUR_CENTER.lng;
  const requestKey = `${trimmed.toLowerCase()}|${biasLat.toFixed(2)},${biasLng.toFixed(2)}|${retryCount}`;

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setHighlightedIndex(-1);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  useEffect(() => {
    if (!placesLib || !hasUserInteracted) return;

    // Reset cache whenever input is cleared, too short, or set to "Current Location"
    if (trimmed.length < 2 || isCurrentLocationPlaceholder) {
      lastFetchedKeyRef.current = null;
      lastSelectedTextRef.current = null;
      setSuggestions([]);
      setIsOpen(false);
      setFetchError(null);
      setIsLoading(false);
      setHighlightedIndex(-1);
      return;
    }

    // Do not immediately re-open dropdown for the exact text the user just clicked
    if (lastSelectedTextRef.current === trimmed) {
      return;
    }

    if (lastFetchedKeyRef.current === requestKey) {
      return;
    }

    let cancelled = false;
    let settled = false;

    const timerId = window.setTimeout(() => {
      if (cancelled) return;
      lastFetchedKeyRef.current = requestKey;

      const { AutocompleteSessionToken, AutocompleteSuggestion } = placesLib;
      if (!sessionTokenRef.current) {
        sessionTokenRef.current = new AutocompleteSessionToken();
      }

      setIsLoading(true);
      setFetchError(null);

      AutocompleteSuggestion.fetchAutocompleteSuggestions({
        input: trimmed,
        sessionToken: sessionTokenRef.current,
        includedRegionCodes: ['in'],
        locationBias: {
          center: { lat: biasLat, lng: biasLng },
          radius: 50000,
        },
      })
        .then((res) => {
          if (cancelled) return;
          settled = true;
          const next = res.suggestions ?? [];
          setSuggestions(next);
          setHighlightedIndex(-1);
          setIsOpen(next.length > 0);
          setIsLoading(false);
        })
        .catch((err: unknown) => {
          if (cancelled) return;
          settled = true;
          setSuggestions([]);
          setIsOpen(false);
          setIsLoading(false);
          if (isQuotaError(err)) {
            window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
          }
          console.error('Autocomplete request halted:', err);
          setFetchError('Suggestions temporarily unavailable.');
        });
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
      if (!settled && lastFetchedKeyRef.current === requestKey) {
        lastFetchedKeyRef.current = null;
      }
    };
  }, [placesLib, hasUserInteracted, trimmed, isCurrentLocationPlaceholder, biasLat, biasLng, requestKey]);

  const handleSelect = useCallback(
    async (suggestion: google.maps.places.AutocompleteSuggestion) => {
      const pred = suggestion.placePrediction;
      if (!pred) return;

      const labelText = pred.text.text;
      lastSelectedTextRef.current = labelText;
      lastFetchedKeyRef.current = null;
      onChange(labelText);
      setSuggestions([]);
      setIsOpen(false);
      setHighlightedIndex(-1);
      setIsLoading(false);
      setFetchError(null);

      try {
        const place = pred.toPlace();
        await place.fetchFields({
          fields: ['displayName', 'formattedAddress', 'location', 'id'],
        });
        sessionTokenRef.current = null;

        if (place.location) {
          onSelectPlace({
            label: place.displayName ?? labelText,
            address: place.formattedAddress ?? labelText,
            lat: place.location.lat(),
            lng: place.location.lng(),
            placeId: place.id ?? null,
          });
        }
      } catch (err: unknown) {
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Place detail fetch halted:', err);
        setFetchError('Could not load details for that place. Try pressing Find Nearby Garage.');
      }
    },
    [onChange, onSelectPlace]
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!isOpen || suggestions.length === 0) {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev + 1) % suggestions.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlightedIndex((prev) => (prev <= 0 ? suggestions.length - 1 : prev - 1));
    } else if (event.key === 'Enter' && highlightedIndex >= 0) {
      event.preventDefault();
      const target = suggestions[highlightedIndex];
      if (target) {
        void handleSelect(target);
      }
    } else if (event.key === 'Escape') {
      setIsOpen(false);
      setHighlightedIndex(-1);
    }
  };

  const handleClear = () => {
    lastFetchedKeyRef.current = null;
    lastSelectedTextRef.current = null;
    sessionTokenRef.current = null;
    setSuggestions([]);
    setIsOpen(false);
    setFetchError(null);
    setHighlightedIndex(-1);
    onChange('');
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className="relative">
      <MapPin
        className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-400"
        aria-hidden="true"
      />
      <input
        ref={inputRef}
        id={id}
        type="text"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={isOpen && suggestions.length > 0}
        aria-controls={`${id}-listbox`}
        value={value}
        onChange={(e) => {
          setHasUserInteracted(true);
          lastSelectedTextRef.current = null;
          onChange(e.target.value);
        }}
        onFocus={() => {
          setHasUserInteracted(true);
          if (suggestions.length > 0 && !isCurrentLocationPlaceholder) {
            setIsOpen(true);
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        autoComplete="off"
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        className={`min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-16 pl-10 text-base text-[#102A43] placeholder:text-slate-400 transition-colors focus:border-[#168B66] focus:ring-2 focus:ring-[#168B66]/20 focus:outline-none ${className}`}
      />

      <div className="absolute top-1/2 right-2.5 flex -translate-y-1/2 items-center gap-1">
        {isLoading && (
          <Loader2
            className="h-4 w-4 animate-spin text-slate-400"
            aria-hidden="true"
          />
        )}
        {value.length > 0 && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear location"
            className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-400 transition-colors hover:bg-slate-100 hover:text-[#102A43]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      {isOpen && suggestions.length > 0 && (
        <ul
          id={`${id}-listbox`}
          role="listbox"
          aria-label="Place suggestions"
          className="absolute right-0 left-0 z-30 mt-1.5 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg"
        >
          {suggestions.map((suggestion, index) => {
            const pred = suggestion.placePrediction;
            if (!pred) return null;
            const isHighlighted = index === highlightedIndex;
            return (
              <li key={pred.placeId || pred.text.text}>
                <button
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  onMouseEnter={() => setHighlightedIndex(index)}
                  onClick={() => {
                    void handleSelect(suggestion);
                  }}
                  className={`flex w-full items-start gap-2.5 px-3.5 py-2.5 text-left text-sm text-[#102A43] transition-colors ${
                    isHighlighted ? 'bg-[#F0FAF6]' : 'hover:bg-[#F2F6FA]'
                  }`}
                >
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
                  <span className="leading-snug">{pred.text.text}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {fetchError && (
        <p className="mt-1.5 flex items-center gap-2 text-xs text-amber-800">
          <span>{fetchError}</span>
          <button
            type="button"
            onClick={() => {
              lastFetchedKeyRef.current = null;
              setFetchError(null);
              setRetryCount((c) => c + 1);
            }}
            className="font-semibold underline hover:text-amber-950"
          >
            Retry
          </button>
        </p>
      )}
    </div>
  );
}
