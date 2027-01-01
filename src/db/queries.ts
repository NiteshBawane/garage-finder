import { and, desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  contactInquiries,
  garages,
  roadsideRequests,
  savedGarages,
  userVehicles,
  users,
} from './schema.ts';

function wrapDbError(context: string, error: unknown): never {
  console.error(`Database error (${context}):`, error);
  throw new Error('Database request failed. Please try again later.', { cause: error });
}

export async function upsertUserByUid(uid: string, email: string, fallbackName = '') {
  try {
    const existing = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    if (existing[0]) {
      if (existing[0].email !== email) {
        const updated = await db
          .update(users)
          .set({ email, updatedAt: new Date() })
          .where(eq(users.id, existing[0].id))
          .returning();
        return updated[0];
      }
      return existing[0];
    }

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName: fallbackName,
        role: 'user',
        city: 'Chandrapur',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email, updatedAt: new Date() },
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('upsertUserByUid', error);
  }
}

export async function updateUserProfile(
  uid: string,
  payload: {
    fullName: string;
    role: 'user' | 'owner';
    phone: string;
    city: string;
    locality: string;
  }
) {
  try {
    const updated = await db
      .update(users)
      .set({
        fullName: payload.fullName,
        role: payload.role,
        phone: payload.phone,
        city: payload.city || 'Chandrapur',
        locality: payload.locality,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();
    return updated[0] ?? null;
  } catch (error) {
    wrapDbError('updateUserProfile', error);
  }
}

export async function listPublicGarages() {
  try {
    return await db
      .select({
        id: garages.id,
        name: garages.name,
        locality: garages.locality,
        address: garages.address,
        city: garages.city,
        state: garages.state,
        phone: garages.phone,
        hoursLabel: garages.hoursLabel,
        vehicleCategories: garages.vehicleCategories,
        services: garages.services,
        description: garages.description,
        roadsideAvailable: garages.roadsideAvailable,
        latitude: garages.latitude,
        longitude: garages.longitude,
        placeId: garages.placeId,
        createdAt: garages.createdAt,
      })
      .from(garages)
      .where(eq(garages.status, 'active'))
      .orderBy(desc(garages.createdAt));
  } catch (error) {
    wrapDbError('listPublicGarages', error);
  }
}

export async function listGaragesForOwner(userId: number) {
  try {
    return await db
      .select()
      .from(garages)
      .where(eq(garages.ownerUserId, userId))
      .orderBy(desc(garages.createdAt));
  } catch (error) {
    wrapDbError('listGaragesForOwner', error);
  }
}

export async function createGarage(
  ownerUserId: number,
  input: {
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
  }
) {
  try {
    const inserted = await db
      .insert(garages)
      .values({
        ownerUserId,
        name: input.name,
        locality: input.locality,
        address: input.address,
        city: input.city || 'Chandrapur',
        state: input.state || 'Maharashtra',
        phone: input.phone,
        hoursLabel: input.hoursLabel,
        vehicleCategories: input.vehicleCategories,
        services: input.services,
        description: input.description,
        roadsideAvailable: input.roadsideAvailable,
        latitude: input.latitude,
        longitude: input.longitude,
        placeId: input.placeId,
        status: 'active',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('createGarage', error);
  }
}

export async function deleteOwnerGarage(garageId: number, ownerUserId: number) {
  try {
    const deleted = await db
      .delete(garages)
      .where(and(eq(garages.id, garageId), eq(garages.ownerUserId, ownerUserId)))
      .returning();
    return deleted[0] ?? null;
  } catch (error) {
    wrapDbError('deleteOwnerGarage', error);
  }
}

export async function listUserVehicles(userId: number) {
  try {
    return await db
      .select()
      .from(userVehicles)
      .where(eq(userVehicles.userId, userId))
      .orderBy(desc(userVehicles.createdAt));
  } catch (error) {
    wrapDbError('listUserVehicles', error);
  }
}

export async function createUserVehicle(
  userId: number,
  input: { label: string; category: string; registrationHint: string; notes: string }
) {
  try {
    const inserted = await db
      .insert(userVehicles)
      .values({
        userId,
        label: input.label,
        category: input.category,
        registrationHint: input.registrationHint,
        notes: input.notes,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('createUserVehicle', error);
  }
}

export async function deleteUserVehicle(vehicleId: number, userId: number) {
  try {
    const deleted = await db
      .delete(userVehicles)
      .where(and(eq(userVehicles.id, vehicleId), eq(userVehicles.userId, userId)))
      .returning();
    return deleted[0] ?? null;
  } catch (error) {
    wrapDbError('deleteUserVehicle', error);
  }
}

export async function listSavedGarages(userId: number) {
  try {
    return await db
      .select()
      .from(savedGarages)
      .where(eq(savedGarages.userId, userId))
      .orderBy(desc(savedGarages.createdAt));
  } catch (error) {
    wrapDbError('listSavedGarages', error);
  }
}

export async function saveGarageBookmark(
  userId: number,
  input: {
    externalKey: string;
    garageName: string;
    locality: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
    source: 'registered' | 'google_places';
  }
) {
  try {
    const inserted = await db
      .insert(savedGarages)
      .values({
        userId,
        externalKey: input.externalKey,
        garageName: input.garageName,
        locality: input.locality,
        address: input.address,
        latitude: input.latitude,
        longitude: input.longitude,
        source: input.source,
      })
      .onConflictDoUpdate({
        target: [savedGarages.userId, savedGarages.externalKey],
        set: {
          garageName: input.garageName,
          locality: input.locality,
          address: input.address,
          latitude: input.latitude,
          longitude: input.longitude,
        },
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('saveGarageBookmark', error);
  }
}

export async function deleteSavedGarage(bookmarkId: number, userId: number) {
  try {
    const deleted = await db
      .delete(savedGarages)
      .where(and(eq(savedGarages.id, bookmarkId), eq(savedGarages.userId, userId)))
      .returning();
    return deleted[0] ?? null;
  } catch (error) {
    wrapDbError('deleteSavedGarage', error);
  }
}

export async function listRoadsideRequestsForUser(userId: number) {
  try {
    return await db
      .select()
      .from(roadsideRequests)
      .where(eq(roadsideRequests.userId, userId))
      .orderBy(desc(roadsideRequests.createdAt));
  } catch (error) {
    wrapDbError('listRoadsideRequestsForUser', error);
  }
}

export async function createRoadsideRequest(input: {
  userId: number | null;
  vehicleType: string;
  issueType: string;
  locationText: string;
  contactPhone: string;
  latitude: number | null;
  longitude: number | null;
  notes: string;
}) {
  try {
    const inserted = await db
      .insert(roadsideRequests)
      .values({
        userId: input.userId,
        vehicleType: input.vehicleType,
        issueType: input.issueType,
        locationText: input.locationText,
        contactPhone: input.contactPhone,
        latitude: input.latitude,
        longitude: input.longitude,
        notes: input.notes,
        status: 'open',
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('createRoadsideRequest', error);
  }
}

export async function createContactInquiry(input: {
  userId: number | null;
  fullName: string;
  cityArea: string;
  topic: string;
  message: string;
}) {
  try {
    const inserted = await db
      .insert(contactInquiries)
      .values({
        userId: input.userId,
        fullName: input.fullName,
        cityArea: input.cityArea || 'Chandrapur',
        topic: input.topic || 'general',
        message: input.message,
      })
      .returning();
    return inserted[0];
  } catch (error) {
    wrapDbError('createContactInquiry', error);
  }
}
