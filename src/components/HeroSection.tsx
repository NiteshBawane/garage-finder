import { useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  LocateFixed,
  Loader2,
  MapPin,
  Search,
} from 'lucide-react';
import { VEHICLE_CATEGORIES } from '../data/demoGarages';
import {
  getSavedSpeechLanguage,
  saveSpeechLanguage,
  type SpeechLanguageCode,
} from '../lib/speechRecognition';
import type { LocationState, VehicleCategoryId } from '../types/garage';
import { ImageWithFallback } from './ImageWithFallback';
import { PlacesSearchInput, type SelectedPlaceLocation } from './PlacesSearchInput';
import { VoiceInputButton } from './VoiceInputButton';

interface HeroSectionProps {
  mapsConfigured: boolean;
  locationInput: string;
  onLocationInputChange: (value: string) => void;
  onVoiceSearch?: (spokenLocation: string) => void;
  onPlaceSelect: (place: SelectedPlaceLocation) => void;
  selectedCategory: VehicleCategoryId;
  onCategoryChange: (category: VehicleCategoryId) => void;
  locationState: LocationState;
  onUseCurrentLocation: () => void;
  onSearchSubmit: (event: FormEvent) => void;
  validationError: string;
  isSearching: boolean;
  biasCenter?: { lat: number; lng: number };
}

const HERO_IMAGE_SRC = '/src/assets/images/hero_garage_workshop_1798555528951.jpg';

export function HeroSection({
  mapsConfigured,
  locationInput,
  onLocationInputChange,
  onVoiceSearch,
  onPlaceSelect,
  selectedCategory,
  onCategoryChange,
  locationState,
  onUseCurrentLocation,
  onSearchSubmit,
  validationError,
  isSearching,
  biasCenter,
}: HeroSectionProps) {
  const [speechLang, setSpeechLang] = useState<SpeechLanguageCode>(() =>
    getSavedSpeechLanguage()
  );
  const [voiceInterim, setVoiceInterim] = useState('');
  const [voiceError, setVoiceError] = useState('');
  const [isVoiceListening, setIsVoiceListening] = useState(false);

  const handleLanguageChange = (nextLang: SpeechLanguageCode) => {
    setSpeechLang(nextLang);
    saveSpeechLanguage(nextLang);
  };

  const isLocating = locationState.status === 'loading';
  const hasLocationError =
    locationState.status === 'denied' ||
    locationState.status === 'unavailable' ||
    locationState.status === 'timeout' ||
    locationState.status === 'error';

  return (
    <section
      id="home"
      className="relative overflow-x-clip bg-[#F8FAFC] pt-10 pb-14 sm:pt-14 sm:pb-18 lg:pt-16 lg:pb-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Left column: Headline + Search Card */}
          <div className="flex min-w-0 flex-col justify-center lg:col-span-7">
            <p className="mb-3 text-sm font-medium text-[#0F6E50]">
              Chandrapur, Maharashtra · Multi-vehicle garage directory &amp; directions
            </p>

            <h1 className="font-display max-w-2xl text-[clamp(2.2rem,4.2vw,3.6rem)] font-bold leading-[1.08] tracking-tight text-[#102A43]">
              Your Vehicle Needs Help? Find a Garage Nearby.
            </h1>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
              Discover trusted garages and roadside assistance near your location. Search across two-wheelers, cars, SUVs, trucks, buses, and commercial vehicles with live directions.
            </p>

            {/* Prominent Search Card */}
            <form
              onSubmit={onSearchSubmit}
              noValidate
              aria-label="Find nearby garage"
              className="mt-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_14px_40px_-18px_rgba(16,42,67,0.18)] sm:p-6"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-sm font-semibold text-[#102A43]">
                  Search nearby workshops
                </span>

                <button
                  type="button"
                  onClick={onUseCurrentLocation}
                  disabled={isLocating}
                  className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-[#F0FAF6] px-4 py-2 text-sm font-semibold text-[#0F6E50] transition-colors hover:bg-[#E1F4ED] disabled:cursor-not-allowed disabled:opacity-70"
                >
                  {isLocating ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{isLocating ? 'Locating…' : 'Use My Current Location'}</span>
                </button>
              </div>

              {/* Inputs grid */}
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label
                      htmlFor="location-input"
                      className="block text-sm font-medium text-slate-700"
                    >
                      Location or locality
                    </label>
                    <VoiceInputButton
                      language={speechLang}
                      onLanguageChange={handleLanguageChange}
                      showLanguageSelect
                      ariaLabel="Speak location or locality"
                      onInterim={setVoiceInterim}
                      onError={setVoiceError}
                      onListeningChange={setIsVoiceListening}
                      onResult={(spokenText) => {
                        setVoiceError('');
                        setVoiceInterim('');
                        onLocationInputChange(spokenText);
                        onVoiceSearch?.(spokenText);
                      }}
                    />
                  </div>
                  {mapsConfigured ? (
                    <PlacesSearchInput
                      id="location-input"
                      value={locationInput}
                      onChange={onLocationInputChange}
                      onSelectPlace={onPlaceSelect}
                      biasCenter={biasCenter}
                      placeholder="Chandrapur, Tukum, Civil Lines, MIDC…"
                      ariaInvalid={Boolean(validationError)}
                      ariaDescribedBy={validationError ? 'search-validation-error' : undefined}
                    />
                  ) : (
                    <div className="relative">
                      <MapPin
                        className="pointer-events-none absolute top-1/2 left-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-400"
                        aria-hidden="true"
                      />
                      <input
                        id="location-input"
                        type="text"
                        value={locationInput}
                        onChange={(e) => onLocationInputChange(e.target.value)}
                        placeholder="Chandrapur, Civil Lines, MIDC…"
                        autoComplete="address-level2"
                        aria-invalid={Boolean(validationError)}
                        aria-describedby={validationError ? 'search-validation-error' : undefined}
                        className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pr-4 pl-10 text-base text-[#102A43] placeholder:text-slate-400 transition-colors focus:border-[#168B66] focus:ring-2 focus:ring-[#168B66]/20 focus:outline-none"
                      />
                    </div>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="vehicle-category-select"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Vehicle category
                  </label>
                  <div className="relative">
                    <select
                      id="vehicle-category-select"
                      value={selectedCategory}
                      onChange={(e) => onCategoryChange(e.target.value as VehicleCategoryId)}
                      className="min-h-[48px] w-full appearance-none rounded-xl border border-slate-300 bg-white pr-10 pl-4 text-base text-[#102A43] transition-colors focus:border-[#168B66] focus:ring-2 focus:ring-[#168B66]/20 focus:outline-none"
                    >
                      <option value="all">All Vehicles</option>
                      {VEHICLE_CATEGORIES.map((category) => (
                        <option key={category.id} value={category.id}>
                          {category.label} ({category.examples})
                        </option>
                      ))}
                    </select>
                    <ChevronDown
                      className="pointer-events-none absolute top-1/2 right-3.5 h-4.5 w-4.5 -translate-y-1/2 text-slate-500"
                      aria-hidden="true"
                    />
                  </div>
                </div>
              </div>

              {/* Voice recognition live status / error feedback */}
              {(isVoiceListening || voiceInterim) && (
                <div
                  role="status"
                  className="mt-3 flex items-center gap-2 rounded-lg bg-[#F0FAF6] px-3.5 py-2 text-sm text-[#0F6E50]"
                >
                  <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
                  <span className="truncate">
                    {voiceInterim ? `Heard: "${voiceInterim}"` : 'Listening… say an area like Tukum, Civil Lines, or Nagpur'}
                  </span>
                </div>
              )}

              {voiceError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span>{voiceError}</span>
                </div>
              )}

              {/* Validation error feedback */}
              {validationError && (
                <div
                  id="search-validation-error"
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                  <span>{validationError}</span>
                </div>
              )}

              {/* Geolocation feedback */}
              {locationState.status === 'success' && (
                <div
                  role="status"
                  className="mt-3 flex items-start gap-2 rounded-lg bg-[#F0FAF6] px-3.5 py-2.5 text-sm text-[#0F6E50]"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
                  <span className="leading-snug">{locationState.message}</span>
                </div>
              )}

              {hasLocationError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                  <span className="leading-snug">{locationState.message}</span>
                </div>
              )}

              <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="submit"
                  disabled={isSearching}
                  className="inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-[#168B66] px-7 py-3 text-base font-semibold text-white transition-colors duration-150 hover:bg-[#0F6E50] disabled:cursor-not-allowed disabled:opacity-75 sm:w-auto"
                >
                  {isSearching ? (
                    <Loader2 className="h-4.5 w-4.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Search className="h-4.5 w-4.5" aria-hidden="true" />
                  )}
                  <span>{isSearching ? 'Searching Garages…' : 'Find Nearby Garage'}</span>
                </button>

                <p className="text-xs text-slate-500">
                  Live Google Maps search &amp; registered Chandrapur workshops
                </p>
              </div>
            </form>
          </div>

          {/* Right column: Architectural workshop visual anchor */}
          <div className="relative flex min-w-0 lg:col-span-5">
            <div className="relative w-full overflow-hidden rounded-2xl bg-[#102A43] shadow-[0_24px_48px_-24px_rgba(16,42,67,0.38)]">
              <ImageWithFallback
                src={HERO_IMAGE_SRC}
                alt="Modern multi-vehicle garage workshop bay with an SUV on a hydraulic lift and organized diagnostic tools"
                fallbackTitle="Garage Finder Workshop Network"
                loading="eager"
                className="aspect-[4/3] h-full w-full object-cover lg:aspect-auto"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#102A43]/85 via-[#102A43]/25 to-transparent"
              />
              <div className="absolute right-0 bottom-0 left-0 p-6 text-white">
                <p className="font-mono text-xs tracking-wide text-emerald-200 tabular-nums">
                  Launch City · 19.9615° N, 79.2961° E
                </p>
                <p className="mt-1 font-display text-lg font-semibold leading-snug">
                  Built for Chandrapur commuters, highway drivers, and fleet operators.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
