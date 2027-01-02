export type VehicleCategoryId =
  | 'all'
  | 'two-wheeler'
  | 'car'
  | 'suv'
  | 'truck'
  | 'bus'
  | 'commercial';

export interface VehicleCategory {
  id: Exclude<VehicleCategoryId, 'all'>;
  label: string;
  shortLabel: string;
  examples: string;
  description: string;
}

export interface UnifiedGarageItem {
  id: string;
  source: 'registered' | 'google_places';
  isDemo?: boolean;
  dbId?: number;
  placeId?: string | null;
  name: string;
  locality: string;
  address: string;
  city: string;
  state: string;
  phone?: string;
  hoursLabel?: string;
  vehicleCategories: Exclude<VehicleCategoryId, 'all'>[];
  services: string[];
  description?: string;
  roadsideAvailable: boolean;
  latitude: number | null;
  longitude: number | null;
  distanceKm?: number | null;
  rating?: number | null;
  userRatingCount?: number | null;
  googleMapsUri?: string | null;
}

export interface DemoGarage {
  id: string;
  isDemo: true;
  name: string;
  locality: string;
  city: 'Chandrapur';
  state: 'Maharashtra';
  corridor: string;
  vehicleCategories: Exclude<VehicleCategoryId, 'all'>[];
  services: string[];
  roadsideReady: boolean;
  illustrativeDistanceKm: number;
  illustrativeEtaLabel: string;
  latitude: number;
  longitude: number;
  mapX: number;
  mapY: number;
  ownerPlaceholder: string;
  contactPlaceholder: string;
  hoursPlaceholder: string;
  verificationNote: string;
  summary: string;
}

export interface UserProfileRecord {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'user' | 'owner';
  phone: string;
  city: string;
  locality: string;
  createdAt: string;
  updatedAt: string;
}

export interface RegisteredGarageRecord {
  id: number;
  ownerUserId?: number;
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
  distanceKm?: number | null;
  placeId: string | null;
  status?: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface UserVehicleRecord {
  id: number;
  userId: number;
  label: string;
  category: string;
  registrationHint: string;
  notes: string;
  createdAt: string;
}

export interface SavedGarageRecord {
  id: number;
  userId: number;
  externalKey: string;
  garageName: string;
  locality: string;
  address: string;
  latitude: number | null;
  longitude: number | null;
  source: 'registered' | 'google_places';
  createdAt: string;
}

export interface RoadsideRequestRecord {
  id: number;
  vehicleType: string;
  issueType: string;
  locationText: string;
  contactPhone: string;
  latitude: number | null;
  longitude: number | null;
  notes: string;
  status: string;
  createdAt: string;
}

export interface AccountDashboardData {
  user: UserProfileRecord;
  garages: RegisteredGarageRecord[];
  vehicles: UserVehicleRecord[];
  savedGarages: SavedGarageRecord[];
  roadsideRequests: RoadsideRequestRecord[];
}

export interface SearchQuery {
  location: string;
  vehicleCategory: VehicleCategoryId;
  usingCoordinates: boolean;
  emergencyIssueId?: import('../data/emergencyIssues').EmergencyIssueId | null;
  coordinates?: {
    latitude: number;
    longitude: number;
    accuracyMeters?: number;
  };
}

export type LocationStatus =
  | 'idle'
  | 'loading'
  | 'success'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'error';

export interface LocationState {
  status: LocationStatus;
  message: string;
  coordinates?: {
    latitude: number;
    longitude: number;
    accuracyMeters: number;
  };
}

export interface RouteTarget {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
}

export interface ContactDraft {
  fullName: string;
  cityArea: string;
  topic: 'general' | 'garage-listing' | 'roadside-feedback' | 'partnership';
  message: string;
}

export type AppView = 'home' | 'register';

export type ActiveModal =
  | { type: 'none' }
  | { type: 'emergency' }
  | { type: 'roadside'; initialIssueLabel?: string }
  | { type: 'garage-detail'; garage: UnifiedGarageItem }
  | { type: 'legal'; document: 'privacy' | 'terms' };
