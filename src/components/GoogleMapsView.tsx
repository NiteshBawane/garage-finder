import { useEffect, useRef, useState } from 'react';
import {
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import {
  Bookmark,
  ExternalLink,
  Loader2,
  MapPin,
  Navigation,
  Star,
  X,
} from 'lucide-react';
import { getEmergencyIssueById, type EmergencyIssueId } from '../data/emergencyIssues';
import { extractLocalityFromAddress, formatDistanceKm } from '../lib/geo';
import type { RouteTarget, UnifiedGarageItem } from '../types/garage';

const CHANDRAPUR_CENTER = { lat: 19.9615, lng: 79.2961 };

function isQuotaError(err: unknown): boolean {
  const msg = String(err ?? '');
  return (
    msg.includes('RESOURCE_EXHAUSTED') ||
    msg.includes('OVER_QUERY_LIMIT') ||
    msg.includes('QuotaExceededError') ||
    msg.includes('429')
  );
}

interface RouteSummary {
  distanceMeters: number;
  durationMillis: number;
  isEstimated?: boolean;
  steps?: string[];
}

interface RouteLayerProps {
  originLat: number;
  originLng: number;
  destLat: number;
  destLng: number;
  onSummaryChange: (summary: RouteSummary | null, error: string | null, loading: boolean) => void;
}

function RouteLayer({
  originLat,
  originLng,
  destLat,
  destLng,
  onSummaryChange,
}: RouteLayerProps) {
  const map = useMap();
  const routesLib = useMapsLibrary('routes');
  const polylinesRef = useRef<google.maps.Polyline[]>([]);
  const lastKeyRef = useRef<string | null>(null);
  const callbackRef = useRef(onSummaryChange);

  useEffect(() => {
    callbackRef.current = onSummaryChange;
  });

  const requestKey = `${originLat.toFixed(5)},${originLng.toFixed(5)}->${destLat.toFixed(5)},${destLng.toFixed(5)}`;

  useEffect(() => {
    if (!map || !routesLib) return;
    if (lastKeyRef.current === requestKey) return;

    let cancelled = false;
    lastKeyRef.current = requestKey;

    polylinesRef.current.forEach((p) => p.setMap(null));
    polylinesRef.current = [];
    callbackRef.current(null, null, true);

    routesLib.Route.computeRoutes({
      origin: { lat: originLat, lng: originLng },
      destination: { lat: destLat, lng: destLng },
      travelMode: 'DRIVING',
      fields: ['path', 'distanceMeters', 'durationMillis', 'viewport', 'legs'],
    })
      .then(({ routes }) => {
        if (cancelled) return;
        const primaryRoute = routes?.[0];
        if (!primaryRoute) {
          callbackRef.current(null, 'No driving route found between these points.', false);
          return;
        }
        const created = primaryRoute.createPolylines();
        created.forEach((poly: google.maps.Polyline) => {
          poly.setOptions({
            strokeColor: '#168B66',
            strokeWeight: 6,
            strokeOpacity: 0.92,
          });
          poly.setMap(map);
        });
        polylinesRef.current = created;

        if (primaryRoute.viewport) {
          map.fitBounds(primaryRoute.viewport, 60);
        }

        const rawSteps = primaryRoute.legs?.[0]?.steps ?? [];
        const stepLabels = rawSteps
          .map((s) => (s as { instructions?: string }).instructions)
          .filter((txt): txt is string => typeof txt === 'string' && txt.trim().length > 0)
          .slice(0, 4);

        callbackRef.current(
          {
            distanceMeters: primaryRoute.distanceMeters ?? 0,
            durationMillis: primaryRoute.durationMillis ?? 0,
            isEstimated: false,
            steps: stepLabels,
          },
          null,
          false
        );
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Route.computeRoutes failed:', err);
        callbackRef.current(
          null,
          'Unable to calculate route right now. You can still open turn-by-turn directions in Google Maps.',
          false
        );
      });

    return () => {
      cancelled = true;
    };
  }, [map, routesLib, originLat, originLng, destLat, destLng, requestKey]);

  useEffect(() => {
    return () => {
      polylinesRef.current.forEach((p) => p.setMap(null));
      polylinesRef.current = [];
    };
  }, []);

  return null;
}

interface GarageMarkerProps {
  garage: UnifiedGarageItem;
  isSelected: boolean;
  onSelect: (garage: UnifiedGarageItem) => void;
  onClose: () => void;
  onGetDirections: (garage: UnifiedGarageItem) => void;
  onSaveGarage?: (garage: UnifiedGarageItem) => void;
  isSaved?: boolean;
}

function GarageMarker({
  garage,
  isSelected,
  onSelect,
  onClose,
  onGetDirections,
  onSaveGarage,
  isSaved,
}: GarageMarkerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();

  if (garage.latitude == null || garage.longitude == null) return null;

  const isRegistered = garage.source === 'registered';
  const pinBg = isSelected ? '#168B66' : isRegistered ? '#0F6E50' : '#102A43';
  const pinBorder = isSelected ? '#0A1B2C' : '#FFFFFF';
  const distanceLabel = formatDistanceKm(garage.distanceKm);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={{ lat: garage.latitude, lng: garage.longitude }}
        title={garage.name}
        zIndex={isSelected ? 40 : isRegistered ? 20 : 10}
        onClick={() => onSelect(garage)}
      >
        <Pin background={pinBg} borderColor={pinBorder} glyphColor="#FFFFFF" scale={isSelected ? 1.2 : 1.0} />
      </AdvancedMarker>

      {isSelected && marker && (
        <InfoWindow anchor={marker} maxWidth={280} onCloseClick={onClose}>
          <div className="space-y-2 p-1 text-[#102A43]">
            <div>
              <p className="text-[11px] font-semibold text-[#0F6E50]">
                {garage.isDemo
                  ? 'Sample Listing'
                  : isRegistered
                    ? 'Registered Garage'
                    : 'Google Maps Result'}
                {distanceLabel ? ` · ${distanceLabel}` : ''}
              </p>
              <h3 className="font-display text-sm font-bold leading-snug">{garage.name}</h3>
              <p className="mt-0.5 text-xs text-slate-600">{garage.address || garage.locality}</p>
            </div>

            {typeof garage.rating === 'number' && (
              <p className="flex items-center gap-1 text-xs font-medium text-slate-700">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" aria-hidden="true" />
                <span className="tabular-nums">{garage.rating.toFixed(1)}</span>
                {typeof garage.userRatingCount === 'number' && (
                  <span className="text-slate-500 tabular-nums">
                    ({garage.userRatingCount} reviews)
                  </span>
                )}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => onGetDirections(garage)}
                className="inline-flex items-center gap-1 rounded-md bg-[#168B66] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F6E50]"
              >
                <Navigation className="h-3 w-3" aria-hidden="true" />
                <span>Directions</span>
              </button>
              {onSaveGarage && (
                <button
                  type="button"
                  onClick={() => onSaveGarage(garage)}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#102A43] hover:bg-slate-50"
                >
                  <Bookmark
                    className={`h-3 w-3 ${isSaved ? 'fill-[#168B66] text-[#168B66]' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isSaved ? 'Saved' : 'Save'}</span>
                </button>
              )}
              {garage.googleMapsUri && (
                <a
                  href={garage.googleMapsUri}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-1.5 py-1 text-xs font-medium text-[#102A43] underline hover:text-[#168B66]"
                >
                  <span>Maps</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

interface PlacesNearbyLoaderProps {
  queryText: string;
  centerLat: number;
  centerLng: number;
  vehicleCategory: string;
  emergencyIssueId?: EmergencyIssueId | null;
  radiusKm?: number;
  refreshNonce?: number;
  onPlacesFound: (items: UnifiedGarageItem[]) => void;
  onStatusChange: (loading: boolean, error: string | null) => void;
}

function PlacesNearbyLoader({
  queryText,
  centerLat,
  centerLng,
  vehicleCategory,
  emergencyIssueId = null,
  radiusKm = 20,
  refreshNonce = 0,
  onPlacesFound,
  onStatusChange,
}: PlacesNearbyLoaderProps) {
  const placesLib = useMapsLibrary('places');
  const lastSearchKeyRef = useRef<string | null>(null);
  const onFoundRef = useRef(onPlacesFound);
  const onStatusRef = useRef(onStatusChange);

  useEffect(() => {
    onFoundRef.current = onPlacesFound;
    onStatusRef.current = onStatusChange;
  });

  const effectiveRadiusMeters = Math.min(50000, Math.max(1000, Math.round(radiusKm * 1000)));
  const searchKey = `${queryText.trim().toLowerCase()}|${centerLat.toFixed(3)},${centerLng.toFixed(3)}|${vehicleCategory}|${emergencyIssueId ?? ''}|${effectiveRadiusMeters}|${refreshNonce}`;

  useEffect(() => {
    if (!placesLib) return;
    if (lastSearchKeyRef.current === searchKey) return;

    let cancelled = false;
    lastSearchKeyRef.current = searchKey;
    onStatusRef.current(true, null);

    const emergencyIssue = getEmergencyIssueById(emergencyIssueId);
    const categoryPhrase = emergencyIssue
      ? emergencyIssue.placesQuery
      : vehicleCategory === 'two-wheeler'
        ? 'bike scooter repair garage'
        : vehicleCategory === 'truck'
          ? 'truck repair garage workshop'
          : vehicleCategory === 'bus'
            ? 'bus mechanic workshop'
            : vehicleCategory === 'commercial'
              ? 'commercial vehicle repair garage'
              : vehicleCategory === 'suv'
                ? 'SUV car repair garage'
                : vehicleCategory === 'car'
                  ? 'car repair garage workshop'
                  : 'vehicle garage auto repair workshop';

    const trimmedQuery = queryText.trim();
    const isCurrentLocation = trimmedQuery.toLowerCase().includes('current location');
    const textQuery =
      trimmedQuery && !isCurrentLocation
        ? `${categoryPhrase} in ${trimmedQuery}`
        : categoryPhrase;

    placesLib.Place.searchByText({
      textQuery,
      fields: [
        'id',
        'displayName',
        'formattedAddress',
        'location',
        'rating',
        'userRatingCount',
        'googleMapsURI',
        'nationalPhoneNumber',
      ],
      locationBias: {
        center: { lat: centerLat, lng: centerLng },
        radius: effectiveRadiusMeters,
      },
      maxResultCount: 12,
      language: 'en',
      region: 'IN',
    })
      .then(({ places }) => {
        if (cancelled) return;
        const mapped: UnifiedGarageItem[] = (places ?? [])
          .filter((p) => Boolean(p.location))
          .map((p) => {
            const formatted = p.formattedAddress ?? (isCurrentLocation ? 'Near your location' : trimmedQuery || 'Nearby area');
            return {
              id: `place:${p.id}`,
              source: 'google_places',
              placeId: p.id ?? null,
              name: p.displayName ?? 'Auto Workshop',
              locality: extractLocalityFromAddress(formatted, isCurrentLocation ? 'Near your location' : trimmedQuery || 'Nearby area'),
              address: formatted,
              city: '',
              state: '',
              phone: p.nationalPhoneNumber ?? undefined,
              vehicleCategories:
                vehicleCategory !== 'all'
                  ? [vehicleCategory as UnifiedGarageItem['vehicleCategories'][number]]
                  : ['two-wheeler', 'car', 'suv'],
              services: ['Listed via Google Maps Places'],
              roadsideAvailable: false,
              latitude: p.location ? p.location.lat() : null,
              longitude: p.location ? p.location.lng() : null,
              rating: p.rating ?? null,
              userRatingCount: p.userRatingCount ?? null,
              googleMapsUri: p.googleMapsURI ?? null,
            };
          });

        onFoundRef.current(mapped);
        onStatusRef.current(false, null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (isQuotaError(err)) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        console.error('Place.searchByText failed:', err);
        onFoundRef.current([]);
        onStatusRef.current(false, 'Live Google Maps search is temporarily unavailable.');
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, searchKey, queryText, centerLat, centerLng, vehicleCategory, effectiveRadiusMeters]);

  return null;
}

function MapCameraSync({ centerLat, centerLng }: { centerLat: number; centerLng: number }) {
  const map = useMap();
  const prevKeyRef = useRef('');
  const key = `${centerLat.toFixed(4)},${centerLng.toFixed(4)}`;

  useEffect(() => {
    if (!map || prevKeyRef.current === key) return;
    prevKeyRef.current = key;
    map.panTo({ lat: centerLat, lng: centerLng });
  }, [map, key, centerLat, centerLng]);

  return null;
}

interface GoogleMapsViewProps {
  garages: UnifiedGarageItem[];
  selectedGarageId: string | null;
  onSelectGarage: (garage: UnifiedGarageItem | null) => void;
  searchCenter: { lat: number; lng: number };
  userLocation?: { lat: number; lng: number } | null;
  routeTarget: RouteTarget | null;
  onClearRoute: () => void;
  onGetDirections: (garage: UnifiedGarageItem) => void;
  onSaveGarage?: (garage: UnifiedGarageItem) => void;
  savedKeys?: string[];
  enableLivePlacesSearch?: boolean;
  searchQueryText?: string;
  vehicleCategory?: string;
  emergencyIssueId?: EmergencyIssueId | null;
  radiusKm?: number;
  searchRefreshNonce?: number;
  onPlacesFound?: (items: UnifiedGarageItem[]) => void;
  onPlacesStatusChange?: (loading: boolean, error: string | null) => void;
}

export function GoogleMapsView({
  garages,
  selectedGarageId,
  onSelectGarage,
  searchCenter,
  userLocation,
  routeTarget,
  onClearRoute,
  onGetDirections,
  onSaveGarage,
  savedKeys = [],
  enableLivePlacesSearch = false,
  searchQueryText = 'Chandrapur',
  vehicleCategory = 'all',
  emergencyIssueId = null,
  radiusKm = 20,
  searchRefreshNonce = 0,
  onPlacesFound,
  onPlacesStatusChange,
}: GoogleMapsViewProps) {
  const [routeSummary, setRouteSummary] = useState<RouteSummary | null>(null);
  const [routeError, setRouteError] = useState<string | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);

  const originLat = userLocation?.lat ?? searchCenter.lat;
  const originLng = userLocation?.lng ?? searchCenter.lng;

  // Omit origin when GPS isn't captured so Google Maps automatically picks "Your location"
  const googleMapsExternalDirections = routeTarget
    ? userLocation
      ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${routeTarget.lat},${routeTarget.lng}&travelmode=driving`
      : `https://www.google.com/maps/dir/?api=1&destination=${routeTarget.lat},${routeTarget.lng}&travelmode=driving`
    : null;

  return (
    <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-[#F2F6FA] px-4 py-3 text-xs">
        <div className="flex items-center gap-2 font-medium text-[#102A43]">
          <MapPin className="h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
          <span>Live Google Maps · Search &amp; Driving Directions</span>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#0F6E50]" />
            <span>Registered</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[#102A43]" />
            <span>Google Places</span>
          </span>
        </div>
      </div>

      <div className="relative h-[340px] w-full sm:h-[440px] lg:h-[480px]">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={CHANDRAPUR_CENTER}
          defaultZoom={13}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <MapCameraSync centerLat={searchCenter.lat} centerLng={searchCenter.lng} />

          {enableLivePlacesSearch && onPlacesFound && onPlacesStatusChange && (
            <PlacesNearbyLoader
              queryText={searchQueryText}
              centerLat={searchCenter.lat}
              centerLng={searchCenter.lng}
              vehicleCategory={vehicleCategory}
              emergencyIssueId={emergencyIssueId}
              radiusKm={radiusKm}
              refreshNonce={searchRefreshNonce}
              onPlacesFound={onPlacesFound}
              onStatusChange={onPlacesStatusChange}
            />
          )}

          {userLocation && (
            <AdvancedMarker position={userLocation} title="Your location" zIndex={50}>
              <div className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-white bg-sky-600 shadow-md">
                <div className="h-2 w-2 rounded-full bg-white" />
              </div>
            </AdvancedMarker>
          )}

          {garages.map((garage) => (
            <GarageMarker
              key={garage.id}
              garage={garage}
              isSelected={selectedGarageId === garage.id}
              onSelect={(picked) => onSelectGarage(picked)}
              onClose={() => onSelectGarage(null)}
              onGetDirections={onGetDirections}
              onSaveGarage={onSaveGarage}
              isSaved={savedKeys.includes(garage.id)}
            />
          ))}

          {routeTarget && (
            <RouteLayer
              originLat={originLat}
              originLng={originLng}
              destLat={routeTarget.lat}
              destLng={routeTarget.lng}
              onSummaryChange={(summary, error, loading) => {
                setRouteSummary(summary);
                setRouteError(error);
                setRouteLoading(loading);
              }}
            />
          )}
        </GoogleMap>

        {routeTarget && (
          <div className="absolute right-2.5 bottom-2.5 left-2.5 z-20 max-h-[60%] overflow-y-auto rounded-xl border border-slate-200 bg-white/95 p-3 shadow-lg backdrop-blur-sm sm:right-3 sm:bottom-3 sm:left-3 sm:p-3.5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-semibold text-[#0F6E50]">
                  {userLocation ? 'Driving Route · From your current location' : 'Driving Route · From selected area'}
                </p>
                <p className="truncate font-display text-sm font-bold text-[#102A43]">
                  {routeTarget.name}
                </p>
                {routeLoading && (
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-600">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#168B66]" aria-hidden="true" />
                    <span>Calculating route…</span>
                  </p>
                )}
                {!routeLoading && routeError && (
                  <p className="mt-1 text-xs text-amber-800">{routeError}</p>
                )}
                {!routeLoading && routeSummary && (
                  <>
                    <p className="mt-1 font-mono text-xs text-slate-700 tabular-nums">
                      {(routeSummary.distanceMeters / 1000).toFixed(1)} km · ~
                      {Math.max(1, Math.round(routeSummary.durationMillis / 60000))} min drive
                      {routeSummary.isEstimated ? ' (estimated)' : ' (live route)'}
                    </p>
                    {routeSummary.steps && routeSummary.steps.length > 0 && (
                      <ol className="mt-2 space-y-1 border-t border-slate-100 pt-2 text-[11px] text-slate-600">
                        {routeSummary.steps.map((step, idx) => (
                          <li key={idx} className="flex gap-1.5 leading-snug">
                            <span className="font-mono font-semibold text-[#0F6E50]">{idx + 1}.</span>
                            <span>{step}</span>
                          </li>
                        ))}
                      </ol>
                    )}
                  </>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setRouteSummary(null);
                  setRouteError(null);
                  onClearRoute();
                }}
                aria-label="Clear route"
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#102A43]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            {googleMapsExternalDirections && (
              <a
                href={googleMapsExternalDirections}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg bg-[#102A43] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#193B5C]"
              >
                <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Turn-by-Turn in Google Maps</span>
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Interactive Google Map pin picker used on the Garage Owner Registration page. */
export function MapPinPicker({
  lat,
  lng,
  onChange,
}: {
  lat: number | null;
  lng: number | null;
  onChange: (nextLat: number, nextLng: number) => void;
}) {
  const position = lat != null && lng != null ? { lat, lng } : CHANDRAPUR_CENTER;
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200">
      <div className="h-[240px] w-full">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={position}
          defaultZoom={13}
          gestureHandling="greedy"
          mapTypeControl={false}
          streetViewControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
          onClick={(event) => {
            const clicked = event.detail.latLng;
            if (clicked) {
              onChange(clicked.lat, clicked.lng);
            }
          }}
        >
          <MapCameraSync centerLat={position.lat} centerLng={position.lng} />
          {lat != null && lng != null && (
            <AdvancedMarker position={{ lat, lng }} title="Selected garage location">
              <Pin background="#168B66" borderColor="#102A43" glyphColor="#FFFFFF" />
            </AdvancedMarker>
          )}
        </GoogleMap>
      </div>
      <div className="bg-[#F2F6FA] px-3.5 py-2 text-xs text-slate-600">
        {lat != null && lng != null ? (
          <span className="font-mono tabular-nums text-[#102A43]">
            Selected pin: {lat.toFixed(5)}° N, {lng.toFixed(5)}° E
          </span>
        ) : (
          <span>Click anywhere on the map to pin your exact workshop location.</span>
        )}
      </div>
    </div>
  );
}

/** Compact interactive Google Map preview shown inside the Garage Detail modal. */
export function GarageMiniMap({
  lat,
  lng,
  name,
}: {
  lat: number;
  lng: number;
  name: string;
}) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      <div className="h-[190px] w-full sm:h-[210px]">
        <GoogleMap
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat, lng }}
          defaultZoom={15}
          gestureHandling="cooperative"
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={false}
          internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
          style={{ width: '100%', height: '100%' }}
        >
          <AdvancedMarker position={{ lat, lng }} title={name}>
            <Pin background="#168B66" borderColor="#102A43" glyphColor="#FFFFFF" />
          </AdvancedMarker>
        </GoogleMap>
      </div>
    </div>
  );
}

/**
 * Headless geocoding controller using Places API (New) `Place.searchByText`
 * (works on starter/demo keys without legacy Geocoding API billing).
 */
export function ManualGeocodeController({
  request,
  onResolved,
  onFailed,
}: {
  request: { text: string; nonce: number } | null;
  onResolved: (result: { lat: number; lng: number; label: string }) => void;
  onFailed: (text: string) => void;
}) {
  const placesLib = useMapsLibrary('places');
  const lastNonceRef = useRef<number | null>(null);
  const onResolvedRef = useRef(onResolved);
  const onFailedRef = useRef(onFailed);

  useEffect(() => {
    onResolvedRef.current = onResolved;
    onFailedRef.current = onFailed;
  });

  useEffect(() => {
    if (!placesLib || !request || !request.text.trim()) return;
    if (lastNonceRef.current === request.nonce) return;

    let cancelled = false;
    lastNonceRef.current = request.nonce;

    placesLib.Place.searchByText({
      textQuery: request.text,
      fields: ['displayName', 'location'],
      maxResultCount: 1,
      language: 'en',
      region: 'IN',
    })
      .then(({ places }) => {
        if (cancelled) return;
        const first = places?.[0];
        if (first?.location) {
          onResolvedRef.current({
            lat: first.location.lat(),
            lng: first.location.lng(),
            label: first.displayName ?? request.text,
          });
        } else {
          onFailedRef.current(request.text);
        }
      })
      .catch(() => {
        if (cancelled) return;
        onFailedRef.current(request.text);
      });

    return () => {
      cancelled = true;
    };
  }, [placesLib, request]);

  return null;
}
