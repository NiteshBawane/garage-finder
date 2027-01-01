import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  fullName: text('full_name').notNull().default(''),
  role: text('role').notNull().default('user'), // 'user' | 'owner'
  phone: text('phone').notNull().default(''),
  city: text('city').notNull().default('Chandrapur'),
  locality: text('locality').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const garages = pgTable('garages', {
  id: serial('id').primaryKey(),
  ownerUserId: integer('owner_user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  locality: text('locality').notNull(),
  address: text('address').notNull(),
  city: text('city').notNull().default('Chandrapur'),
  state: text('state').notNull().default('Maharashtra'),
  phone: text('phone').notNull().default(''),
  hoursLabel: text('hours_label').notNull().default(''),
  vehicleCategories: jsonb('vehicle_categories').$type<string[]>().notNull(),
  services: text('services').notNull().default(''),
  description: text('description').notNull().default(''),
  roadsideAvailable: boolean('roadside_available').notNull().default(false),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  placeId: text('place_id'),
  status: text('status').notNull().default('active'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const userVehicles = pgTable('user_vehicles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  label: text('label').notNull(),
  category: text('category').notNull(),
  registrationHint: text('registration_hint').notNull().default(''),
  notes: text('notes').notNull().default(''),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const savedGarages = pgTable(
  'saved_garages',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    externalKey: text('external_key').notNull(),
    garageName: text('garage_name').notNull(),
    locality: text('locality').notNull().default('Chandrapur'),
    address: text('address').notNull().default(''),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    source: text('source').notNull().default('registered'), // 'registered' | 'google_places'
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('saved_garages_user_external_idx').on(table.userId, table.externalKey)]
);

export const roadsideRequests = pgTable('roadside_requests', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  vehicleType: text('vehicle_type').notNull(),
  issueType: text('issue_type').notNull(),
  locationText: text('location_text').notNull(),
  contactPhone: text('contact_phone').notNull().default(''),
  latitude: doublePrecision('latitude'),
  longitude: doublePrecision('longitude'),
  notes: text('notes').notNull().default(''),
  status: text('status').notNull().default('open'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const contactInquiries = pgTable('contact_inquiries', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  fullName: text('full_name').notNull(),
  cityArea: text('city_area').notNull().default('Chandrapur'),
  topic: text('topic').notNull().default('general'),
  message: text('message').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});
