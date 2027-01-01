import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  Bookmark,
  Car,
  CheckCircle2,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  Trash2,
  User as UserIcon,
  Wrench,
} from 'lucide-react';
import { VEHICLE_CATEGORIES } from '../data/demoGarages';
import { auth, logOut, signInWithGoogle } from '../lib/firebase';
import {
  addVehicleInDb,
  fetchAccountDashboard,
  registerGarageInDb,
  removeBookmarkFromDb,
  removeGarageFromDb,
  removeVehicleFromDb,
  saveUserProfile,
} from '../services/api';
import type {
  AccountDashboardData,
  VehicleCategoryId,
} from '../types/garage';
import { MapPinPicker } from './GoogleMapsView';
import { PlacesSearchInput, type SelectedPlaceLocation } from './PlacesSearchInput';

interface RegistrationPageProps {
  initialTab: 'user' | 'owner';
  mapsConfigured: boolean;
  onBackHome: () => void;
  onGarageChanged: () => void;
  onViewOnMap: (lat: number, lng: number, name: string) => void;
}

const CATEGORY_LABEL_BY_ID: Record<string, string> = {};
for (const c of VEHICLE_CATEGORIES) {
  CATEGORY_LABEL_BY_ID[c.id] = c.label;
}

function getFriendlyAuthError(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site and try again.';
    case 'auth/popup-closed-by-user':
      return 'Sign-in popup was closed before finishing. Click Continue with Google whenever you are ready.';
    case 'auth/cancelled-popup-request':
      return 'Previous sign-in window was canceled. Please try signing in again.';
    case 'auth/unauthorized-domain': {
      const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
      return `The domain "${host}" is not authorized for Google Sign-In in Firebase Auth. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains (or connect your own Firebase project in firebase-applet-config.json).`;
    }
    case 'auth/network-request-failed':
      return 'Network issue while contacting Google Sign-In. Check your connection and try again.';
    default:
      return err instanceof Error && err.message
        ? err.message
        : 'Sign-in was canceled or failed. Please try again.';
  }
}

export function RegistrationPage({
  initialTab,
  mapsConfigured,
  onBackHome,
  onGarageChanged,
  onViewOnMap,
}: RegistrationPageProps) {
  const [activeTab, setActiveTab] = useState<'user' | 'owner'>(initialTab);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(auth.currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [busyDeleteKey, setBusyDeleteKey] = useState<string | null>(null);
  const signInAttemptRef = useRef(0);
  const signInTimeoutRef = useRef<number | null>(null);

  const [dashboard, setDashboard] = useState<AccountDashboardData | null>(null);
  const [loadingDash, setLoadingDash] = useState(false);
  const [banner, setBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // User profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('Chandrapur');
  const [locality, setLocality] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  // User vehicle form state
  const [vehLabel, setVehLabel] = useState('');
  const [vehCategory, setVehCategory] = useState<Exclude<VehicleCategoryId, 'all'>>('two-wheeler');
  const [vehRegHint, setVehRegHint] = useState('');
  const [vehNotes, setVehNotes] = useState('');
  const [addingVehicle, setAddingVehicle] = useState(false);

  // Garage owner form state
  const [garageName, setGarageName] = useState('');
  const [garageLocality, setGarageLocality] = useState('');
  const [garageAddress, setGarageAddress] = useState('');
  const [garagePhone, setGaragePhone] = useState('');
  const [garageHours, setGarageHours] = useState('9:00 AM – 8:00 PM');
  const [garageServices, setGarageServices] = useState('');
  const [garageDesc, setGarageDesc] = useState('');
  const [garageRoadside, setGarageRoadside] = useState(true);
  const [garageCategories, setGarageCategories] = useState<Exclude<VehicleCategoryId, 'all'>[]>([
    'two-wheeler',
    'car',
  ]);
  const [garageLat, setGarageLat] = useState<number | null>(19.9615);
  const [garageLng, setGarageLng] = useState<number | null>(79.2961);
  const [garagePlaceId, setGaragePlaceId] = useState<string | null>(null);
  const [savingGarage, setSavingGarage] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const loadDashboard = useCallback(async () => {
    setLoadingDash(true);
    setBanner(null);
    try {
      const data = await fetchAccountDashboard();
      setDashboard(data);
      setFullName(data.user.fullName || '');
      setPhone(data.user.phone || '');
      setCity(data.user.city || 'Chandrapur');
      setLocality(data.user.locality || '');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load your saved account data.',
      });
    } finally {
      setLoadingDash(false);
    }
  }, []);

  const clearSignInTimer = useCallback(() => {
    if (signInTimeoutRef.current != null) {
      window.clearTimeout(signInTimeoutRef.current);
      signInTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      signInAttemptRef.current += 1;
      clearSignInTimer();
    };
  }, [clearSignInTimer]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      setSigningIn(false);
      setSigningOut(false);
      clearSignInTimer();
      if (user) {
        setAuthError('');
        void loadDashboard();
      } else {
        setDashboard(null);
      }
    });
    return () => unsubscribe();
  }, [loadDashboard, clearSignInTimer]);

  const handleCancelSignIn = () => {
    signInAttemptRef.current += 1;
    clearSignInTimer();
    setSigningIn(false);
    setAuthError('Sign-in canceled. Click Continue with Google whenever you are ready.');
  };

  const handleGoogleSignIn = async () => {
    const attemptId = ++signInAttemptRef.current;
    clearSignInTimer();
    setAuthError('');
    setBanner(null);
    setSigningIn(true);

    signInTimeoutRef.current = window.setTimeout(() => {
      if (signInAttemptRef.current !== attemptId) return;
      signInAttemptRef.current += 1;
      setSigningIn(false);
      setAuthError(
        'Sign-in is taking longer than expected. If the popup did not appear or was blocked, allow popups and try again.'
      );
    }, 20000);

    try {
      await signInWithGoogle();
    } catch (err) {
      if (signInAttemptRef.current !== attemptId) return;
      setAuthError(getFriendlyAuthError(err));
    } finally {
      if (signInAttemptRef.current === attemptId) {
        clearSignInTimer();
        setSigningIn(false);
      }
    }
  };

  const handleSignOut = async () => {
    signInAttemptRef.current += 1;
    clearSignInTimer();
    setSigningIn(false);
    setSigningOut(true);
    setAuthError('');
    setBanner(null);
    try {
      await logOut();
      setDashboard(null);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to sign out right now. Please try again.',
      });
    } finally {
      setSigningOut(false);
    }
  };

  const handleDeleteGarage = async (garageId: number, garageLabel: string) => {
    const key = `garage:${garageId}`;
    if (busyDeleteKey === key) return;
    setBusyDeleteKey(key);
    setBanner(null);
    try {
      await removeGarageFromDb(garageId);
      await loadDashboard();
      onGarageChanged();
      setBanner({ type: 'success', text: `Removed "${garageLabel}" from your registered garages.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove that garage listing.',
      });
    } finally {
      setBusyDeleteKey(null);
    }
  };

  const handleDeleteVehicle = async (vehicleId: number, label: string) => {
    const key = `vehicle:${vehicleId}`;
    if (busyDeleteKey === key) return;
    setBusyDeleteKey(key);
    setBanner(null);
    try {
      await removeVehicleFromDb(vehicleId);
      await loadDashboard();
      setBanner({ type: 'success', text: `Removed "${label}" from your saved vehicles.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove that vehicle.',
      });
    } finally {
      setBusyDeleteKey(null);
    }
  };

  const handleDeleteBookmark = async (bookmarkId: number, garageLabel: string) => {
    const key = `bookmark:${bookmarkId}`;
    if (busyDeleteKey === key) return;
    setBusyDeleteKey(key);
    setBanner(null);
    try {
      await removeBookmarkFromDb(bookmarkId);
      await loadDashboard();
      onGarageChanged();
      setBanner({ type: 'success', text: `Removed "${garageLabel}" from saved garages.` });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not remove that saved garage.',
      });
    } finally {
      setBusyDeleteKey(null);
    }
  };

  const handleSaveProfile = async (event: FormEvent) => {
    event.preventDefault();
    setBanner(null);
    if (fullName.trim().length < 2) {
      setBanner({ type: 'error', text: 'Please enter your full name.' });
      return;
    }
    setSavingProfile(true);
    try {
      await saveUserProfile({
        fullName: fullName.trim(),
        role: activeTab,
        phone: phone.trim(),
        city: city.trim() || 'Chandrapur',
        locality: locality.trim(),
      });
      await loadDashboard();
      setBanner({ type: 'success', text: 'Your profile has been saved securely to your account.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not save your profile.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddVehicle = async (event: FormEvent) => {
    event.preventDefault();
    setBanner(null);
    if (vehLabel.trim().length < 2) {
      setBanner({ type: 'error', text: 'Please enter a vehicle name (for example, Honda Activa 6G).' });
      return;
    }
    setAddingVehicle(true);
    try {
      await addVehicleInDb({
        label: vehLabel.trim(),
        category: vehCategory,
        registrationHint: vehRegHint.trim(),
        notes: vehNotes.trim(),
      });
      setVehLabel('');
      setVehRegHint('');
      setVehNotes('');
      await loadDashboard();
      setBanner({ type: 'success', text: 'Vehicle added to your saved Garage Finder profile.' });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not add vehicle.',
      });
    } finally {
      setAddingVehicle(false);
    }
  };

  const handleToggleGarageCategory = (id: Exclude<VehicleCategoryId, 'all'>) => {
    setGarageCategories((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleRegisterGarage = async (event: FormEvent) => {
    event.preventDefault();
    setBanner(null);
    if (garageName.trim().length < 2) {
      setBanner({ type: 'error', text: 'Please enter your workshop or garage name.' });
      return;
    }
    if (garageLocality.trim().length < 2) {
      setBanner({ type: 'error', text: 'Please enter your Chandrapur locality or road corridor.' });
      return;
    }
    if (garageAddress.trim().length < 5) {
      setBanner({ type: 'error', text: 'Please enter the full workshop address.' });
      return;
    }
    if (garageCategories.length === 0) {
      setBanner({ type: 'error', text: 'Please select at least one vehicle category serviced.' });
      return;
    }

    setSavingGarage(true);
    try {
      await registerGarageInDb({
        name: garageName.trim(),
        locality: garageLocality.trim(),
        address: garageAddress.trim(),
        city: 'Chandrapur',
        state: 'Maharashtra',
        phone: garagePhone.trim(),
        hoursLabel: garageHours.trim(),
        vehicleCategories: garageCategories,
        services: garageServices.trim(),
        description: garageDesc.trim(),
        roadsideAvailable: garageRoadside,
        latitude: garageLat,
        longitude: garageLng,
        placeId: garagePlaceId,
      });

      setGarageName('');
      setGarageLocality('');
      setGarageAddress('');
      setGaragePhone('');
      setGarageServices('');
      setGarageDesc('');
      setGaragePlaceId(null);

      await loadDashboard();
      onGarageChanged();
      setBanner({
        type: 'success',
        text: 'Your garage is now published and live on the Find Garage map.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to register your garage.',
      });
    } finally {
      setSavingGarage(false);
    }
  };

  return (
    <section className="min-h-[calc(100vh-4rem)] bg-[#F8FAFC] py-10 sm:py-14">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 transition-colors hover:text-[#102A43]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Garage Finder Home</span>
        </button>

        <div className="mt-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#0F6E50]">
              Garage Finder Registration &amp; Accounts
            </p>
            <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">
              {activeTab === 'owner'
                ? 'Register Your Garage'
                : 'Vehicle Owner Registration'}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
              Sign in once to keep your vehicles, favourite Chandrapur garages, roadside history, and workshop listings saved securely to your account.
            </p>
          </div>

          {firebaseUser && (
            <button
              type="button"
              onClick={() => void handleSignOut()}
              disabled={signingOut}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 text-sm font-medium text-[#102A43] hover:bg-slate-50 disabled:opacity-70"
            >
              {signingOut ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{signingOut ? 'Signing Out…' : 'Sign Out'}</span>
            </button>
          )}
        </div>

        {/* Role Selector Tabs */}
        <div
          role="tablist"
          aria-label="Choose registration type"
          className="mt-8 inline-flex w-full rounded-xl bg-slate-200/70 p-1.5 sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'user'}
            onClick={() => setActiveTab('user')}
            className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 text-sm font-semibold transition-colors sm:flex-initial ${
              activeTab === 'user'
                ? 'bg-white text-[#102A43] shadow-sm'
                : 'text-slate-600 hover:text-[#102A43]'
            }`}
          >
            <UserIcon className="h-4 w-4" aria-hidden="true" />
            <span>Regular User / Vehicle Owner</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'owner'}
            onClick={() => setActiveTab('owner')}
            className={`inline-flex min-h-[42px] flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-lg px-5 text-sm font-semibold transition-colors sm:flex-initial ${
              activeTab === 'owner'
                ? 'bg-white text-[#102A43] shadow-sm'
                : 'text-slate-600 hover:text-[#102A43]'
            }`}
          >
            <Wrench className="h-4 w-4" aria-hidden="true" />
            <span>Garage Owner</span>
          </button>
        </div>

        {banner && (
          <div
            role={banner.type === 'error' ? 'alert' : 'status'}
            className={`mt-6 flex items-start gap-2.5 rounded-xl px-4 py-3 text-sm ${
              banner.type === 'error'
                ? 'border border-red-200 bg-red-50 text-red-900'
                : 'border border-emerald-200 bg-[#F0FAF6] text-[#0F6E50]'
            }`}
          >
            {banner.type === 'error' ? (
              <AlertCircle className="mt-0.5 h-4.5 w-4.5 shrink-0 text-red-600" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-4.5 w-4.5 shrink-0 text-[#168B66]" aria-hidden="true" />
            )}
            <span>{banner.text}</span>
          </div>
        )}

        {/* Loading Auth State */}
        {!authReady && (
          <div className="mt-8 flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-600">
            <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#168B66]" aria-hidden="true" />
            <span>Checking sign-in session…</span>
          </div>
        )}

        {/* Signed-out View */}
        {authReady && !firebaseUser && (
          <div className="mt-8 grid gap-6 lg:grid-cols-12">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7">
              <h2 className="font-display text-2xl font-bold text-[#102A43]">
                {activeTab === 'owner'
                  ? 'Sign in to publish your Chandrapur garage'
                  : 'Create your long-term Garage Finder account'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                {activeTab === 'owner'
                  ? 'Use your Google account to securely verify ownership of your workshop listings, update operating hours, pin your exact address on Google Maps, and manage roadside availability.'
                  : 'Use your Google account to save your bikes, cars, SUVs, or commercial vehicles, bookmark trusted garages across Chandrapur, and access your saved breakdown requests anytime.'}
              </p>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleGoogleSignIn()}
                  disabled={signingIn}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl bg-[#102A43] px-6 text-sm font-semibold text-white transition-colors hover:bg-[#193B5C] disabled:opacity-70 sm:w-auto"
                >
                  {signingIn ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <UserIcon className="h-4 w-4" aria-hidden="true" />
                  )}
                  <span>{signingIn ? 'Opening Sign-In…' : 'Continue with Google'}</span>
                </button>
                {signingIn && (
                  <button
                    type="button"
                    onClick={handleCancelSignIn}
                    className="inline-flex min-h-[48px] items-center justify-center rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-[#102A43] transition-colors hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                )}
              </div>

              {authError && (
                <p role="alert" className="mt-3 text-sm text-red-700">
                  {authError}
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-slate-200 bg-[#F2F6FA] p-6 sm:p-8 lg:col-span-5">
              <h3 className="font-display text-base font-semibold text-[#102A43]">
                What you can save with an account
              </h3>
              <ul className="mt-4 space-y-3 text-sm text-slate-700">
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
                  <span><strong>Garage Owners:</strong> List one or more workshops with Google Maps pins, phone numbers, and vehicle categories.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
                  <span><strong>Regular Users:</strong> Store all your household or fleet vehicles for quick repeat searches.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
                  <span><strong>Saved Garages:</strong> Bookmark both registered workshops and Google Maps results for instant directions later.</span>
                </li>
              </ul>
            </div>
          </div>
        )}

        {/* Signed-in Workspace */}
        {authReady && firebaseUser && (
          <div className="mt-8 space-y-8">
            {loadingDash && !dashboard ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-14 text-sm text-slate-600">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#168B66]" aria-hidden="true" />
                <span>Loading your profile and saved records…</span>
              </div>
            ) : (
              <>
                {/* Profile Section (Available to both roles) */}
                <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="font-display text-xl font-bold text-[#102A43]">
                        Account Profile
                      </h2>
                      <p className="mt-0.5 text-sm text-slate-600">
                        Signed in as <strong className="font-medium text-[#102A43]">{firebaseUser.email}</strong>
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleSaveProfile} className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label htmlFor="prof-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                        Full name
                      </label>
                      <input
                        id="prof-name"
                        type="text"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Your full name"
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
                        Phone number (optional)
                      </label>
                      <input
                        id="prof-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+91 ..."
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-city" className="mb-1.5 block text-sm font-medium text-slate-700">
                        City
                      </label>
                      <input
                        id="prof-city"
                        type="text"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="Chandrapur"
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                      />
                    </div>
                    <div>
                      <label htmlFor="prof-locality" className="mb-1.5 block text-sm font-medium text-slate-700">
                        Locality
                      </label>
                      <input
                        id="prof-locality"
                        type="text"
                        value={locality}
                        onChange={(e) => setLocality(e.target.value)}
                        placeholder="e.g., Civil Lines"
                        className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                      />
                    </div>
                    <div className="sm:col-span-2 lg:col-span-4">
                      <button
                        type="submit"
                        disabled={savingProfile}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#102A43] px-5 text-sm font-semibold text-white hover:bg-[#193B5C] disabled:opacity-70"
                      >
                        {savingProfile && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                        <span>Save Profile</span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* GARAGE OWNER TAB */}
                {activeTab === 'owner' && (
                  <div className="grid gap-8 lg:grid-cols-12">
                    <form
                      onSubmit={handleRegisterGarage}
                      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-7"
                    >
                      <h2 className="font-display text-xl font-bold text-[#102A43]">
                        Add a Garage Listing
                      </h2>
                      <p className="text-sm text-slate-600">
                        Published garages are saved securely to your account and appear on the Find Garage map immediately.
                      </p>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="gar-name" className="mb-1.5 block text-sm font-medium text-slate-700">
                            Garage / workshop name
                          </label>
                          <input
                            id="gar-name"
                            type="text"
                            value={garageName}
                            onChange={(e) => setGarageName(e.target.value)}
                            placeholder="e.g., Vidarbha Auto Care"
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                          />
                        </div>
                        <div>
                          <label htmlFor="gar-locality" className="mb-1.5 block text-sm font-medium text-slate-700">
                            Locality / corridor
                          </label>
                          <input
                            id="gar-locality"
                            type="text"
                            value={garageLocality}
                            onChange={(e) => setGarageLocality(e.target.value)}
                            placeholder="e.g., Ballarpur Road, MIDC"
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="gar-address" className="mb-1.5 block text-sm font-medium text-slate-700">
                          Workshop address {mapsConfigured ? '(type to search with Google Places)' : ''}
                        </label>
                        {mapsConfigured ? (
                          <PlacesSearchInput
                            id="gar-address"
                            value={garageAddress}
                            onChange={setGarageAddress}
                            onSelectPlace={(place: SelectedPlaceLocation) => {
                              setGarageAddress(place.address);
                              setGarageLat(place.lat);
                              setGarageLng(place.lng);
                              setGaragePlaceId(place.placeId);
                              if (!garageLocality.trim()) {
                                setGarageLocality(place.label);
                              }
                            }}
                            placeholder="Search your workshop street or landmark in Chandrapur…"
                          />
                        ) : (
                          <input
                            id="gar-address"
                            type="text"
                            value={garageAddress}
                            onChange={(e) => setGarageAddress(e.target.value)}
                            placeholder="Full street address, Chandrapur, Maharashtra"
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                          />
                        )}
                      </div>

                      {mapsConfigured && (
                        <MapPinPicker
                          lat={garageLat}
                          lng={garageLng}
                          onChange={(nextLat, nextLng) => {
                            setGarageLat(nextLat);
                            setGarageLng(nextLng);
                          }}
                        />
                      )}

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="gar-phone" className="mb-1.5 block text-sm font-medium text-slate-700">
                            Workshop contact phone
                          </label>
                          <input
                            id="gar-phone"
                            type="tel"
                            value={garagePhone}
                            onChange={(e) => setGaragePhone(e.target.value)}
                            placeholder="+91 98XXXXXXXX"
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                          />
                        </div>
                        <div>
                          <label htmlFor="gar-hours" className="mb-1.5 block text-sm font-medium text-slate-700">
                            Operating hours
                          </label>
                          <input
                            id="gar-hours"
                            type="text"
                            value={garageHours}
                            onChange={(e) => setGarageHours(e.target.value)}
                            placeholder="9:00 AM – 8:00 PM"
                            className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                          />
                        </div>
                      </div>

                      <fieldset>
                        <legend className="mb-2 text-sm font-medium text-slate-700">
                          Vehicle categories serviced
                        </legend>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                          {VEHICLE_CATEGORIES.map((category) => {
                            const checked = garageCategories.includes(category.id);
                            return (
                              <label
                                key={category.id}
                                className={`flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border px-3 text-sm transition-colors ${
                                  checked
                                    ? 'border-[#168B66] bg-[#F0FAF6] font-medium text-[#0F6E50]'
                                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                }`}
                              >
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => handleToggleGarageCategory(category.id)}
                                  className="h-4 w-4 rounded accent-[#168B66]"
                                />
                                <span>{category.shortLabel}</span>
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>

                      <div>
                        <label htmlFor="gar-services" className="mb-1.5 block text-sm font-medium text-slate-700">
                          Services offered (comma separated)
                        </label>
                        <input
                          id="gar-services"
                          type="text"
                          value={garageServices}
                          onChange={(e) => setGarageServices(e.target.value)}
                          placeholder="General servicing, puncture repair, AC, brake work, towing"
                          className="min-h-[44px] w-full rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                        />
                      </div>

                      <div>
                        <label htmlFor="gar-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
                          Short description (optional)
                        </label>
                        <textarea
                          id="gar-desc"
                          rows={2}
                          value={garageDesc}
                          onChange={(e) => setGarageDesc(e.target.value)}
                          placeholder="Specialties, hydraulic bays, commercial fleet support…"
                          className="w-full rounded-xl border border-slate-300 p-3 text-sm text-[#102A43]"
                        />
                      </div>

                      <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 p-3.5 text-sm text-slate-700">
                        <input
                          type="checkbox"
                          checked={garageRoadside}
                          onChange={(e) => setGarageRoadside(e.target.checked)}
                          className="mt-0.5 h-4 w-4 rounded accent-[#168B66]"
                        />
                        <span>
                          <strong className="font-semibold text-[#102A43]">Roadside assistance available</strong>
                          <span className="mt-0.5 block text-xs text-slate-500">
                            Allow stranded drivers to identify your workshop for on-spot help.
                          </span>
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={savingGarage}
                        className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#168B66] px-6 text-sm font-semibold text-white hover:bg-[#0F6E50] disabled:opacity-70"
                      >
                        {savingGarage ? (
                          <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Plus className="h-4 w-4" aria-hidden="true" />
                        )}
                        <span>{savingGarage ? 'Saving Listing…' : 'Publish Garage Listing'}</span>
                      </button>
                    </form>

                    {/* Owner's existing listings */}
                    <div className="space-y-4 lg:col-span-5">
                      <h2 className="font-display text-xl font-bold text-[#102A43]">
                        Your Registered Garages ({dashboard?.garages.length ?? 0})
                      </h2>
                      {(dashboard?.garages.length ?? 0) === 0 ? (
                        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                          You have not published any garages yet. Use the form on the left to add your first workshop.
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {dashboard?.garages.map((g) => (
                            <article
                              key={g.id}
                              className="rounded-2xl border border-slate-200 bg-white p-5"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h3 className="font-display text-base font-bold text-[#102A43]">
                                    {g.name}
                                  </h3>
                                  <p className="mt-0.5 flex items-center gap-1 text-xs text-slate-600">
                                    <MapPin className="h-3.5 w-3.5 shrink-0 text-[#168B66]" aria-hidden="true" />
                                    <span>{g.locality}, {g.city}</span>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  aria-label={`Remove ${g.name}`}
                                  disabled={busyDeleteKey === `garage:${g.id}`}
                                  onClick={() => void handleDeleteGarage(g.id, g.name)}
                                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                                >
                                  {busyDeleteKey === `garage:${g.id}` ? (
                                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                  ) : (
                                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                                  )}
                                </button>
                              </div>
                              <p className="mt-2 text-xs text-slate-600">
                                {g.vehicleCategories
                                  .map((id) => CATEGORY_LABEL_BY_ID[id] ?? id)
                                  .join(' · ')}
                              </p>
                              {g.phone && (
                                <p className="mt-1 font-mono text-xs text-slate-700">{g.phone}</p>
                              )}
                              {g.latitude != null && g.longitude != null && (
                                <button
                                  type="button"
                                  onClick={() => onViewOnMap(g.latitude!, g.longitude!, g.name)}
                                  className="mt-3 text-xs font-semibold text-[#0F6E50] underline hover:text-[#168B66]"
                                >
                                  View on Find Garage map
                                </button>
                              )}
                            </article>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* REGULAR USER TAB */}
                {activeTab === 'user' && (
                  <div className="grid gap-8 lg:grid-cols-12">
                    {/* My Vehicles */}
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6">
                      <div className="flex items-center gap-2">
                        <Car className="h-5 w-5 text-[#168B66]" aria-hidden="true" />
                        <h2 className="font-display text-xl font-bold text-[#102A43]">
                          My Vehicles ({dashboard?.vehicles.length ?? 0})
                        </h2>
                      </div>
                      <p className="text-sm text-slate-600">
                        Save your bikes, scooters, cars, or commercial vehicles for quick future service searches.
                      </p>

                      <form onSubmit={handleAddVehicle} className="space-y-3 border-b border-slate-100 pb-5">
                        <div className="grid gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            aria-label="Vehicle name"
                            value={vehLabel}
                            onChange={(e) => setVehLabel(e.target.value)}
                            placeholder="Vehicle (e.g., Honda Activa)"
                            className="min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                          />
                          <select
                            aria-label="Vehicle category"
                            value={vehCategory}
                            onChange={(e) =>
                              setVehCategory(e.target.value as Exclude<VehicleCategoryId, 'all'>)
                            }
                            className="min-h-[42px] rounded-xl border border-slate-300 bg-white px-3 text-sm text-[#102A43]"
                          >
                            {VEHICLE_CATEGORIES.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <input
                            type="text"
                            aria-label="Registration hint"
                            value={vehRegHint}
                            onChange={(e) => setVehRegHint(e.target.value)}
                            placeholder="Number label (optional, e.g., MH 34)"
                            className="min-h-[42px] rounded-xl border border-slate-300 px-3.5 text-sm text-[#102A43]"
                          />
                          <button
                            type="submit"
                            disabled={addingVehicle}
                            className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-[#168B66] px-4 text-sm font-semibold text-white hover:bg-[#0F6E50] disabled:opacity-70"
                          >
                            {addingVehicle ? (
                              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <Plus className="h-4 w-4" aria-hidden="true" />
                            )}
                            <span>Save Vehicle</span>
                          </button>
                        </div>
                      </form>

                      {(dashboard?.vehicles.length ?? 0) === 0 ? (
                        <p className="text-sm text-slate-500">No saved vehicles yet.</p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {dashboard?.vehicles.map((v) => (
                            <li key={v.id} className="flex items-center justify-between gap-3 py-3">
                              <div>
                                <p className="text-sm font-semibold text-[#102A43]">{v.label}</p>
                                <p className="text-xs text-slate-600">
                                  {CATEGORY_LABEL_BY_ID[v.category] ?? v.category}
                                  {v.registrationHint ? ` · ${v.registrationHint}` : ''}
                                </p>
                              </div>
                              <button
                                type="button"
                                aria-label={`Delete ${v.label}`}
                                disabled={busyDeleteKey === `vehicle:${v.id}`}
                                onClick={() => void handleDeleteVehicle(v.id, v.label)}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                              >
                                {busyDeleteKey === `vehicle:${v.id}` ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {/* Saved Garages */}
                    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 lg:col-span-6">
                      <div className="flex items-center gap-2">
                        <Bookmark className="h-5 w-5 text-[#168B66]" aria-hidden="true" />
                        <h2 className="font-display text-xl font-bold text-[#102A43]">
                          Saved Garages ({dashboard?.savedGarages.length ?? 0})
                        </h2>
                      </div>
                      <p className="text-sm text-slate-600">
                        Bookmarked Chandrapur workshops stay synced to your account for quick directions later.
                      </p>

                      {(dashboard?.savedGarages.length ?? 0) === 0 ? (
                        <p className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500">
                          Click <strong>Save</strong> on any garage in the Find Garage map or results list to bookmark it here.
                        </p>
                      ) : (
                        <ul className="divide-y divide-slate-100">
                          {dashboard?.savedGarages.map((b) => (
                            <li key={b.id} className="flex items-start justify-between gap-3 py-3">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-[#102A43]">{b.garageName}</p>
                                <p className="truncate text-xs text-slate-600">{b.address || b.locality}</p>
                                {b.latitude != null && b.longitude != null && (
                                  <button
                                    type="button"
                                    onClick={() => onViewOnMap(b.latitude!, b.longitude!, b.garageName)}
                                    className="mt-1 text-xs font-semibold text-[#0F6E50] underline hover:text-[#168B66]"
                                  >
                                    Open on map
                                  </button>
                                )}
                              </div>
                              <button
                                type="button"
                                aria-label={`Remove ${b.garageName} bookmark`}
                                disabled={busyDeleteKey === `bookmark:${b.id}`}
                                onClick={() => void handleDeleteBookmark(b.id, b.garageName)}
                                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-700 disabled:opacity-50"
                              >
                                {busyDeleteKey === `bookmark:${b.id}` ? (
                                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                ) : (
                                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                                )}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}

                      {/* Recent Roadside Requests */}
                      {(dashboard?.roadsideRequests.length ?? 0) > 0 && (
                        <div className="border-t border-slate-200 pt-5">
                          <h3 className="font-display text-base font-semibold text-[#102A43]">
                            Saved Roadside Requests
                          </h3>
                          <ul className="mt-2 space-y-2 text-xs text-slate-600">
                            {dashboard?.roadsideRequests.map((req) => (
                              <li key={req.id} className="rounded-lg bg-[#F8FAFC] p-3">
                                <strong className="text-[#102A43]">
                                  {req.issueType} ({req.vehicleType})
                                </strong>
                                <span className="block">{req.locationText}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
