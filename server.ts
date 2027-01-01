import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { DEMO_GARAGES } from './src/data/demoGarages.ts';
import { calculateDistanceKm } from './src/lib/geo.ts';
import { optionalAuth, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  createContactInquiry,
  createGarage,
  createRoadsideRequest,
  createUserVehicle,
  deleteOwnerGarage,
  deleteSavedGarage,
  deleteUserVehicle,
  listGaragesForOwner,
  listPublicGarages,
  listRoadsideRequestsForUser,
  listSavedGarages,
  listUserVehicles,
  saveGarageBookmark,
  updateUserProfile,
  upsertUserByUid,
} from './src/db/queries.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ALLOWED_VEHICLE_CATEGORIES = new Set([
  'two-wheeler',
  'car',
  'suv',
  'truck',
  'bus',
  'commercial',
]);

function cleanText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function cleanCoordinate(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  if (value < min || value > max) return null;
  return value;
}

function parseQueryCoord(value: unknown, min: number, max: number): number | null {
  if (typeof value !== 'string' || !value.trim()) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function mapDemoGaragesToRecords() {
  const nowIso = new Date().toISOString();
  return DEMO_GARAGES.map((demo, index) => ({
    id: -(index + 1),
    name: demo.name,
    locality: demo.locality,
    address: demo.corridor,
    city: demo.city,
    state: demo.state,
    phone: '',
    hoursLabel: demo.hoursPlaceholder,
    vehicleCategories: demo.vehicleCategories,
    services: demo.services.join(', '),
    description: demo.summary,
    roadsideAvailable: demo.roadsideReady,
    latitude: demo.latitude,
    longitude: demo.longitude,
    placeId: null,
    isDemo: true,
    createdAt: nowIso,
  }));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Health endpoint for local diagnostics & monitoring
  app.get('/api/health', async (_req: Request, res: Response) => {
    let dbConnected = false;
    if (process.env['DATABASE_URL'] || process.env['SQL_HOST']) {
      try {
        await listPublicGarages();
        dbConnected = true;
      } catch {
        dbConnected = false;
      }
    }
    res.json({
      status: 'ok',
      database: dbConnected ? 'connected' : 'unavailable',
      mapsConfigured: Boolean(process.env['VITE_GOOGLE_MAPS_API_KEY']),
      timestamp: new Date().toISOString(),
    });
  });

  // Public: list registered garages (with geo distance + demo fallback if PostgreSQL is offline)
  app.get('/api/garages', async (req: Request, res: Response) => {
    const category = cleanText(req.query['category'], 32);
    const q = cleanText(req.query['q'], 120).toLowerCase();
    const lat = parseQueryCoord(req.query['lat'], -90, 90);
    const lng = parseQueryCoord(req.query['lng'], -180, 180);
    const radiusRaw = parseQueryCoord(req.query['radiusKm'], 0.5, 500);
    const hasOrigin = lat !== null && lng !== null;

    let rows: Array<{
      id: number;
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
      createdAt: Date | string;
      isDemo?: boolean;
    }>;
    let isFallback = false;

    if (!process.env['DATABASE_URL'] && !process.env['SQL_HOST']) {
      rows = mapDemoGaragesToRecords();
      isFallback = true;
    } else {
      try {
        rows = await listPublicGarages();
      } catch (error) {
        console.warn('GET /api/garages: PostgreSQL unavailable, serving demo fallback:', error);
        rows = mapDemoGaragesToRecords();
        isFallback = true;
      }
    }

    const withDistance = rows.map((garage) => {
      const distanceKm =
        hasOrigin && garage.latitude != null && garage.longitude != null
          ? Number(calculateDistanceKm(lat, lng, garage.latitude, garage.longitude).toFixed(2))
          : null;
      return { ...garage, distanceKm };
    });

    const filtered = withDistance.filter((garage) => {
      const matchesCategory =
        !category ||
        category === 'all' ||
        garage.vehicleCategories.includes(category);
      if (!matchesCategory) return false;

      if (radiusRaw !== null && garage.distanceKm !== null && garage.distanceKm > radiusRaw) {
        return false;
      }

      if (!q || q === 'chandrapur' || q.includes('current location')) return true;

      // When coordinates are supplied and the garage is within radius, keep it even if text doesn't match
      if (hasOrigin && garage.distanceKm !== null && radiusRaw !== null && garage.distanceKm <= radiusRaw) {
        return true;
      }

      return (
        garage.name.toLowerCase().includes(q) ||
        garage.locality.toLowerCase().includes(q) ||
        garage.address.toLowerCase().includes(q) ||
        garage.services.toLowerCase().includes(q) ||
        garage.city.toLowerCase().includes(q)
      );
    });

    if (hasOrigin) {
      filtered.sort((a, b) => {
        if (a.distanceKm === null && b.distanceKm === null) return 0;
        if (a.distanceKm === null) return 1;
        if (b.distanceKm === null) return -1;
        return a.distanceKm - b.distanceKm;
      });
    }

    res.json({
      garages: filtered,
      fallback: isFallback,
      source: isFallback ? 'demo' : 'postgres',
    });
  });

  // Protected: fetch current signed-in user profile + saved items + owner garages
  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const name = typeof req.user!.name === 'string' ? req.user!.name : '';
      const user = await upsertUserByUid(uid, email, name);

      const [myGarages, vehicles, bookmarks, requests] = await Promise.all([
        listGaragesForOwner(user.id),
        listUserVehicles(user.id),
        listSavedGarages(user.id),
        listRoadsideRequestsForUser(user.id),
      ]);

      res.json({
        user,
        garages: myGarages,
        vehicles,
        savedGarages: bookmarks,
        roadsideRequests: requests,
      });
    } catch (error) {
      console.error('GET /api/me failed:', error);
      res.status(500).json({ error: 'Unable to load your account profile.' });
    }
  });

  // Protected: register / update user profile (role: user or owner)
  app.put('/api/me/profile', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      await upsertUserByUid(uid, email);

      const fullName = cleanText(req.body?.fullName, 120);
      const role = req.body?.role === 'owner' ? 'owner' : 'user';
      const phone = cleanText(req.body?.phone, 30);
      const city = cleanText(req.body?.city, 80) || 'Chandrapur';
      const locality = cleanText(req.body?.locality, 120);

      if (fullName.length < 2) {
        res.status(400).json({ error: 'Please enter your full name (at least 2 characters).' });
        return;
      }

      const updated = await updateUserProfile(uid, {
        fullName,
        role,
        phone,
        city,
        locality,
      });
      res.json({ user: updated });
    } catch (error) {
      console.error('PUT /api/me/profile failed:', error);
      res.status(500).json({ error: 'Unable to save your profile right now.' });
    }
  });

  // Protected: register a garage (Garage Owner)
  app.post('/api/garages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const uid = req.user!.uid;
      const email = req.user!.email ?? '';
      const user = await upsertUserByUid(uid, email);

      const name = cleanText(req.body?.name, 140);
      const locality = cleanText(req.body?.locality, 120);
      const address = cleanText(req.body?.address, 260);
      const city = cleanText(req.body?.city, 80) || 'Chandrapur';
      const state = cleanText(req.body?.state, 80) || 'Maharashtra';
      const phone = cleanText(req.body?.phone, 30);
      const hoursLabel = cleanText(req.body?.hoursLabel, 100);
      const services = cleanText(req.body?.services, 400);
      const description = cleanText(req.body?.description, 600);
      const roadsideAvailable = Boolean(req.body?.roadsideAvailable);
      const latitude = cleanCoordinate(req.body?.latitude, -90, 90);
      const longitude = cleanCoordinate(req.body?.longitude, -180, 180);
      const placeId = cleanText(req.body?.placeId, 200) || null;

      const rawCategories = Array.isArray(req.body?.vehicleCategories)
        ? req.body.vehicleCategories
        : [];
      const vehicleCategories = rawCategories.filter(
        (c: unknown): c is string =>
          typeof c === 'string' && ALLOWED_VEHICLE_CATEGORIES.has(c)
      );

      if (name.length < 2) {
        res.status(400).json({ error: 'Please enter a valid workshop name.' });
        return;
      }
      if (locality.length < 2) {
        res.status(400).json({ error: 'Please enter your locality or road corridor.' });
        return;
      }
      if (address.length < 5) {
        res.status(400).json({ error: 'Please enter a workshop address.' });
        return;
      }
      if (vehicleCategories.length === 0) {
        res.status(400).json({ error: 'Select at least one vehicle category serviced.' });
        return;
      }

      // Promote user role to owner if they register a garage
      if (user.role !== 'owner') {
        await updateUserProfile(uid, {
          fullName: user.fullName || cleanText(req.user!.name, 120) || 'Garage Owner',
          role: 'owner',
          phone: user.phone || phone,
          city: user.city || city,
          locality: user.locality || locality,
        });
      }

      const created = await createGarage(user.id, {
        name,
        locality,
        address,
        city,
        state,
        phone,
        hoursLabel,
        vehicleCategories,
        services,
        description,
        roadsideAvailable,
        latitude,
        longitude,
        placeId,
      });

      res.status(201).json({ garage: created });
    } catch (error) {
      console.error('POST /api/garages failed:', error);
      res.status(500).json({ error: 'Unable to register your garage right now.' });
    }
  });

  // Protected: delete owner's garage
  app.delete('/api/garages/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const garageId = Number.parseInt(String(req.params['id']), 10);
      if (!Number.isInteger(garageId) || garageId <= 0) {
        res.status(400).json({ error: 'Invalid garage ID.' });
        return;
      }
      const user = await upsertUserByUid(req.user!.uid, req.user!.email ?? '');
      const deleted = await deleteOwnerGarage(garageId, user.id);
      if (!deleted) {
        res.status(404).json({ error: 'Garage listing not found.' });
        return;
      }
      res.json({ deletedId: deleted.id });
    } catch (error) {
      console.error('DELETE /api/garages/:id failed:', error);
      res.status(500).json({ error: 'Unable to remove the garage listing.' });
    }
  });

  // Protected: user saved vehicles CRUD
  app.post('/api/me/vehicles', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await upsertUserByUid(req.user!.uid, req.user!.email ?? '');
      const label = cleanText(req.body?.label, 120);
      const category = cleanText(req.body?.category, 32);
      const registrationHint = cleanText(req.body?.registrationHint, 40);
      const notes = cleanText(req.body?.notes, 240);

      if (label.length < 2) {
        res.status(400).json({ error: 'Please enter a vehicle name (e.g., My Activa 6G).' });
        return;
      }
      if (!ALLOWED_VEHICLE_CATEGORIES.has(category)) {
        res.status(400).json({ error: 'Please select a valid vehicle category.' });
        return;
      }

      const vehicle = await createUserVehicle(user.id, {
        label,
        category,
        registrationHint,
        notes,
      });
      res.status(201).json({ vehicle });
    } catch (error) {
      console.error('POST /api/me/vehicles failed:', error);
      res.status(500).json({ error: 'Unable to save your vehicle.' });
    }
  });

  app.delete('/api/me/vehicles/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const vehicleId = Number.parseInt(String(req.params['id']), 10);
      if (!Number.isInteger(vehicleId) || vehicleId <= 0) {
        res.status(400).json({ error: 'Invalid vehicle ID.' });
        return;
      }
      const user = await upsertUserByUid(req.user!.uid, req.user!.email ?? '');
      const deleted = await deleteUserVehicle(vehicleId, user.id);
      if (!deleted) {
        res.status(404).json({ error: 'Saved vehicle not found.' });
        return;
      }
      res.json({ deletedId: deleted.id });
    } catch (error) {
      console.error('DELETE /api/me/vehicles/:id failed:', error);
      res.status(500).json({ error: 'Unable to remove saved vehicle.' });
    }
  });

  // Protected: saved garage bookmarks
  app.post('/api/me/saved-garages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const user = await upsertUserByUid(req.user!.uid, req.user!.email ?? '');
      const externalKey = cleanText(req.body?.externalKey, 180);
      const garageName = cleanText(req.body?.garageName, 160);
      const locality = cleanText(req.body?.locality, 120) || 'Chandrapur';
      const address = cleanText(req.body?.address, 260);
      const latitude = cleanCoordinate(req.body?.latitude, -90, 90);
      const longitude = cleanCoordinate(req.body?.longitude, -180, 180);
      const source = req.body?.source === 'google_places' ? 'google_places' : 'registered';

      if (!externalKey || !garageName) {
        res.status(400).json({ error: 'Missing garage details to bookmark.' });
        return;
      }

      const saved = await saveGarageBookmark(user.id, {
        externalKey,
        garageName,
        locality,
        address,
        latitude,
        longitude,
        source,
      });
      res.status(201).json({ savedGarage: saved });
    } catch (error) {
      console.error('POST /api/me/saved-garages failed:', error);
      res.status(500).json({ error: 'Unable to save garage bookmark.' });
    }
  });

  app.delete('/api/me/saved-garages/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const bookmarkId = Number.parseInt(String(req.params['id']), 10);
      if (!Number.isInteger(bookmarkId) || bookmarkId <= 0) {
        res.status(400).json({ error: 'Invalid bookmark ID.' });
        return;
      }
      const user = await upsertUserByUid(req.user!.uid, req.user!.email ?? '');
      const deleted = await deleteSavedGarage(bookmarkId, user.id);
      if (!deleted) {
        res.status(404).json({ error: 'Bookmark not found.' });
        return;
      }
      res.json({ deletedId: deleted.id });
    } catch (error) {
      console.error('DELETE /api/me/saved-garages/:id failed:', error);
      res.status(500).json({ error: 'Unable to remove bookmark.' });
    }
  });

  // Public or authenticated: roadside assistance request logging
  app.post('/api/roadside-requests', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      let userId: number | null = null;
      if (req.user) {
        const user = await upsertUserByUid(req.user.uid, req.user.email ?? '');
        userId = user.id;
      }

      const vehicleType = cleanText(req.body?.vehicleType, 60);
      const issueType = cleanText(req.body?.issueType, 100);
      const locationText = cleanText(req.body?.locationText, 240);
      const contactPhone = cleanText(req.body?.contactPhone, 30);
      const notes = cleanText(req.body?.notes, 400);
      const latitude = cleanCoordinate(req.body?.latitude, -90, 90);
      const longitude = cleanCoordinate(req.body?.longitude, -180, 180);

      if (!vehicleType || !issueType || locationText.length < 3) {
        res.status(400).json({
          error: 'Please provide vehicle type, issue description, and your location.',
        });
        return;
      }

      const created = await createRoadsideRequest({
        userId,
        vehicleType,
        issueType,
        locationText,
        contactPhone,
        latitude,
        longitude,
        notes,
      });

      res.status(201).json({ request: created });
    } catch (error) {
      console.error('POST /api/roadside-requests failed:', error);
      res.status(500).json({ error: 'Unable to save roadside assistance request.' });
    }
  });

  // Public or authenticated: contact inquiries
  app.post('/api/contact', optionalAuth, async (req: AuthRequest, res: Response) => {
    try {
      let userId: number | null = null;
      if (req.user) {
        const user = await upsertUserByUid(req.user.uid, req.user.email ?? '');
        userId = user.id;
      }

      const fullName = cleanText(req.body?.fullName, 120);
      const cityArea = cleanText(req.body?.cityArea, 120) || 'Chandrapur';
      const topic = cleanText(req.body?.topic, 60) || 'general';
      const message = cleanText(req.body?.message, 1200);

      if (fullName.length < 2 || message.length < 10) {
        res.status(400).json({
          error: 'Please enter your name and a message (at least 10 characters).',
        });
        return;
      }

      const saved = await createContactInquiry({
        userId,
        fullName,
        cityArea,
        topic,
        message,
      });

      res.status(201).json({ inquiry: saved });
    } catch (error) {
      console.error('POST /api/contact failed:', error);
      res.status(500).json({ error: 'Unable to save your inquiry right now.' });
    }
  });

  // Return JSON 404 for unknown /api/* routes instead of serving SPA index.html
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  const isProd = process.env['NODE_ENV'] === 'production';

  if (isProd) {
    const distPath = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distPath, 'index.html'));
      });
    }
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const port = Number.parseInt(process.env['PORT'] ?? '3000', 10) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Garage Finder server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
