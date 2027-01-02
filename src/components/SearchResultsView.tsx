import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Bookmark,
  Clock,
  ExternalLink,
  Info,
  MapPin,
  Navigation,
  Phone,
  RotateCcw,
  SearchX,
  Star,
  X,
} from 'lucide-react';
import { VEHICLE_CATEGORIES } from '../data/demoGarages';
import { getEmergencyIssueById } from '../data/emergencyIssues';
import { calculateDistanceKm, formatDistanceKm } from '../lib/geo';
import type {
  RouteTarget,
  SearchQuery,
  UnifiedGarageItem,
  VehicleCategoryId,
} from '../types/garage';
import { GoogleMapsView } from './GoogleMapsView';

interface SearchResultsViewProps {
  mapsConfigured: boolean;
  query: SearchQuery;
  registeredGarages: UnifiedGarageItem[];
  googlePlacesGarages: UnifiedGarageItem[];
  isLoadingDb: boolean;
  isLoadingPlaces: boolean;
  usingDemoFallback: boolean;
  dbError: string | null;
  placesError: string | null;
  searchCenter: { lat: number; lng: number };
  userLocation: { lat: number; lng: number } | null;
  radiusKm: number | null;
  onRadiusChange: (radiusKm: number | null) => void;
  routeTarget: RouteTarget | null;
  onClearRoute: () => void;
  onGetDirections: (garage: UnifiedGarageItem) => void;
  onPlacesFound: (items: UnifiedGarageItem[]) => void;
  onPlacesStatusChange: (loading: boolean, error: string | null) => void;
  onCategoryFilterChange: (category: VehicleCategoryId) => void;
  onClearEmergencyIssue?: () => void;
  onResetFilters: () => void;
  onOpenGarageDetail: (garage: UnifiedGarageItem) => void;
  onSaveGarage: (garage: UnifiedGarageItem) => void;
  savedKeys: string[];
  searchRefreshNonce?: number;
  onOpenOwnerRegister: () => void;
}

const CATEGORY_LABELS: Record<string, string> = {};
for (const c of VEHICLE_CATEGORIES) {
  CATEGORY_LABELS[c.id] = c.shortLabel;
}

export function SearchResultsView({
  mapsConfigured,
  query,
  registeredGarages,
  googlePlacesGarages,
  isLoadingDb,
  isLoadingPlaces,
  usingDemoFallback,
  dbError,
  placesError,
  searchCenter,
  userLocation,
  radiusKm,
  onRadiusChange,
  routeTarget,
  onClearRoute,
  onGetDirections,
  onPlacesFound,
  onPlacesStatusChange,
  onCategoryFilterChange,
  onClearEmergencyIssue,
  onResetFilters,
  onOpenGarageDetail,
  onSaveGarage,
  savedKeys,
  searchRefreshNonce = 0,
  onOpenOwnerRegister,
}: SearchResultsViewProps) {
  const [selectedGarageId, setSelectedGarageId] = useState<string | null>(null);
  const [sourceFilter, setSourceFilter] = useState<'all' | 'registered' | 'google_places'>('all');

  const distanceOrigin = userLocation ?? searchCenter;

  const combinedGarages = useMemo(() => {
    const placesByPlaceId = new Map<string, UnifiedGarageItem>();
    for (const p of googlePlacesGarages) {
      if (p.placeId) placesByPlaceId.set(p.placeId, p);
    }

    const usedPlaceIds = new Set<string>();
    const mergedRegistered = registeredGarages.map((g) => {
      if (g.placeId && placesByPlaceId.has(g.placeId)) {
        usedPlaceIds.add(g.placeId);
        const match = placesByPlaceId.get(g.placeId)!;
        return {
          ...g,
          rating: g.rating ?? match.rating,
          userRatingCount: g.userRatingCount ?? match.userRatingCount,
          googleMapsUri: g.googleMapsUri ?? match.googleMapsUri,
        };
      }
      return g;
    });

    const dedupedPlaces = googlePlacesGarages.filter(
      (p) => !p.placeId || !usedPlaceIds.has(p.placeId)
    );

    const baseList =
      sourceFilter === 'registered'
        ? mergedRegistered
        : sourceFilter === 'google_places'
          ? dedupedPlaces
          : [...mergedRegistered, ...dedupedPlaces];

    const withDistances = baseList.map((g) => {
      const distanceKm =
        g.latitude != null && g.longitude != null
          ? calculateDistanceKm(distanceOrigin.lat, distanceOrigin.lng, g.latitude, g.longitude)
          : g.distanceKm ?? null;
      return { ...g, distanceKm };
    });

    const radiusFiltered =
      radiusKm !== null
        ? withDistances.filter((g) => g.distanceKm === null || g.distanceKm <= radiusKm)
        : withDistances;

    return radiusFiltered.sort((a, b) => {
      if (a.distanceKm != null && b.distanceKm != null) {
        if (Math.abs(a.distanceKm - b.distanceKm) > 0.05) {
          return a.distanceKm - b.distanceKm;
        }
      } else if (a.distanceKm != null) {
        return -1;
      } else if (b.distanceKm != null) {
        return 1;
      }
      if (a.source !== b.source) return a.source === 'registered' ? -1 : 1;
      return (b.rating ?? 0) - (a.rating ?? 0);
    });
  }, [registeredGarages, googlePlacesGarages, sourceFilter, distanceOrigin.lat, distanceOrigin.lng, radiusKm]);

  useEffect(() => {
    if (selectedGarageId && !combinedGarages.some((g) => g.id === selectedGarageId)) {
      setSelectedGarageId(null);
    }
  }, [combinedGarages, selectedGarageId]);

  const activeCategoryLabel =
    query.vehicleCategory === 'all'
      ? 'All vehicles'
      : CATEGORY_LABELS[query.vehicleCategory] ?? query.vehicleCategory;

  const activeEmergencyIssue = getEmergencyIssueById(query.emergencyIssueId);

  const isLoadingAny = isLoadingDb || isLoadingPlaces;

  return (
    <section
      id="find-garage"
      aria-label="Nearby garage search results"
      className="overflow-x-clip border-b border-slate-200 bg-[#F8FAFC] py-12 sm:py-18"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-sm font-semibold text-[#0F6E50]">
              Live directory · Registered workshops &amp; Google Maps results
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#102A43] sm:text-4xl">
              Nearby Garage Results
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Location: <strong className="font-semibold text-[#102A43]">{query.location || 'Chandrapur'}</strong>
              <span aria-hidden="true"> · </span>
              <span>{activeCategoryLabel}</span>
              <span aria-hidden="true"> · </span>
              <span className="font-mono text-xs tabular-nums">
                {isLoadingAny
                  ? 'Searching…'
                  : (() => {
                      const regCount = combinedGarages.filter((g) => g.source === 'registered').length;
                      const placeCount = combinedGarages.filter((g) => g.source === 'google_places').length;
                      const label = combinedGarages.length === 1 ? 'garage' : 'garages';
                      return `${combinedGarages.length} ${label} (${regCount} ${usingDemoFallback ? 'sample' : 'registered'} · ${placeCount} Google Maps)`;
                    })()}
              </span>
            </p>
            {activeEmergencyIssue && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-red-200 bg-red-50 px-3 py-1 text-xs font-semibold text-red-800">
                  <span>Emergency: {activeEmergencyIssue.label}</span>
                  {onClearEmergencyIssue && (
                    <button
                      type="button"
                      onClick={onClearEmergencyIssue}
                      aria-label="Clear emergency issue filter"
                      className="rounded-full p-0.5 text-red-700 hover:bg-red-100"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-lg bg-slate-200/70 p-1 text-xs font-medium">
              <button
                type="button"
                onClick={() => {
                  setSelectedGarageId(null);
                  setSourceFilter('all');
                }}
                className={`min-h-[34px] rounded-md px-3 transition-colors ${
                  sourceFilter === 'all' ? 'bg-white text-[#102A43] shadow-sm' : 'text-slate-600'
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedGarageId(null);
                  setSourceFilter('registered');
                }}
                className={`min-h-[34px] rounded-md px-3 transition-colors ${
                  sourceFilter === 'registered' ? 'bg-white text-[#102A43] shadow-sm' : 'text-slate-600'
                }`}
              >
                {usingDemoFallback ? 'Sample' : 'Registered'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedGarageId(null);
                  setSourceFilter('google_places');
                }}
                className={`min-h-[34px] rounded-md px-3 transition-colors ${
                  sourceFilter === 'google_places' ? 'bg-white text-[#102A43] shadow-sm' : 'text-slate-600'
                }`}
              >
                Google Maps
              </button>
            </div>

            <label className="sr-only" htmlFor="radius-filter-select">
              Search radius
            </label>
            <select
              id="radius-filter-select"
              value={radiusKm === null ? 'all' : String(radiusKm)}
              onChange={(e) => {
                const val = e.target.value;
                onRadiusChange(val === 'all' ? null : Number(val));
              }}
              className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-[#102A43] transition-colors hover:bg-slate-50 focus:border-[#168B66] focus:outline-none"
            >
              <option value="all">Any distance</option>
              <option value="2">Within 2 km</option>
              <option value="5">Within 5 km</option>
              <option value="10">Within 10 km</option>
              <option value="25">Within 25 km</option>
            </select>

            <button
              type="button"
              onClick={() => {
                setSelectedGarageId(null);
                setSourceFilter('all');
                onResetFilters();
              }}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#102A43] transition-colors hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          </div>
        </div>

        {/* Interactive Vehicle Category Filter Bar */}
        <div
          role="tablist"
          aria-label="Filter garage results by vehicle category"
          className="mt-6 flex flex-wrap items-center gap-1.5 rounded-xl bg-slate-200/70 p-1.5"
        >
          <button
            type="button"
            role="tab"
            aria-selected={query.vehicleCategory === 'all'}
            onClick={() => {
              setSelectedGarageId(null);
              onCategoryFilterChange('all');
            }}
            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors ${
              query.vehicleCategory === 'all'
                ? 'bg-white text-[#102A43] shadow-sm'
                : 'text-slate-600 hover:text-[#102A43]'
            }`}
          >
            All
          </button>
          {VEHICLE_CATEGORIES.map((category) => {
            const isActive = query.vehicleCategory === category.id;
            return (
              <button
                key={category.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setSelectedGarageId(null);
                  onCategoryFilterChange(category.id);
                }}
                className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-[#102A43] shadow-sm'
                    : 'text-slate-600 hover:text-[#102A43]'
                }`}
              >
                {category.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Error / fallback notices */}
        {(usingDemoFallback || dbError || placesError) && (
          <div className="mt-5 space-y-2">
            {usingDemoFallback && (
              <div role="status" className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-[#F0FAF6] px-4 py-3 text-sm text-[#0F6E50]">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#168B66]" aria-hidden="true" />
                <span>
                  Showing sample Chandrapur garage listings because PostgreSQL isn&apos;t connected yet. Once your database is configured in <code className="font-mono text-xs">.env</code>, live registered workshops will appear automatically.
                </span>
              </div>
            )}
            {dbError && (
              <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" aria-hidden="true" />
                <span>{dbError}</span>
              </div>
            )}
            {placesError && (
              <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
                <span>{placesError}</span>
              </div>
            )}
          </div>
        )}

        {/* Main split: Cards + Live Google Map (Map shown FIRST on mobile) */}
        <div className="mt-8 grid items-start gap-6 lg:grid-cols-12">
          <div className="order-2 min-w-0 space-y-4 lg:order-1 lg:col-span-6">
            {isLoadingAny && combinedGarages.length === 0 && (
              <div className="space-y-4" aria-busy="true">
                {[1, 2, 3].map((item) => (
                  <div key={item} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
                    <div className="h-3 w-32 rounded bg-slate-200" />
                    <div className="mt-3 h-5 w-3/4 rounded bg-slate-200" />
                    <div className="mt-2 h-4 w-1/2 rounded bg-slate-100" />
                  </div>
                ))}
              </div>
            )}

            {!isLoadingAny && combinedGarages.length === 0 && (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F2F6FA] text-[#102A43]">
                  <SearchX className="h-6 w-6" aria-hidden="true" />
                </div>
                <h3 className="mt-4 font-display text-lg font-semibold text-[#102A43]">
                  No garages matched this filter yet
                </h3>
                <p className="mt-1.5 max-w-sm text-sm text-slate-600">
                  Own a workshop in Chandrapur? Register it in seconds so drivers can find and route directly to you.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    onClick={onOpenOwnerRegister}
                    className="min-h-[42px] rounded-lg bg-[#168B66] px-4 text-sm font-semibold text-white hover:bg-[#0F6E50]"
                  >
                    Register Your Garage
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedGarageId(null);
                      setSourceFilter('all');
                      onResetFilters();
                    }}
                    className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-[#102A43] hover:bg-slate-50"
                  >
                    Reset Filters
                  </button>
                </div>
              </div>
            )}

            {combinedGarages.map((garage) => {
              const isSelected = selectedGarageId === garage.id;
              const isSaved = savedKeys.includes(garage.id);
              const isRegistered = garage.source === 'registered';
              return (
                <article
                  key={garage.id}
                  onMouseEnter={() => setSelectedGarageId(garage.id)}
                  className={`min-w-0 overflow-hidden rounded-2xl border bg-white p-4 transition-colors duration-150 sm:p-5 ${
                    isSelected
                      ? 'border-[#168B66] bg-[#F0FAF6]/40'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-medium text-[#0F6E50]">
                        {garage.isDemo
                          ? 'Sample Listing'
                          : isRegistered
                            ? 'Registered Garage'
                            : 'Google Maps Place'}
                        {garage.roadsideAvailable ? ' · Roadside help available' : ''}
                      </p>
                      <h3 className="mt-1 break-words font-display text-lg font-semibold leading-snug text-[#102A43]">
                        {garage.name}
                      </h3>
                      <p className="mt-1 flex items-start gap-1.5 text-sm text-slate-600">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
                        <span className="min-w-0 break-words leading-snug">{garage.address || `${garage.locality}${garage.city ? `, ${garage.city}` : ''}`}</span>
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-1">
                      {formatDistanceKm(garage.distanceKm) && (
                        <span className="rounded-full bg-[#F0FAF6] px-2.5 py-0.5 font-mono text-xs font-semibold text-[#0F6E50] tabular-nums">
                          {formatDistanceKm(garage.distanceKm)}
                        </span>
                      )}
                      {typeof garage.rating === 'number' && (
                        <div className="flex items-center gap-1 text-sm font-semibold text-[#102A43]">
                          <Star className="h-4 w-4 fill-amber-400 text-amber-500" aria-hidden="true" />
                          <span className="tabular-nums">{garage.rating.toFixed(1)}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <p className="mt-2.5 text-xs text-slate-600">
                    <span className="font-semibold text-[#102A43]">Categories:</span>{' '}
                    {garage.vehicleCategories
                      .map((id) => CATEGORY_LABELS[id] ?? id)
                      .join(' · ')}
                  </p>

                  {garage.services.length > 0 && (
                    <p className="mt-1 text-sm text-slate-600">{garage.services.join(' · ')}</p>
                  )}

                  {(garage.phone || garage.hoursLabel) && (
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
                      {garage.phone && (
                        <a
                          href={`tel:${garage.phone.replace(/\s+/g, '')}`}
                          className="inline-flex items-center gap-1 font-mono text-[#102A43] hover:text-[#168B66]"
                        >
                          <Phone className="h-3.5 w-3.5 text-[#168B66]" aria-hidden="true" />
                          <span>{garage.phone}</span>
                        </a>
                      )}
                      {garage.hoursLabel && (
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                          <span>{garage.hoursLabel}</span>
                        </span>
                      )}
                    </div>
                  )}

                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    {garage.latitude != null && garage.longitude != null && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedGarageId(garage.id);
                          onGetDirections(garage);
                        }}
                        className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-[#168B66] px-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#0F6E50]"
                      >
                        <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Directions</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onSaveGarage(garage)}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 text-sm font-medium text-[#102A43] transition-colors hover:bg-slate-50"
                    >
                      <Bookmark
                        className={`h-3.5 w-3.5 ${isSaved ? 'fill-[#168B66] text-[#168B66]' : ''}`}
                        aria-hidden="true"
                      />
                      <span>{isSaved ? 'Saved' : 'Save'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedGarageId(null);
                        onOpenGarageDetail(garage);
                      }}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-2.5 text-sm font-medium text-[#102A43] transition-colors hover:bg-slate-100"
                    >
                      <span>Details</span>
                      <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </button>

                    {garage.googleMapsUri && (
                      <a
                        href={garage.googleMapsUri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 underline hover:text-[#102A43]"
                      >
                        <span>Google Maps</span>
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="order-1 min-w-0 lg:order-2 lg:sticky lg:top-20 lg:col-span-6">
            {mapsConfigured ? (
              <GoogleMapsView
                garages={combinedGarages}
                selectedGarageId={selectedGarageId}
                onSelectGarage={(g) => setSelectedGarageId(g ? g.id : null)}
                searchCenter={searchCenter}
                userLocation={userLocation}
                routeTarget={routeTarget}
                onClearRoute={onClearRoute}
                onGetDirections={onGetDirections}
                onSaveGarage={onSaveGarage}
                savedKeys={savedKeys}
                enableLivePlacesSearch
                searchQueryText={query.location}
                vehicleCategory={query.vehicleCategory}
                emergencyIssueId={query.emergencyIssueId ?? null}
                radiusKm={radiusKm ?? 20}
                searchRefreshNonce={searchRefreshNonce}
                onPlacesFound={onPlacesFound}
                onPlacesStatusChange={onPlacesStatusChange}
              />
            ) : (
              <div className="space-y-4">
                {routeTarget && (
                  <div className="rounded-2xl border border-[#168B66]/40 bg-white p-5 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#0F6E50]">
                          Estimated Route Preview (restart server to load live map)
                        </p>
                        <h3 className="mt-1 font-display text-lg font-bold text-[#102A43]">
                          {routeTarget.name}
                        </h3>
                        <p className="mt-0.5 text-sm text-slate-600">{routeTarget.address}</p>
                      </div>
                      <button
                        type="button"
                        onClick={onClearRoute}
                        aria-label="Clear route"
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#102A43]"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>

                    {(() => {
                      const straightKm = calculateDistanceKm(
                        distanceOrigin.lat,
                        distanceOrigin.lng,
                        routeTarget.lat,
                        routeTarget.lng
                      );
                      const estRoadKm = Math.max(0.2, straightKm * 1.25);
                      const estMinutes = Math.max(2, Math.round((estRoadKm / 26) * 60));
                      const gmapsUrl = userLocation
                        ? `https://www.google.com/maps/dir/?api=1&origin=${userLocation.lat},${userLocation.lng}&destination=${routeTarget.lat},${routeTarget.lng}&travelmode=driving`
                        : `https://www.google.com/maps/dir/?api=1&destination=${routeTarget.lat},${routeTarget.lng}&travelmode=driving`;
                      return (
                        <div className="mt-4 space-y-3">
                          <div className="flex flex-wrap gap-4 rounded-xl bg-[#F0FAF6] px-4 py-3 text-sm text-[#0F6E50]">
                            <span className="font-mono font-semibold tabular-nums">
                              ~{estRoadKm.toFixed(1)} km drive
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold tabular-nums">
                              ~{estMinutes} min ETA
                            </span>
                          </div>
                          <ol className="space-y-1.5 text-xs text-slate-600">
                            <li className="flex gap-2">
                              <span className="font-mono font-semibold text-[#0F6E50]">1.</span>
                              <span>
                                Start from your selected point ({distanceOrigin.lat.toFixed(4)}° N, {distanceOrigin.lng.toFixed(4)}° E).
                              </span>
                            </li>
                            <li className="flex gap-2">
                              <span className="font-mono font-semibold text-[#0F6E50]">2.</span>
                              <span>
                                Follow the main road corridor toward {routeTarget.address} (estimated route).
                              </span>
                            </li>
                            <li className="flex gap-2">
                              <span className="font-mono font-semibold text-[#0F6E50]">3.</span>
                              <span>
                                Arrive at {routeTarget.name} ({routeTarget.lat.toFixed(4)}° N, {routeTarget.lng.toFixed(4)}° E).
                              </span>
                            </li>
                          </ol>
                          <a
                            href={gmapsUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#168B66] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F6E50]"
                          >
                            <Navigation className="h-4 w-4" aria-hidden="true" />
                            <span>Open Turn-by-Turn in Google Maps</span>
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                          </a>
                        </div>
                      );
                    })()}
                  </div>
                )}

                <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
                  <MapPin className="mx-auto h-8 w-8 text-[#168B66]" aria-hidden="true" />
                  <h3 className="mt-3 font-display text-lg font-semibold text-[#102A43]">
                    Google Maps API key required
                  </h3>
                  <p className="mt-2 text-sm text-slate-600">
                    If you already added <code className="font-mono text-xs">VITE_GOOGLE_MAPS_API_KEY</code> to <code className="font-mono text-xs">.env</code>, restart <code className="font-mono text-xs">npm.cmd run dev</code> and refresh this page to enable the live interactive map.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
