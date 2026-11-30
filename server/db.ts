import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  BookingRecord,
  BookingStatus,
  CalendarSyncLog,
  ConferenceBookingRecord,
  ConferenceHallSettings,
  ConferencePeriod,
  EnquiryRecord,
  GalleryCategory,
  GalleryImage,
  HotelSettings,
  ManualBlockRecord,
  RoomCategory,
  RoomSlug,
  TestimonialRecord,
} from '../src/types/hotel.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
const DB_PATH = path.join(DATA_DIR, 'hotel.db');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export function runImmediateTx<T>(fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

export const HERO_IMAGE_PATH = '/src/assets/images/hero_hotel_exterior_1795076030661.jpg';
const STANDARD_ROOM_IMG = '/src/assets/images/regenerated_image_1795121126176.webp';
const DELUXE_ROOM_IMG = '/src/assets/images/room_deluxe_1795076032748.jpg';
const EXECUTIVE_ROOM_IMG = '/src/assets/images/room_executive_1795076033276.jpg';
const RECEPTION_IMG = '/src/assets/images/regenerated_image_1795121124547.webp';
const RESTAURANT_IMG = '/src/assets/images/gallery_restaurant_1795076032916.jpg';
const CONFERENCE_IMG = '/src/assets/images/gallery_conference_1795076032802.jpg';

const DEFAULT_ROOMS: Array<Omit<RoomCategory, 'amenities'> & { amenitiesJson: string }> = [
  {
    slug: 'standard',
    name: 'Standard Room',
    description:
      'A spotless, well-ventilated guest room designed for restful overnight stays in Tamale, featuring crisp linens, quiet cooling, and reliable WiFi.',
    pricePerNight: 450,
    bedConfig: '1 Queen Bed',
    maxGuests: 2,
    totalInventory: 6,
    amenitiesJson: JSON.stringify([
      '1 Queen Bed',
      'Maximum 2 Guests',
      'Fan / Air Conditioning',
      'Free WiFi',
      'Television',
      'Private Bathroom',
    ]),
    imageUrl: STANDARD_ROOM_IMG,
    calendarId: '',
  },
  {
    slug: 'deluxe',
    name: 'Deluxe Room',
    description:
      'An elevated stay with generous floor space, chilled in-room refrigerator, complimentary morning breakfast, and serene natural daylight.',
    pricePerNight: 680,
    bedConfig: '1 Queen Bed',
    maxGuests: 2,
    totalInventory: 4,
    amenitiesJson: JSON.stringify([
      '1 Queen Bed',
      'Air Conditioning',
      'Free WiFi',
      'Television',
      'Refrigerator',
      'Breakfast Included',
    ]),
    imageUrl: DELUXE_ROOM_IMG,
    calendarId: '',
  },
  {
    slug: 'executive',
    name: 'Executive Suite',
    description:
      'Our spacious premier suite featuring a plush King bed, separate sitting lounge for informal meetings, dedicated work desk, and daily breakfast.',
    pricePerNight: 980,
    bedConfig: '1 King Bed & Sitting Area',
    maxGuests: 3,
    totalInventory: 2,
    amenitiesJson: JSON.stringify([
      '1 King Bed',
      'Separate Sitting Area',
      'Air Conditioning',
      'Refrigerator',
      'Breakfast Included',
      'Work Desk',
    ]),
    imageUrl: EXECUTIVE_ROOM_IMG,
    calendarId: '',
  },
];

const DEFAULT_GALLERY: Array<{ title: string; category: GalleryCategory; imageUrl: string; sortOrder: number }> = [
  {
    title: 'Hotel Courtyard & Exterior',
    category: 'Hotel Exterior',
    imageUrl: HERO_IMAGE_PATH,
    sortOrder: 1,
  },
  {
    title: 'Front Desk & Reception Lounge',
    category: 'Reception',
    imageUrl: RECEPTION_IMG,
    sortOrder: 2,
  },
  {
    title: 'Standard Room Interior',
    category: 'Rooms',
    imageUrl: STANDARD_ROOM_IMG,
    sortOrder: 3,
  },
  {
    title: 'Deluxe Room with Mini-Fridge',
    category: 'Rooms',
    imageUrl: DELUXE_ROOM_IMG,
    sortOrder: 4,
  },
  {
    title: 'Executive Suite & Lounge',
    category: 'Rooms',
    imageUrl: EXECUTIVE_ROOM_IMG,
    sortOrder: 5,
  },
  {
    title: 'Breakfast & Dining Restaurant',
    category: 'Restaurant',
    imageUrl: RESTAURANT_IMG,
    sortOrder: 6,
  },
  {
    title: '50-Seat Conference Hall',
    category: 'Conference Hall',
    imageUrl: CONFERENCE_IMG,
    sortOrder: 7,
  },
  {
    title: 'Executive Villa Cottages & Garden',
    category: 'Exterior & Grounds',
    imageUrl: '/assets/aistudio/773779709_262aea5c.jpg',
    sortOrder: 8,
  },
  {
    title: 'Main Courtyard & Paved Forecourt',
    category: 'Exterior & Grounds',
    imageUrl: '/assets/aistudio/images__1__d74d4756.jpg',
    sortOrder: 9,
  },
  {
    title: 'Two-Story Wing & Landscaped Lawn',
    category: 'Exterior & Grounds',
    imageUrl: '/assets/aistudio/akayet-hotel-gh-bolgatanga-bc-2022081-0_bb2cf072.jpg',
    sortOrder: 10,
  },
  {
    title: 'Cottage Walkway & Palm Court',
    category: 'Exterior & Grounds',
    imageUrl: '/assets/aistudio/images_dfaa11a0.jpg',
    sortOrder: 11,
  },
  {
    title: 'Executive Suite Living Area',
    category: 'Suites & Lounges',
    imageUrl: '/assets/aistudio/703795982_2f97b40b.jpg',
    sortOrder: 12,
  },
  {
    title: 'Deluxe Lounge & Work Desk',
    category: 'Suites & Lounges',
    imageUrl: '/assets/aistudio/jpeg-optimizer__nj08196_fa5dbb92.jpeg',
    sortOrder: 13,
  },
  {
    title: 'Main Conference & Seminar Hall',
    category: 'Conference & Events',
    imageUrl: '/assets/aistudio/images__25__037ebb26.jpg',
    sortOrder: 14,
  },
];

const DEFAULT_TESTIMONIALS: Array<Omit<TestimonialRecord, 'id'>> = [
  {
    guestName: 'Kwame Mensah',
    origin: 'Accra, Ghana',
    stayType: 'Executive Suite · Business Trip',
    quote:
      'Spotless rooms, fast WiFi for evening calls, and a very warm reception team. Checking in after a late flight to Tamale felt effortless.',
    isSample: false,
  },
  {
    guestName: 'Amina Yakubu',
    origin: 'Tamale, Northern Region',
    stayType: 'Conference Hall · Workshop',
    quote:
      'We hosted a 40-person NGO training in the conference hall. The air conditioning, seating setup, and lunch service ran right on schedule.',
    isSample: false,
  },
  {
    guestName: 'David Boateng',
    origin: 'Kumasi, Ghana',
    stayType: 'Deluxe Room · Weekend Stay',
    quote:
      'Quiet surroundings, comfortable bed, and a freshly prepared breakfast before heading out. Truly great value and genuine hospitality.',
    isSample: false,
  },
];

function hashPassword(password: string, salt?: string): string {
  const actualSalt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, actualSalt, 64).toString('hex');
  return `${actualSalt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, expectedHex] = stored.split(':');
  if (!salt || !expectedHex) return false;
  const candidate = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (candidate.length !== expected.length) return false;
  return crypto.timingSafeEqual(candidate, expected);
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      hotelName TEXT NOT NULL,
      tagline TEXT NOT NULL,
      address TEXT NOT NULL,
      phone TEXT NOT NULL,
      whatsapp TEXT NOT NULL,
      email TEXT NOT NULL,
      checkInTime TEXT NOT NULL,
      checkOutTime TEXT NOT NULL,
      mapLat REAL NOT NULL,
      mapLng REAL NOT NULL,
      mapLabel TEXT NOT NULL,
      facebookUrl TEXT NOT NULL,
      instagramUrl TEXT NOT NULL,
      xUrl TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS rooms (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      pricePerNight INTEGER NOT NULL,
      bedConfig TEXT NOT NULL,
      maxGuests INTEGER NOT NULL,
      totalInventory INTEGER NOT NULL,
      amenitiesJson TEXT NOT NULL,
      imageUrl TEXT NOT NULL,
      calendarId TEXT NOT NULL DEFAULT ''
    );

    CREATE TABLE IF NOT EXISTS conference_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      name TEXT NOT NULL,
      maxCapacity INTEGER NOT NULL,
      morningPrice INTEGER NOT NULL,
      afternoonPrice INTEGER NOT NULL,
      fullDayPrice INTEGER NOT NULL,
      calendarId TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL,
      imageUrl TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bookingRef TEXT UNIQUE NOT NULL,
      roomSlug TEXT NOT NULL,
      roomName TEXT NOT NULL,
      guestName TEXT NOT NULL,
      guestPhone TEXT NOT NULL,
      guestEmail TEXT NOT NULL DEFAULT '',
      specialRequest TEXT NOT NULL DEFAULT '',
      paymentMethod TEXT NOT NULL,
      checkIn TEXT NOT NULL,
      checkOut TEXT NOT NULL,
      nights INTEGER NOT NULL,
      numRooms INTEGER NOT NULL,
      numGuests INTEGER NOT NULL,
      pricePerNight INTEGER NOT NULL,
      totalAmount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      calendarEventId TEXT,
      calendarSyncStatus TEXT NOT NULL DEFAULT 'unconfigured',
      calendarSyncError TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS conference_bookings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      bookingRef TEXT UNIQUE NOT NULL,
      eventDate TEXT NOT NULL,
      period TEXT NOT NULL,
      attendees INTEGER NOT NULL,
      guestName TEXT NOT NULL,
      guestPhone TEXT NOT NULL,
      message TEXT NOT NULL DEFAULT '',
      totalAmount INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      calendarEventId TEXT,
      calendarSyncStatus TEXT NOT NULL DEFAULT 'unconfigured',
      calendarSyncError TEXT,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS manual_blocks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      targetType TEXT NOT NULL,
      targetSlug TEXT NOT NULL,
      startDate TEXT NOT NULL,
      endDate TEXT NOT NULL,
      roomsBlocked INTEGER NOT NULL DEFAULT 1,
      reason TEXT NOT NULL,
      notes TEXT NOT NULL DEFAULT '',
      calendarEventId TEXT,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS gallery_images (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      imageUrl TEXT NOT NULL,
      sortOrder INTEGER NOT NULL DEFAULT 0,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS enquiries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fullName TEXT NOT NULL,
      phone TEXT NOT NULL,
      message TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new',
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS testimonials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      guestName TEXT NOT NULL,
      origin TEXT NOT NULL,
      stayType TEXT NOT NULL,
      quote TEXT NOT NULL,
      isSample INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS calendar_credentials (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      serviceAccountJson TEXT NOT NULL DEFAULT '',
      apiKey TEXT NOT NULL DEFAULT '',
      lastSyncAt TEXT,
      lastSyncError TEXT
    );

    CREATE TABLE IF NOT EXISTS calendar_sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      target TEXT NOT NULL,
      action TEXT NOT NULL,
      status TEXT NOT NULL,
      message TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      email TEXT NOT NULL,
      passwordHash TEXT NOT NULL,
      updatedAt TEXT NOT NULL
    );
  `);

  const hasSettings = db.prepare('SELECT COUNT(*) as c FROM settings').get() as { c: number };
  if (hasSettings.c === 0) {
    db.prepare(`
      INSERT INTO settings (
        id, hotelName, tagline, address, phone, whatsapp, email,
        checkInTime, checkOutTime, mapLat, mapLng, mapLabel,
        facebookUrl, instagramUrl, xUrl
      ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'Savannah Haven Hotel',
      'Warm Ghanaian Hospitality in Tamale',
      'Tamale, Northern Region, Ghana',
      '+233 55 701 3291',
      '+233557013291',
      'reservations@savannahhaventamale.com',
      '2:00 PM',
      '12:00 PM',
      9.4034,
      -0.8424,
      'Tamale, Northern Region, Ghana',
      'https://www.facebook.com/SavannahHavenTamale',
      'https://www.instagram.com/savannahhaventamale',
      'https://x.com/SavannahHavenTM'
    );
  } else {
    db.prepare(`
      UPDATE settings SET
        facebookUrl = CASE WHEN facebookUrl = '' THEN 'https://www.facebook.com/SavannahHavenTamale' ELSE facebookUrl END,
        instagramUrl = CASE WHEN instagramUrl = '' THEN 'https://www.instagram.com/savannahhaventamale' ELSE instagramUrl END,
        xUrl = CASE WHEN xUrl = '' THEN 'https://x.com/SavannahHavenTM' ELSE xUrl END
      WHERE id = 1
    `).run();
  }

  const hasRooms = db.prepare('SELECT COUNT(*) as c FROM rooms').get() as { c: number };
  if (hasRooms.c === 0) {
    const insertRoom = db.prepare(`
      INSERT INTO rooms (slug, name, description, pricePerNight, bedConfig, maxGuests, totalInventory, amenitiesJson, imageUrl, calendarId)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of DEFAULT_ROOMS) {
      insertRoom.run(
        r.slug,
        r.name,
        r.description,
        r.pricePerNight,
        r.bedConfig,
        r.maxGuests,
        r.totalInventory,
        r.amenitiesJson,
        r.imageUrl,
        r.calendarId
      );
    }
  }

  const hasConf = db.prepare('SELECT COUNT(*) as c FROM conference_settings').get() as { c: number };
  if (hasConf.c === 0) {
    db.prepare(`
      INSERT INTO conference_settings (id, name, maxCapacity, morningPrice, afternoonPrice, fullDayPrice, calendarId, description, imageUrl)
      VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      'Conference Hall',
      50,
      1200,
      1200,
      2000,
      '',
      'Air-conditioned conference and seminar facility seating up to 50 guests, equipped with presentation display, seating tables, and high-speed WiFi.',
      CONFERENCE_IMG
    );
  }

  const hasGallery = db.prepare('SELECT COUNT(*) as c FROM gallery_images').get() as { c: number };
  const insertGallery = db.prepare(`
    INSERT INTO gallery_images (title, category, imageUrl, sortOrder, createdAt)
    VALUES (?, ?, ?, ?, ?)
  `);
  const now = new Date().toISOString();
  if (hasGallery.c === 0) {
    for (const img of DEFAULT_GALLERY) {
      insertGallery.run(img.title, img.category, img.imageUrl, img.sortOrder, now);
    }
  } else {
    for (const img of DEFAULT_GALLERY) {
      const existing = db
        .prepare('SELECT id FROM gallery_images WHERE imageUrl = ? OR title = ? LIMIT 1')
        .get(img.imageUrl, img.title) as { id: number } | undefined;
      if (!existing) {
        insertGallery.run(img.title, img.category, img.imageUrl, img.sortOrder, now);
      }
    }
  }

  // Migrate legacy image filenames to regenerated versions if still pointing to replaced paths
  db.prepare(
    `UPDATE rooms SET imageUrl = ? WHERE slug = 'standard' AND imageUrl = '/src/assets/images/room_standard_1795076032644.jpg'`
  ).run(STANDARD_ROOM_IMG);
  db.prepare(
    `UPDATE gallery_images SET imageUrl = ? WHERE imageUrl = '/src/assets/images/gallery_reception_1795076032786.jpg'`
  ).run(RECEPTION_IMG);
  db.prepare(
    `UPDATE gallery_images SET imageUrl = ? WHERE imageUrl = '/src/assets/images/room_standard_1795076032644.jpg'`
  ).run(STANDARD_ROOM_IMG);

  // Repair any stale /src/assets/images/* paths in existing DB rows if files are missing on disk
  const assetExists = (urlPath: string): boolean => {
    if (!urlPath.startsWith('/src/assets/')) return true;
    const diskPath = path.resolve(process.cwd(), urlPath.replace(/^\/+/, ''));
    return fs.existsSync(diskPath);
  };

  for (const defRoom of DEFAULT_ROOMS) {
    const row = db.prepare('SELECT imageUrl FROM rooms WHERE slug = ?').get(defRoom.slug) as
      | { imageUrl: string }
      | undefined;
    if (row && !assetExists(row.imageUrl)) {
      db.prepare('UPDATE rooms SET imageUrl = ? WHERE slug = ?').run(defRoom.imageUrl, defRoom.slug);
    }
  }

  const confRow = db.prepare('SELECT imageUrl FROM conference_settings WHERE id = 1').get() as
    | { imageUrl: string }
    | undefined;
  if (confRow && !assetExists(confRow.imageUrl)) {
    db.prepare('UPDATE conference_settings SET imageUrl = ? WHERE id = 1').run(CONFERENCE_IMG);
  }

  const galleryRows = db.prepare('SELECT id, title, category, imageUrl FROM gallery_images').all() as unknown as Array<{
    id: number;
    title: string;
    category: string;
    imageUrl: string;
  }>;
  for (const g of galleryRows) {
    if (!assetExists(g.imageUrl)) {
      const byTitle = DEFAULT_GALLERY.find((d) => d.title === g.title);
      const byPrefix =
        g.imageUrl.includes('hero_hotel_exterior')
          ? HERO_IMAGE_PATH
          : g.imageUrl.includes('room_standard')
          ? STANDARD_ROOM_IMG
          : g.imageUrl.includes('room_deluxe')
          ? DELUXE_ROOM_IMG
          : g.imageUrl.includes('room_executive')
          ? EXECUTIVE_ROOM_IMG
          : g.imageUrl.includes('gallery_reception')
          ? RECEPTION_IMG
          : g.imageUrl.includes('gallery_restaurant')
          ? RESTAURANT_IMG
          : g.imageUrl.includes('gallery_conference')
          ? CONFERENCE_IMG
          : HERO_IMAGE_PATH;
      db.prepare('UPDATE gallery_images SET imageUrl = ? WHERE id = ?').run(byTitle?.imageUrl || byPrefix, g.id);
    }
  }

  const hasTestimonials = db.prepare('SELECT COUNT(*) as c FROM testimonials').get() as { c: number };
  if (hasTestimonials.c === 0) {
    const insertTest = db.prepare(`
      INSERT INTO testimonials (guestName, origin, stayType, quote, isSample)
      VALUES (?, ?, ?, ?, ?)
    `);
    for (const t of DEFAULT_TESTIMONIALS) {
      insertTest.run(t.guestName, t.origin, t.stayType, t.quote, t.isSample ? 1 : 0);
    }
  }

  const hasCreds = db.prepare('SELECT COUNT(*) as c FROM calendar_credentials').get() as { c: number };
  if (hasCreds.c === 0) {
    db.prepare('INSERT INTO calendar_credentials (id, serviceAccountJson, apiKey) VALUES (1, ?, ?)').run('', '');
  }

  const hasAdmin = db.prepare('SELECT COUNT(*) as c FROM admin_users').get() as { c: number };
  if (hasAdmin.c === 0) {
    const defaultEmail = process.env.ADMIN_EMAIL || 'admin@savannahhaventamale.com';
    const defaultPass = process.env.ADMIN_PASSWORD || 'TamaleHotel2026!';
    db.prepare('INSERT INTO admin_users (id, email, passwordHash, updatedAt) VALUES (1, ?, ?, ?)').run(
      defaultEmail,
      hashPassword(defaultPass),
      new Date().toISOString()
    );
  }
}

export function getSettings(): HotelSettings {
  return db.prepare('SELECT * FROM settings WHERE id = 1').get() as unknown as HotelSettings;
}

export function updateSettings(next: Partial<HotelSettings>): HotelSettings {
  const current = getSettings();
  const merged = { ...current, ...next };
  db.prepare(`
    UPDATE settings SET
      hotelName = ?, tagline = ?, address = ?, phone = ?, whatsapp = ?, email = ?,
      checkInTime = ?, checkOutTime = ?, mapLat = ?, mapLng = ?, mapLabel = ?,
      facebookUrl = ?, instagramUrl = ?, xUrl = ?
    WHERE id = 1
  `).run(
    merged.hotelName,
    merged.tagline,
    merged.address,
    merged.phone,
    merged.whatsapp,
    merged.email,
    merged.checkInTime,
    merged.checkOutTime,
    Number(merged.mapLat),
    Number(merged.mapLng),
    merged.mapLabel,
    merged.facebookUrl,
    merged.instagramUrl,
    merged.xUrl
  );
  return getSettings();
}

export function getRooms(): RoomCategory[] {
  const rows = db
    .prepare(
      `SELECT slug, name, description, pricePerNight, bedConfig, maxGuests, totalInventory, amenitiesJson, imageUrl, calendarId
       FROM rooms ORDER BY CASE slug WHEN 'standard' THEN 1 WHEN 'deluxe' THEN 2 ELSE 3 END`
    )
    .all() as unknown as Array<{
    slug: RoomSlug;
    name: string;
    description: string;
    pricePerNight: number;
    bedConfig: string;
    maxGuests: number;
    totalInventory: number;
    amenitiesJson: string;
    imageUrl: string;
    calendarId: string;
  }>;

  return rows.map((r) => ({
    slug: r.slug,
    name: r.name,
    description: r.description,
    pricePerNight: r.pricePerNight,
    bedConfig: r.bedConfig,
    maxGuests: r.maxGuests,
    totalInventory: r.totalInventory,
    amenities: JSON.parse(r.amenitiesJson || '[]'),
    imageUrl: r.imageUrl,
    calendarId: r.calendarId,
  }));
}

export function getRoomBySlug(slug: RoomSlug): RoomCategory | null {
  const rooms = getRooms();
  return rooms.find((r) => r.slug === slug) || null;
}

export function updateRoom(slug: RoomSlug, patch: Partial<RoomCategory>): RoomCategory | null {
  const existing = getRoomBySlug(slug);
  if (!existing) return null;
  const merged: RoomCategory = {
    ...existing,
    ...patch,
    slug: existing.slug,
    amenities: Array.isArray(patch.amenities) ? patch.amenities.slice(0, 6) : existing.amenities,
    pricePerNight: Math.max(1, Number(patch.pricePerNight ?? existing.pricePerNight)),
    maxGuests: Math.max(1, Math.min(10, Number(patch.maxGuests ?? existing.maxGuests))),
    totalInventory: Math.max(1, Math.min(100, Number(patch.totalInventory ?? existing.totalInventory))),
  };
  db.prepare(`
    UPDATE rooms SET
      name = ?, description = ?, pricePerNight = ?, bedConfig = ?, maxGuests = ?,
      totalInventory = ?, amenitiesJson = ?, imageUrl = ?, calendarId = ?
    WHERE slug = ?
  `).run(
    merged.name,
    merged.description,
    merged.pricePerNight,
    merged.bedConfig,
    merged.maxGuests,
    merged.totalInventory,
    JSON.stringify(merged.amenities),
    merged.imageUrl,
    merged.calendarId,
    slug
  );
  return getRoomBySlug(slug);
}

export function getConferenceSettings(): ConferenceHallSettings {
  return db.prepare('SELECT * FROM conference_settings WHERE id = 1').get() as unknown as ConferenceHallSettings;
}

export function updateConferenceSettings(patch: Partial<ConferenceHallSettings>): ConferenceHallSettings {
  const cur = getConferenceSettings();
  const next = { ...cur, ...patch };
  db.prepare(`
    UPDATE conference_settings SET
      name = ?, maxCapacity = ?, morningPrice = ?, afternoonPrice = ?, fullDayPrice = ?,
      calendarId = ?, description = ?, imageUrl = ?
    WHERE id = 1
  `).run(
    next.name,
    Math.min(50, Math.max(1, Number(next.maxCapacity))),
    Math.max(1, Number(next.morningPrice)),
    Math.max(1, Number(next.afternoonPrice)),
    Math.max(1, Number(next.fullDayPrice)),
    next.calendarId,
    next.description,
    next.imageUrl
  );
  return getConferenceSettings();
}

export function getGallery(): GalleryImage[] {
  return db.prepare('SELECT * FROM gallery_images ORDER BY sortOrder ASC, id DESC').all() as unknown as GalleryImage[];
}

export function getTestimonials(): TestimonialRecord[] {
  const rows = db.prepare('SELECT * FROM testimonials ORDER BY id ASC').all() as unknown as Array<{
    id: number;
    guestName: string;
    origin: string;
    stayType: string;
    quote: string;
    isSample: number;
  }>;
  return rows.map((r) => ({ ...r, isSample: Boolean(r.isSample) }));
}

export function getBookings(): BookingRecord[] {
  return db.prepare('SELECT * FROM bookings ORDER BY createdAt DESC, id DESC').all() as unknown as BookingRecord[];
}

export function getActiveBookingsForRoomAndRange(
  roomSlug: RoomSlug,
  checkIn: string,
  checkOut: string
): BookingRecord[] {
  return db
    .prepare(
      `SELECT * FROM bookings
       WHERE roomSlug = ? AND status != 'cancelled'
       AND checkIn < ? AND checkOut > ?`
    )
    .all(roomSlug, checkOut, checkIn) as unknown as BookingRecord[];
}

export function getConferenceBookings(): ConferenceBookingRecord[] {
  return db
    .prepare('SELECT * FROM conference_bookings ORDER BY eventDate DESC, id DESC')
    .all() as unknown as ConferenceBookingRecord[];
}

export function getActiveConferenceBookingsForDate(eventDate: string): ConferenceBookingRecord[] {
  return db
    .prepare(
      `SELECT * FROM conference_bookings
       WHERE eventDate = ? AND status != 'cancelled'`
    )
    .all(eventDate) as unknown as ConferenceBookingRecord[];
}

export function getManualBlocks(): ManualBlockRecord[] {
  return db.prepare('SELECT * FROM manual_blocks ORDER BY startDate DESC, id DESC').all() as unknown as ManualBlockRecord[];
}

export function getEnquiries(): EnquiryRecord[] {
  return db.prepare('SELECT * FROM enquiries ORDER BY createdAt DESC, id DESC').all() as unknown as EnquiryRecord[];
}

export function getCalendarCredentials(): {
  serviceAccountJson: string;
  apiKey: string;
  lastSyncAt: string | null;
  lastSyncError: string | null;
} {
  return db
    .prepare('SELECT serviceAccountJson, apiKey, lastSyncAt, lastSyncError FROM calendar_credentials WHERE id = 1')
    .get() as unknown as {
    serviceAccountJson: string;
    apiKey: string;
    lastSyncAt: string | null;
    lastSyncError: string | null;
  };
}

export function saveCalendarCredentials(patch: {
  serviceAccountJson?: string;
  apiKey?: string;
  lastSyncAt?: string | null;
  lastSyncError?: string | null;
}): void {
  const cur = getCalendarCredentials();
  db.prepare(`
    UPDATE calendar_credentials
    SET serviceAccountJson = ?, apiKey = ?, lastSyncAt = ?, lastSyncError = ?
    WHERE id = 1
  `).run(
    patch.serviceAccountJson !== undefined ? patch.serviceAccountJson : cur.serviceAccountJson,
    patch.apiKey !== undefined ? patch.apiKey : cur.apiKey,
    patch.lastSyncAt !== undefined ? patch.lastSyncAt : cur.lastSyncAt,
    patch.lastSyncError !== undefined ? patch.lastSyncError : cur.lastSyncError
  );
}

export function addCalendarSyncLog(target: string, action: string, status: 'ok' | 'error', message: string): void {
  db.prepare(`
    INSERT INTO calendar_sync_logs (target, action, status, message, createdAt)
    VALUES (?, ?, ?, ?, ?)
  `).run(target, action, status, message, new Date().toISOString());
}

export function getCalendarSyncLogs(limit = 30): CalendarSyncLog[] {
  return db.prepare('SELECT * FROM calendar_sync_logs ORDER BY id DESC LIMIT ?').all(limit) as unknown as CalendarSyncLog[];
}

export function verifyAdminLogin(email: string, password: string): { ok: boolean; email?: string } {
  const admin = db.prepare('SELECT email, passwordHash FROM admin_users WHERE id = 1').get() as unknown as
    | {
        email: string;
        passwordHash: string;
      }
    | undefined;
  if (!admin) return { ok: false };
  if (email.trim().toLowerCase() !== admin.email.trim().toLowerCase()) {
    return { ok: false };
  }
  return verifyPassword(password, admin.passwordHash) ? { ok: true, email: admin.email } : { ok: false };
}

export function getAdminEmail(): string {
  const row = db.prepare('SELECT email FROM admin_users WHERE id = 1').get() as { email: string } | undefined;
  return row?.email || '';
}

export function updateAdminPassword(newPassword: string, newEmail?: string): void {
  const currentEmail = getAdminEmail();
  db.prepare('UPDATE admin_users SET email = ?, passwordHash = ?, updatedAt = ? WHERE id = 1').run(
    newEmail && newEmail.trim() ? newEmail.trim() : currentEmail,
    hashPassword(newPassword),
    new Date().toISOString()
  );
}

export function generateBookingRef(prefix = 'SH'): string {
  const year = new Date().getFullYear();
  const code = crypto.randomBytes(2).toString('hex').toUpperCase();
  const num = Math.floor(100 + Math.random() * 900);
  return `${prefix}-${year}-${code}${num}`;
}

export function hasCalendarCredentialsConfigured(): boolean {
  const creds = getCalendarCredentials();
  const envSA = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim();
  const envKey = process.env.GOOGLE_CALENDAR_API_KEY?.trim();
  return Boolean(creds.serviceAccountJson?.trim() || creds.apiKey?.trim() || envSA || envKey);
}

export function countNights(checkIn: string, checkOut: string): number {
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.round((end - start) / (1000 * 60 * 60 * 24));
}

export function listStayDates(checkIn: string, checkOut: string): string[] {
  const dates: string[] = [];
  const cur = new Date(`${checkIn}T00:00:00Z`);
  const end = new Date(`${checkOut}T00:00:00Z`);
  while (cur < end) {
    dates.push(cur.toISOString().slice(0, 10));
    cur.setUTCDate(cur.getUTCDate() + 1);
  }
  return dates;
}

export function getConferencePriceForPeriod(conf: ConferenceHallSettings, period: ConferencePeriod): number {
  if (period === 'Morning') return conf.morningPrice;
  if (period === 'Afternoon') return conf.afternoonPrice;
  return conf.fullDayPrice;
}
