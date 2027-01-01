import { auth, authFetch } from '../lib/firebase';
import type {
  AccountDashboardData,
  ContactDraft,
  RegisteredGarageRecord,
  SavedGarageRecord,
  UserVehicleRecord,
  VehicleCategoryId,
} from '../types/garage';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      typeof payload?.error === 'string'
        ? payload.error
        : 'Request failed. Please try again.';
    throw new Error(message);
  }
  return payload as T;
}

export interface FetchGaragesResult {
  garages: RegisteredGarageRecord[];
  isFallback: boolean;
}

export async function fetchRegisteredGarages(
  location: string,
  category: VehicleCategoryId,
  options?: { lat?: number | null; lng?: number | null; radiusKm?: number | null }
): Promise<FetchGaragesResult> {
  const params = new URLSearchParams();
  if (location.trim()) params.set('q', location.trim());
  if (category && category !== 'all') params.set('category', category);
  if (typeof options?.lat === 'number' && typeof options?.lng === 'number') {
    params.set('lat', String(options.lat));
    params.set('lng', String(options.lng));
  }
  if (typeof options?.radiusKm === 'number' && options.radiusKm > 0) {
    params.set('radiusKm', String(options.radiusKm));
  }
  const res = await fetch(`/api/garages?${params.toString()}`);
  const data = await parseJsonOrThrow<{
    garages: RegisteredGarageRecord[];
    fallback?: boolean;
  }>(res);
  return {
    garages: data.garages ?? [],
    isFallback: Boolean(data.fallback),
  };
}

export async function fetchAccountDashboard(): Promise<AccountDashboardData> {
  const res = await authFetch('/api/me');
  return parseJsonOrThrow<AccountDashboardData>(res);
}

export async function saveUserProfile(input: {
  fullName: string;
  role: 'user' | 'owner';
  phone: string;
  city: string;
  locality: string;
}) {
  const res = await authFetch('/api/me/profile', {
    method: 'PUT',
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<{ user: AccountDashboardData['user'] }>(res);
}

export async function registerGarageInDb(input: {
  name: string;
  locality: string;
  address: string;
  city: string;
  state: string;
  phone: string;
  hoursLabel: string;
  vehicleCategories: string[];
  services: string;
  description: string;
  roadsideAvailable: boolean;
  latitude: number | null;
  longitude: number | null;
  placeId: string | null;
}) {
  const res = await authFetch('/api/garages', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<{ garage: RegisteredGarageRecord }>(res);
}

export async function removeGarageFromDb(garageId: number) {
  const res = await authFetch(`/api/garages/${garageId}`, {
    method: 'DELETE',
  });
  return parseJsonOrThrow<{ deletedId: number }>(res);
}

export async function addVehicleInDb(input: {
  label: string;
  category: string;
  registrationHint: string;
  notes: string;
}) {
  const res = await authFetch('/api/me/vehicles', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<{ vehicle: UserVehicleRecord }>(res);
}

export async function removeVehicleFromDb(vehicleId: number) {
  const res = await authFetch(`/api/me/vehicles/${vehicleId}`, {
    method: 'DELETE',
  });
  return parseJsonOrThrow<{ deletedId: number }>(res);
}

export async function bookmarkGarageInDb(input: {
  externalKey: string;
  garageName: string;
  locality: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  source: 'registered' | 'google_places';
}) {
  const res = await authFetch('/api/me/saved-garages', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<{ savedGarage: SavedGarageRecord }>(res);
}

export async function removeBookmarkFromDb(bookmarkId: number) {
  const res = await authFetch(`/api/me/saved-garages/${bookmarkId}`, {
    method: 'DELETE',
  });
  return parseJsonOrThrow<{ deletedId: number }>(res);
}

export async function submitRoadsideRequestInDb(input: {
  vehicleType: string;
  issueType: string;
  locationText: string;
  contactPhone: string;
  latitude: number | null;
  longitude: number | null;
  notes: string;
}) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  await auth.authStateReady();
  if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch('/api/roadside-requests', {
    method: 'POST',
    headers,
    body: JSON.stringify(input),
  });
  return parseJsonOrThrow<{ request: { id: number; status: string } }>(res);
}

export async function submitContactInquiryInDb(draft: ContactDraft) {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  await auth.authStateReady();
  if (auth.currentUser) {
    const token = await auth.currentUser.getIdToken();
    headers['Authorization'] = `Bearer ${token}`;
  }
  const res = await fetch('/api/contact', {
    method: 'POST',
    headers,
    body: JSON.stringify(draft),
  });
  return parseJsonOrThrow<{ inquiry: { id: number } }>(res);
}
