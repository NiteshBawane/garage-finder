import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import {
  AlertCircle,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Phone,
  Star,
  X,
} from 'lucide-react';
import { VEHICLE_CATEGORIES } from '../data/demoGarages';
import {
  EMERGENCY_ISSUES,
  type EmergencyIssueId,
} from '../data/emergencyIssues';
import {
  getSavedSpeechLanguage,
  saveSpeechLanguage,
  type SpeechLanguageCode,
} from '../lib/speechRecognition';
import { submitRoadsideRequestInDb } from '../services/api';
import type { ActiveModal, UnifiedGarageItem } from '../types/garage';
import { GarageMiniMap } from './GoogleMapsView';
import { VoiceInputButton } from './VoiceInputButton';

interface ModalsProps {
  modal: ActiveModal;
  mapsConfigured: boolean;
  onClose: () => void;
  userLocation: { lat: number; lng: number } | null;
  onGetDirections: (garage: UnifiedGarageItem) => void;
  onSaveGarage: (garage: UnifiedGarageItem) => void;
  onEmergencySearch: (issueId: EmergencyIssueId) => void;
  onSwitchToRoadside: (issueLabel?: string) => void;
  savedKeys: string[];
}

const CATEGORY_LABELS: Record<string, string> = {};
for (const c of VEHICLE_CATEGORIES) {
  CATEGORY_LABELS[c.id] = c.label;
}

function ModalShell({
  title,
  subtitle,
  onClose,
  children,
  maxWidth = 'max-w-xl',
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0A1B2C]/65 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-dialog-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`animate-gf-modal-in flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl bg-white shadow-2xl ${maxWidth}`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <h2
              id="modal-dialog-title"
              className="font-display text-xl font-bold tracking-tight text-[#102A43]"
            >
              {title}
            </h2>
            {subtitle && <p className="mt-0.5 text-sm text-slate-600">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-[#102A43]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

function EmergencyAssistanceModal({
  onClose,
  onSearchByIssue,
  onLogRoadsideRequest,
}: {
  onClose: () => void;
  onSearchByIssue: (issueId: EmergencyIssueId) => void;
  onLogRoadsideRequest: (issueLabel: string) => void;
}) {
  const [selectedId, setSelectedId] = useState<EmergencyIssueId>('car-not-starting');
  const selectedIssue =
    EMERGENCY_ISSUES.find((item) => item.id === selectedId) ?? EMERGENCY_ISSUES[0];

  return (
    <ModalShell
      title="Emergency Assistance"
      subtitle="Select your vehicle issue to find matching nearby garages immediately."
      onClose={onClose}
    >
      <div className="space-y-4">
        <div
          role="radiogroup"
          aria-label="Select emergency vehicle issue"
          className="grid gap-2.5 sm:grid-cols-2"
        >
          {EMERGENCY_ISSUES.map((issue) => {
            const isSelected = issue.id === selectedId;
            return (
              <button
                key={issue.id}
                type="button"
                role="radio"
                aria-checked={isSelected}
                onClick={() => setSelectedId(issue.id)}
                className={`flex min-h-[68px] flex-col items-start justify-center rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                  isSelected
                    ? 'border-red-500 bg-red-50 text-red-950 ring-1 ring-red-500/30'
                    : 'border-slate-200 bg-white text-[#102A43] hover:border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span className="flex w-full items-center justify-between gap-2 text-sm font-semibold">
                  <span>{issue.label}</span>
                  <span
                    aria-hidden="true"
                    className={`h-4 w-4 shrink-0 rounded-full border-2 ${
                      isSelected ? 'border-red-600 bg-red-600' : 'border-slate-300 bg-white'
                    }`}
                  />
                </span>
                <span className="mt-0.5 text-xs leading-snug text-slate-600">
                  {issue.description}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-2.5 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <button
            type="button"
            onClick={() => onLogRoadsideRequest(selectedIssue.label)}
            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102A43] transition-colors hover:bg-slate-50"
          >
            Save Breakdown Request
          </button>

          <button
            type="button"
            onClick={() => {
              onSearchByIssue(selectedId);
              onClose();
            }}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-red-600 px-5 text-sm font-semibold text-white transition-colors hover:bg-red-700"
          >
            <span>Find Matching Garages</span>
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

function RoadsideModal({
  onClose,
  userLocation,
  initialIssueLabel,
}: {
  onClose: () => void;
  userLocation: { lat: number; lng: number } | null;
  initialIssueLabel?: string;
}) {
  const [issueType, setIssueType] = useState(initialIssueLabel || 'Flat tyre / puncture');
  const [vehicleType, setVehicleType] = useState('Car');
  const [locationText, setLocationText] = useState(
    userLocation
      ? `Near ${userLocation.lat.toFixed(4)}° N, ${userLocation.lng.toFixed(4)}° E`
      : 'Chandrapur'
  );
  const [contactPhone, setContactPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [savedId, setSavedId] = useState<number | null>(null);
  const [speechLang, setSpeechLang] = useState<SpeechLanguageCode>(() =>
    getSavedSpeechLanguage()
  );
  const [voiceError, setVoiceError] = useState('');

  const handleSpeechLangChange = (nextLang: SpeechLanguageCode) => {
    setSpeechLang(nextLang);
    saveSpeechLanguage(nextLang);
  };

  const issues = [
    'Flat tyre / puncture',
    'Battery jump-start',
    'Engine stall / overheating',
    'Vehicle towing',
  ];

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (locationText.trim().length < 3) {
      setError('Please describe your breakdown location.');
      return;
    }
    setError('');
    setSubmitting(true);
    try {
      const result = await submitRoadsideRequestInDb({
        vehicleType,
        issueType,
        locationText: locationText.trim(),
        contactPhone: contactPhone.trim(),
        latitude: userLocation?.lat ?? null,
        longitude: userLocation?.lng ?? null,
        notes: notes.trim(),
      });
      setSavedId(result.request.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save roadside request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      title="Roadside Assistance Request"
      subtitle="Saved securely to your Garage Finder account history"
      onClose={onClose}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs leading-relaxed text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <p>
            <strong>Safety notice:</strong> Automated live dispatch is not connected yet. Requests are saved for record-keeping and account history. For urgent highway emergencies, please also call a registered garage directly from the map or contact local roadside emergency services.
          </p>
        </div>

        {savedId != null ? (
          <div className="space-y-4 rounded-xl bg-[#F0FAF6] p-5 text-sm text-[#0F6E50]">
            <div className="flex items-center gap-2 font-display text-base font-semibold text-[#102A43]">
              <CheckCircle2 className="h-5 w-5 text-[#168B66]" aria-hidden="true" />
              <span>Request saved (Ref #{savedId})</span>
            </div>
            <p className="leading-relaxed text-slate-700">
              Your <strong>{issueType}</strong> request for a <strong>{vehicleType}</strong> near <strong>{locationText}</strong> has been saved for reference. If you are signed in, you can review it anytime under My Account.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg bg-[#102A43] px-5 text-sm font-semibold text-white hover:bg-[#193B5C]"
            >
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <p className="mb-2 text-sm font-medium text-slate-700">Issue type</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {issues.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setIssueType(item)}
                    className={`min-h-[40px] rounded-xl border px-3 text-left text-sm font-medium transition-colors ${
                      issueType === item
                        ? 'border-[#168B66] bg-[#F0FAF6] text-[#0F6E50]'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="rsa-vehicle" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Vehicle type
                </label>
                <select
                  id="rsa-vehicle"
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#102A43]"
                >
                  {VEHICLE_CATEGORIES.map((category) => (
                    <option key={category.id} value={category.label}>
                      {category.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rsa-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Callback phone (optional)
                </label>
                <input
                  id="rsa-phone"
                  type="tel"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  placeholder="+91 ..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3 text-sm text-[#102A43]"
                />
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="rsa-loc" className="block text-sm font-medium text-slate-700">
                  Breakdown location / landmark
                </label>
                <VoiceInputButton
                  language={speechLang}
                  onLanguageChange={handleSpeechLangChange}
                  showLanguageSelect
                  ariaLabel="Speak breakdown location"
                  onError={setVoiceError}
                  onResult={(spoken) => setLocationText(spoken)}
                />
              </div>
              <input
                id="rsa-loc"
                type="text"
                value={locationText}
                onChange={(e) => setLocationText(e.target.value)}
                placeholder="e.g., Near Ballarpur Road junction, Chandrapur"
                className="min-h-[42px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label htmlFor="rsa-notes" className="block text-sm font-medium text-slate-700">
                  Notes (optional)
                </label>
                <VoiceInputButton
                  language={speechLang}
                  ariaLabel="Speak notes"
                  onError={setVoiceError}
                  onResult={(spoken) =>
                    setNotes((prev) => (prev.trim() ? `${prev.trim()} ${spoken}` : spoken))
                  }
                />
              </div>
              <textarea
                id="rsa-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Extra details about the issue…"
                className="w-full rounded-xl border border-slate-300 p-3 text-sm text-[#102A43]"
              />
            </div>

            {voiceError && (
              <div role="alert" className="rounded-lg bg-amber-50 px-3.5 py-2.5 text-sm text-amber-900">
                {voiceError}
              </div>
            )}

            {error && (
              <div role="alert" className="rounded-lg bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
                {error}
              </div>
            )}

            <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={onClose}
                className="min-h-[42px] rounded-xl border border-slate-300 px-5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#168B66] px-5 text-sm font-semibold text-white hover:bg-[#0F6E50] disabled:opacity-70"
              >
                {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                <span>{submitting ? 'Saving…' : 'Save Assistance Request'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </ModalShell>
  );
}

function GarageDetailModal({
  garage,
  mapsConfigured,
  onClose,
  onGetDirections,
  onSaveGarage,
  isSaved,
}: {
  garage: UnifiedGarageItem;
  mapsConfigured: boolean;
  onClose: () => void;
  onGetDirections: (garage: UnifiedGarageItem) => void;
  onSaveGarage: (garage: UnifiedGarageItem) => void;
  isSaved: boolean;
}) {
  const isRegistered = garage.source === 'registered';
  const subtitleLoc = garage.city || garage.locality;
  return (
    <ModalShell
      title={garage.name}
      subtitle={`${isRegistered ? (garage.isDemo ? 'Sample Listing' : 'Registered Garage') : 'Google Maps Place'}${subtitleLoc ? ` · ${subtitleLoc}` : ''}`}
      onClose={onClose}
    >
      <div className="space-y-4">
        {mapsConfigured && garage.latitude != null && garage.longitude != null && (
          <GarageMiniMap
            lat={garage.latitude}
            lng={garage.longitude}
            name={garage.name}
          />
        )}

        {garage.description && (
          <p className="text-sm leading-relaxed text-slate-700">{garage.description}</p>
        )}

        <div className="grid gap-3 rounded-xl border border-slate-200 p-4 text-sm sm:grid-cols-2">
          <div className="flex items-start gap-2.5 sm:col-span-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#102A43]">Address</p>
              <p className="text-slate-600">{garage.address || `${garage.locality}, ${garage.city}`}</p>
            </div>
          </div>

          {garage.phone && (
            <div className="flex items-start gap-2.5">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#102A43]">Phone</p>
                <a href={`tel:${garage.phone.replace(/\s+/g, '')}`} className="font-mono text-slate-700 hover:text-[#168B66]">
                  {garage.phone}
                </a>
              </div>
            </div>
          )}

          {garage.hoursLabel && (
            <div className="flex items-start gap-2.5">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#102A43]">Hours</p>
                <p className="text-slate-600">{garage.hoursLabel}</p>
              </div>
            </div>
          )}

          {typeof garage.rating === 'number' && (
            <div className="flex items-start gap-2.5">
              <Star className="mt-0.5 h-4 w-4 shrink-0 fill-amber-400 text-amber-500" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#102A43]">Google Rating</p>
                <p className="text-slate-600 tabular-nums">
                  {garage.rating.toFixed(1)}
                  {typeof garage.userRatingCount === 'number'
                    ? ` (${garage.userRatingCount} reviews)`
                    : ''}
                </p>
              </div>
            </div>
          )}
        </div>

        <div>
          <h3 className="font-display text-sm font-semibold text-[#102A43]">
            Vehicle categories
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            {garage.vehicleCategories.map((id) => CATEGORY_LABELS[id] ?? id).join(' · ')}
          </p>
        </div>

        {garage.services.length > 0 && (
          <div>
            <h3 className="font-display text-sm font-semibold text-[#102A43]">
              Services
            </h3>
            <p className="mt-1 text-sm text-slate-600">{garage.services.join(' · ')}</p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 border-t border-slate-100 pt-4">
          {garage.latitude != null && garage.longitude != null && (
            <button
              type="button"
              onClick={() => {
                onGetDirections(garage);
                onClose();
              }}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#168B66] px-4 text-sm font-semibold text-white hover:bg-[#0F6E50]"
            >
              <Navigation className="h-4 w-4" aria-hidden="true" />
              <span>Get Directions</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => onSaveGarage(garage)}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50"
          >
            <Bookmark
              className={`h-4 w-4 ${isSaved ? 'fill-[#168B66] text-[#168B66]' : ''}`}
              aria-hidden="true"
            />
            <span>{isSaved ? 'Saved' : 'Save Garage'}</span>
          </button>
          {garage.googleMapsUri && (
            <a
              href={garage.googleMapsUri}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-slate-300 px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50"
            >
              <span>Open in Google Maps</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </ModalShell>
  );
}

function LegalInfoModal({
  documentType,
  onClose,
}: {
  documentType: 'privacy' | 'terms';
  onClose: () => void;
}) {
  const isPrivacy = documentType === 'privacy';
  return (
    <ModalShell
      title={isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
      subtitle="Garage Finder data, accounts, and Google Maps disclosures"
      onClose={onClose}
    >
      <div className="space-y-4 text-sm leading-relaxed text-slate-600">
        {isPrivacy ? (
          <>
            <p>
              When you register as a Vehicle Owner or Garage Owner, your profile, saved vehicles, bookmarked garages, and workshop listings are saved securely to your Garage Finder account.
            </p>
            <p>
              This application uses <strong>Google Maps Platform</strong> features. Browser location permission is requested only when you click <em>Use My Current Location</em> and can be revoked anytime in your browser settings.
            </p>
            <p>
              Please also review the{' '}
              <a
                href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#102A43] underline"
              >
                Google Privacy Policy
              </a>
              .
            </p>
          </>
        ) : (
          <>
            <p>
              Garage Finder integrates Google Maps features for live workshop search, place autocomplete, and driving directions. By using this application, you agree to be bound by the{' '}
              <a
                href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#102A43] underline"
              >
                Google Maps/Google Earth Additional Terms of Service
              </a>
              .
            </p>
            <p>
              Garage owners are responsible for keeping workshop phone numbers, hours, addresses, and service availability accurate. Emergency roadside situations should always be handled with appropriate local safety precautions.
            </p>
          </>
        )}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-xl bg-[#102A43] px-5 text-sm font-semibold text-white hover:bg-[#193B5C]"
          >
            Close
          </button>
        </div>
      </div>
    </ModalShell>
  );
}

export function Modals({
  modal,
  mapsConfigured,
  onClose,
  userLocation,
  onGetDirections,
  onSaveGarage,
  onEmergencySearch,
  onSwitchToRoadside,
  savedKeys,
}: ModalsProps) {
  if (modal.type === 'none') return null;

  switch (modal.type) {
    case 'emergency':
      return (
        <EmergencyAssistanceModal
          onClose={onClose}
          onSearchByIssue={onEmergencySearch}
          onLogRoadsideRequest={(label) => onSwitchToRoadside(label)}
        />
      );
    case 'roadside':
      return (
        <RoadsideModal
          onClose={onClose}
          userLocation={userLocation}
          initialIssueLabel={modal.initialIssueLabel}
        />
      );
    case 'garage-detail':
      return (
        <GarageDetailModal
          garage={modal.garage}
          mapsConfigured={mapsConfigured}
          onClose={onClose}
          onGetDirections={onGetDirections}
          onSaveGarage={onSaveGarage}
          isSaved={savedKeys.includes(modal.garage.id)}
        />
      );
    case 'legal':
      return <LegalInfoModal documentType={modal.document} onClose={onClose} />;
  }
}
