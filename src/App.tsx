import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { TrustStrip } from './components/TrustStrip';
import { SearchResultsView } from './components/SearchResultsView';
import { VehicleCategories } from './components/VehicleCategories';
import { HowItWorks } from './components/HowItWorks';
import { RoadsideAssistance } from './components/RoadsideAssistance';
import { OwnerRegistrationSection } from './components/OwnerRegistrationSection';
import { WhyGarageFinder } from './components/WhyGarageFinder';
import { ContactSection } from './components/ContactSection';
import { Footer } from './components/Footer';
import { ManualGeocodeController } from './components/GoogleMapsView';
import { Modals } from './components/Modals';
import { RegistrationPage } from './components/RegistrationPage';
import type { SelectedPlaceLocation } from './components/PlacesSearchInput';
import { CHANDRAPUR_CENTER_LABEL } from './data/demoGarages';
import { getEmergencyIssueById, type EmergencyIssueId } from './data/emergencyIssues';
import { auth } from './lib/firebase';
import {
  bookmarkGarageInDb,
  fetchAccountDashboard,
  fetchRegisteredGarages,
} from './services/api';
import { requestBrowserLocation } from './services/garageService';
import type {
  ActiveModal,
  AppView,
  LocationState,
  RegisteredGarageRecord,
  RouteTarget,
  SearchQuery,
  UnifiedGarageItem,
  VehicleCategoryId,
} from './types/garage';

const CHANDRAPUR_CENTER = { lat: 19.9615, lng: 79.2961 };

function mapDbGarageToUnified(record: RegisteredGarageRecord): UnifiedGarageItem {
  return {
    id: record.isDemo ? `demo:${record.id}` : `db:${record.id}`,
    source: 'registered',
    isDemo: Boolean(record.isDemo),
    dbId: record.id,
    placeId: record.placeId,
    name: record.name,
    locality: record.locality,
    address: record.address,
    city: record.city,
    state: record.state,
    phone: record.phone || undefined,
    hoursLabel: record.hoursLabel || undefined,
    vehicleCategories: record.vehicleCategories as UnifiedGarageItem['vehicleCategories'],
    services: record.services
      ? record.services
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean)
      : [],
    description: record.description || undefined,
    roadsideAvailable: record.roadsideAvailable,
    latitude: record.latitude,
    longitude: record.longitude,
    distanceKm: record.distanceKm ?? null,
  };
}

interface AppProps {
  mapsConfigured: boolean;
}

export default function App({ mapsConfigured }: AppProps) {
  const [activeView, setActiveView] = useState<AppView>('home');
  const [registerTab, setRegisterTab] = useState<'user' | 'owner'>('user');
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [savedKeys, setSavedKeys] = useState<string[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [quotaExceeded, setQuotaExceeded] = useState(false);

  const [locationInput, setLocationInput] = useState(CHANDRAPUR_CENTER_LABEL);
  const [selectedCategory, setSelectedCategory] = useState<VehicleCategoryId>('all');
  const [validationError, setValidationError] = useState('');
  const [locationState, setLocationState] = useState<LocationState>({
    status: 'idle',
    message: '',
  });

  const [searchCenter, setSearchCenter] = useState(CHANDRAPUR_CENTER);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [activeQuery, setActiveQuery] = useState<SearchQuery>({
    location: CHANDRAPUR_CENTER_LABEL,
    vehicleCategory: 'all',
    usingCoordinates: false,
  });

  const [registeredGarages, setRegisteredGarages] = useState<UnifiedGarageItem[]>([]);
  const [googlePlacesGarages, setGooglePlacesGarages] = useState<UnifiedGarageItem[]>([]);
  const [usingDemoFallback, setUsingDemoFallback] = useState(false);
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [geocodeRequest, setGeocodeRequest] = useState<{ text: string; nonce: number } | null>(null);
  const [lastSelectedPlaceLabel, setLastSelectedPlaceLabel] = useState<string>(CHANDRAPUR_CENTER_LABEL);
  const [isLoadingDb, setIsLoadingDb] = useState(false);
  const [isLoadingPlaces, setIsLoadingPlaces] = useState(false);
  const [dbError, setDbError] = useState<string | null>(null);
  const [placesError, setPlacesError] = useState<string | null>(null);

  const [routeTarget, setRouteTarget] = useState<RouteTarget | null>(null);
  const [modal, setModal] = useState<ActiveModal>({ type: 'none' });
  const [pendingScrollTarget, setPendingScrollTarget] = useState<string | null>(null);
  const [searchRefreshNonce, setSearchRefreshNonce] = useState(0);

  const showToast = useCallback((text: string) => {
    setToastMessage(text);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    const onQuotaExceeded = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  const refreshSavedKeys = useCallback(async () => {
    if (!auth.currentUser) {
      setSavedKeys([]);
      return;
    }
    try {
      const data = await fetchAccountDashboard();
      setSavedKeys(data.savedGarages.map((b) => b.externalKey));
    } catch {
      // Silently ignore when background syncing bookmarks
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setIsSignedIn(Boolean(user));
      if (user) {
        void refreshSavedKeys();
      } else {
        setSavedKeys([]);
      }
    });
    return () => unsubscribe();
  }, [refreshSavedKeys]);

  const loadDbGarages = useCallback(
    async (
      location: string,
      category: VehicleCategoryId,
      center: { lat: number; lng: number },
      activeRadius: number | null
    ) => {
      setIsLoadingDb(true);
      setDbError(null);
      try {
        const result = await fetchRegisteredGarages(location, category, {
          lat: center.lat,
          lng: center.lng,
          radiusKm: activeRadius,
        });
        setRegisteredGarages(result.garages.map(mapDbGarageToUnified));
        setUsingDemoFallback(result.isFallback);
      } catch (err) {
        setUsingDemoFallback(false);
        setDbError(
          err instanceof Error ? err.message : 'Unable to load registered garages.'
        );
      } finally {
        setIsLoadingDb(false);
      }
    },
    []
  );

  useEffect(() => {
    const origin = userLocation ?? searchCenter;
    void loadDbGarages(activeQuery.location, activeQuery.vehicleCategory, origin, radiusKm);
  }, [activeQuery.location, activeQuery.vehicleCategory, userLocation, searchCenter, radiusKm, loadDbGarages]);

  useEffect(() => {
    if (activeView !== 'home' || !pendingScrollTarget) return;
    const targetId = pendingScrollTarget;

    if (targetId === 'home') {
      setPendingScrollTarget(null);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const timer = window.setTimeout(() => {
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setPendingScrollTarget(null);
    }, 50);
    return () => window.clearTimeout(timer);
  }, [activeView, pendingScrollTarget]);

  const scrollToSection = useCallback((sectionId: string) => {
    if (activeView !== 'home') {
      setPendingScrollTarget(sectionId);
      setActiveView('home');
      return;
    }
    if (sectionId === 'home') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [activeView]);

  const openRegistrationPage = useCallback((tab: 'user' | 'owner') => {
    setRegisterTab(tab);
    setActiveView('register');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleUseCurrentLocation = async () => {
    setValidationError('');
    setLocationState({ status: 'loading', message: 'Requesting browser location permission…' });

    const nextState = await requestBrowserLocation();
    setLocationState(nextState);

    if (nextState.status === 'success' && nextState.coordinates) {
      const coords = {
        lat: nextState.coordinates.latitude,
        lng: nextState.coordinates.longitude,
      };
      setUserLocation(coords);
      setSearchCenter(coords);
      setLocationInput('Current Location');
      setActiveQuery({
        location: 'Current Location',
        vehicleCategory: selectedCategory,
        usingCoordinates: true,
        coordinates: nextState.coordinates,
      });
      scrollToSection('find-garage');
    }
  };

  const handlePlaceSelect = (place: SelectedPlaceLocation) => {
    setValidationError('');
    setLastSelectedPlaceLabel(place.label.trim().toLowerCase());
    setSearchCenter({ lat: place.lat, lng: place.lng });
    setActiveQuery({
      location: place.label,
      vehicleCategory: selectedCategory,
      usingCoordinates: false,
    });
    scrollToSection('find-garage');
  };

  const handleSearchSubmit = (event: FormEvent) => {
    event.preventDefault();
    const cleaned = locationInput.trim();
    if (!cleaned) {
      setValidationError(
        'Please enter a locality (for example, Chandrapur, Civil Lines, or MIDC) or use your current location.'
      );
      return;
    }
    if (cleaned.length < 2) {
      setValidationError('Please enter at least 2 characters for the location search.');
      return;
    }
    setValidationError('');
    const isCurrentLocation = cleaned.toLowerCase().includes('current location');
    const needsGeocode =
      mapsConfigured &&
      !isCurrentLocation &&
      cleaned.toLowerCase() !== lastSelectedPlaceLabel;

    if (needsGeocode) {
      setGeocodeRequest({ text: cleaned, nonce: Date.now() });
    }

    setActiveQuery({
      location: cleaned,
      vehicleCategory: selectedCategory,
      usingCoordinates: Boolean(userLocation && isCurrentLocation),
      coordinates: userLocation
        ? { latitude: userLocation.lat, longitude: userLocation.lng }
        : undefined,
    });
    scrollToSection('find-garage');
  };

  const handleCategoryPick = (categoryId: VehicleCategoryId, shouldScroll: boolean) => {
    setSelectedCategory(categoryId);
    setValidationError('');
    setActiveQuery((prev) => ({
      ...prev,
      location: locationInput.trim() || CHANDRAPUR_CENTER_LABEL,
      vehicleCategory: categoryId,
    }));
    if (shouldScroll) {
      scrollToSection('find-garage');
    }
  };

  const handleEmergencySearch = async (issueId: EmergencyIssueId) => {
    const issue = getEmergencyIssueById(issueId);
    setValidationError('');
    setActiveQuery((prev) => ({
      ...prev,
      emergencyIssueId: issueId,
    }));
    showToast(`Searching nearby garages for: ${issue?.label ?? 'Emergency'}`);
    scrollToSection('find-garage');

    if (!userLocation) {
      const nextState = await requestBrowserLocation();
      setLocationState(nextState);
      if (nextState.status === 'success' && nextState.coordinates) {
        const coords = {
          lat: nextState.coordinates.latitude,
          lng: nextState.coordinates.longitude,
        };
        setUserLocation(coords);
        setSearchCenter(coords);
        setLocationInput('Current Location');
        setActiveQuery((prev) => ({
          ...prev,
          location: 'Current Location',
          usingCoordinates: true,
          coordinates: nextState.coordinates,
          emergencyIssueId: issueId,
        }));
      }
    }
  };

  const handleResetFilters = () => {
    setLocationInput(CHANDRAPUR_CENTER_LABEL);
    setLastSelectedPlaceLabel(CHANDRAPUR_CENTER_LABEL.toLowerCase());
    setSelectedCategory('all');
    setRadiusKm(null);
    setSearchCenter(CHANDRAPUR_CENTER);
    setRouteTarget(null);
    setValidationError('');
    setLocationState({ status: 'idle', message: '' });
    setSearchRefreshNonce((n) => n + 1);
    setActiveQuery({
      location: CHANDRAPUR_CENTER_LABEL,
      vehicleCategory: 'all',
      usingCoordinates: false,
      emergencyIssueId: null,
    });
  };

  const handleGetDirections = async (garage: UnifiedGarageItem) => {
    if (garage.latitude == null || garage.longitude == null) {
      showToast('This listing does not have map coordinates yet.');
      return;
    }

    // Show the route immediately, and if real GPS hasn't been captured yet,
    // request the user's current location so the route starts from where they are.
    setRouteTarget({
      id: garage.id,
      name: garage.name,
      address: garage.address || garage.locality,
      lat: garage.latitude,
      lng: garage.longitude,
    });
    scrollToSection('find-garage');

    if (!userLocation) {
      setLocationState({ status: 'loading', message: 'Getting your current location for directions…' });
      const nextState = await requestBrowserLocation();
      setLocationState(nextState);
      if (nextState.status === 'success' && nextState.coordinates) {
        const coords = {
          lat: nextState.coordinates.latitude,
          lng: nextState.coordinates.longitude,
        };
        setUserLocation(coords);
        setSearchCenter(coords);
        setLocationInput('Current Location');
        showToast('Route updated from your current location.');
      }
    }
  };

  const handleSaveGarage = async (garage: UnifiedGarageItem) => {
    if (!auth.currentUser) {
      showToast('Sign in on the Registration page to save garages to your account.');
      openRegistrationPage('user');
      return;
    }
    try {
      await bookmarkGarageInDb({
        externalKey: garage.id,
        garageName: garage.name,
        locality: garage.locality,
        address: garage.address,
        latitude: garage.latitude,
        longitude: garage.longitude,
        source: garage.source,
      });
      await refreshSavedKeys();
      showToast(`Saved "${garage.name}" to your account.`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save bookmark.');
    }
  };

  const handlePlacesFound = useCallback((items: UnifiedGarageItem[]) => {
    setGooglePlacesGarages(items);
  }, []);

  const handlePlacesStatusChange = useCallback((loading: boolean, error: string | null) => {
    setIsLoadingPlaces(loading);
    setPlacesError(error);
  }, []);

  return (
    <div className="min-h-screen bg-white text-[#102A43]">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:rounded-lg focus:bg-[#102A43] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Required Case A Demo / Starter Key Quota Banner */}
      {quotaExceeded && (
        <div className="sticky top-0 z-50 border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs text-amber-900 shadow-sm md:text-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-amber-950 underline hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Header
        activeView={activeView}
        registerTab={registerTab}
        isSignedIn={isSignedIn}
        onNavigate={scrollToSection}
        onOpenRegistrationPage={openRegistrationPage}
        onOpenEmergency={() => setModal({ type: 'emergency' })}
      />

      {toastMessage && (
        <div
          role="status"
          className="animate-gf-fade-in border-b border-emerald-200 bg-[#F0FAF6] px-4 py-2.5 text-center text-sm text-[#0F6E50]"
        >
          {toastMessage}
        </div>
      )}

      {mapsConfigured && (
        <ManualGeocodeController
          request={geocodeRequest}
          onResolved={({ lat, lng, label }) => {
            setLastSelectedPlaceLabel(label.trim().toLowerCase());
            setSearchCenter({ lat, lng });
          }}
          onFailed={(text) => {
            showToast(`Could not pinpoint "${text}" on the map. Showing best matching listings.`);
          }}
        />
      )}

      <main id="main-content">
        {activeView === 'register' ? (
          <RegistrationPage
            initialTab={registerTab}
            mapsConfigured={mapsConfigured}
            onBackHome={() => scrollToSection('home')}
            onGarageChanged={() => {
              void loadDbGarages(
                activeQuery.location,
                activeQuery.vehicleCategory,
                userLocation ?? searchCenter,
                radiusKm
              );
              void refreshSavedKeys();
            }}
            onViewOnMap={(lat, lng, name) => {
              setSearchCenter({ lat, lng });
              setRouteTarget({
                id: `focus:${lat},${lng}`,
                name,
                address: 'Chandrapur',
                lat,
                lng,
              });
              scrollToSection('find-garage');
            }}
          />
        ) : (
          <>
            <HeroSection
              mapsConfigured={mapsConfigured}
              locationInput={locationInput}
              onLocationInputChange={(value) => {
                setLocationInput(value);
                if (validationError) setValidationError('');
                if (
                  locationState.status === 'success' &&
                  !value.trim().toLowerCase().includes('current location')
                ) {
                  setLocationState({ status: 'idle', message: '' });
                }
              }}
              onVoiceSearch={(spokenText) => {
                const cleaned = spokenText.trim();
                if (cleaned.length < 2) return;
                setValidationError('');
                setLocationInput(cleaned);
                if (mapsConfigured) {
                  setGeocodeRequest({ text: cleaned, nonce: Date.now() });
                }
                setActiveQuery({
                  location: cleaned,
                  vehicleCategory: selectedCategory,
                  usingCoordinates: false,
                });
                showToast(`Searching garages near "${cleaned}"`);
                scrollToSection('find-garage');
              }}
              onPlaceSelect={handlePlaceSelect}
              biasCenter={userLocation ?? searchCenter}
              selectedCategory={selectedCategory}
              onCategoryChange={setSelectedCategory}
              locationState={locationState}
              onUseCurrentLocation={handleUseCurrentLocation}
              onSearchSubmit={handleSearchSubmit}
              validationError={validationError}
              isSearching={isLoadingDb || isLoadingPlaces}
            />

            <TrustStrip />

            <SearchResultsView
              mapsConfigured={mapsConfigured}
              query={activeQuery}
              registeredGarages={registeredGarages}
              googlePlacesGarages={googlePlacesGarages}
              isLoadingDb={isLoadingDb}
              isLoadingPlaces={isLoadingPlaces}
              usingDemoFallback={usingDemoFallback}
              dbError={dbError}
              placesError={placesError}
              searchCenter={searchCenter}
              userLocation={userLocation}
              radiusKm={radiusKm}
              onRadiusChange={setRadiusKm}
              routeTarget={routeTarget}
              onClearRoute={() => setRouteTarget(null)}
              onGetDirections={handleGetDirections}
              onPlacesFound={handlePlacesFound}
              onPlacesStatusChange={handlePlacesStatusChange}
              onCategoryFilterChange={(categoryId) =>
                handleCategoryPick(categoryId, false)
              }
              onClearEmergencyIssue={() =>
                setActiveQuery((prev) => ({ ...prev, emergencyIssueId: null }))
              }
              onResetFilters={handleResetFilters}
              onOpenGarageDetail={(garage) =>
                setModal({ type: 'garage-detail', garage })
              }
              onSaveGarage={(garage) => void handleSaveGarage(garage)}
              savedKeys={savedKeys}
              searchRefreshNonce={searchRefreshNonce}
              onOpenOwnerRegister={() => openRegistrationPage('owner')}
            />

            <VehicleCategories
              activeCategory={selectedCategory}
              onSelectCategory={(categoryId) => handleCategoryPick(categoryId, true)}
            />

            <HowItWorks />

            <RoadsideAssistance
              onRequestMechanic={() => setModal({ type: 'emergency' })}
            />

            <OwnerRegistrationSection
              onOpenRegister={openRegistrationPage}
            />

            <WhyGarageFinder />

            <ContactSection />
          </>
        )}
      </main>

      <Footer
        onNavigate={scrollToSection}
        onOpenLegal={(document) => setModal({ type: 'legal', document })}
        onOpenRegister={openRegistrationPage}
      />

      <Modals
        modal={modal}
        mapsConfigured={mapsConfigured}
        onClose={() => setModal({ type: 'none' })}
        userLocation={userLocation}
        onGetDirections={handleGetDirections}
        onSaveGarage={(garage) => void handleSaveGarage(garage)}
        onEmergencySearch={(issueId) => void handleEmergencySearch(issueId)}
        onSwitchToRoadside={(issueLabel) =>
          setModal({ type: 'roadside', initialIssueLabel: issueLabel })
        }
        savedKeys={savedKeys}
      />
    </div>
  );
}
