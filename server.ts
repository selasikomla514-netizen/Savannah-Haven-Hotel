import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  BookingRecord,
  BookingStatus,
  ConferenceBookingRecord,
  ConferencePeriod,
  GalleryCategory,
  RoomSlug,
} from './src/types/hotel.ts';
import {
  HERO_IMAGE_PATH,
  UPLOADS_DIR,
  addCalendarSyncLog,
  countNights,
  db,
  generateBookingRef,
  getActiveBookingsForRoomAndRange,
  getActiveConferenceBookingsForDate,
  getAdminEmail,
  getBookings,
  getCalendarCredentials,
  getCalendarSyncLogs,
  getConferenceBookings,
  getConferencePriceForPeriod,
  getConferenceSettings,
  getEnquiries,
  getGallery,
  getManualBlocks,
  getRoomBySlug,
  getRooms,
  getSettings,
  getTestimonials,
  hasCalendarCredentialsConfigured,
  initDatabase,
  listStayDates,
  runImmediateTx,
  saveCalendarCredentials,
  updateAdminPassword,
  updateConferenceSettings,
  updateRoom,
  updateSettings,
  verifyAdminLogin,
} from './server/db.ts';
import {
  checkConferenceAvailability,
  checkRoomAvailability,
  createConferenceCalendarEvent,
  createGoogleCalendar,
  createManualBlockCalendarEvent,
  createRoomBookingCalendarEvent,
  deleteCalendarEventRaw,
  listCalendarEvents,
  listUserGoogleCalendars,
  updateConferenceCalendarEventStatus,
  updateRoomBookingCalendarEventStatus,
} from './server/googleCalendar.ts';

initDatabase();

const PORT = Number(process.env.PORT || 3000);
const SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET ||
  crypto.createHash('sha256').update(`${process.cwd()}-savannah-haven-tamale`).digest('hex');

const COOKIE_NAME = 'hotel_admin_session';

function parseCookies(req: Request): Record<string, string> {
  const header = req.headers.cookie || '';
  const out: Record<string, string> = {};
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > 0) {
      const k = part.slice(0, idx).trim();
      const v = decodeURIComponent(part.slice(idx + 1).trim());
      out[k] = v;
    }
  }
  return out;
}

function signSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + 1000 * 60 * 60 * 24 * 7 })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifySessionToken(token?: string): { valid: boolean; email?: string } {
  if (!token) return { valid: false };
  const [payload, sig] = token.split('.');
  if (!payload || !sig) return { valid: false };
  const expected = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { valid: false };
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email: string;
      exp: number;
    };
    if (!parsed.exp || parsed.exp < Date.now()) return { valid: false };
    return { valid: true, email: parsed.email };
  } catch {
    return { valid: false };
  }
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const cookies = parseCookies(req);
  const verified = verifySessionToken(cookies[COOKIE_NAME]);
  if (!verified.valid) {
    res.status(401).json({ error: 'Unauthorized. Please sign in to the Admin Dashboard.' });
    return;
  }
  next();
}

function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getGoogleTokenFromHeader(req: Request): string | undefined {
  const header = req.headers['x-google-access-token'];
  return typeof header === 'string' && header.trim() ? header.trim() : undefined;
}

function reserveRoomAtomic(input: {
  bookingRef: string;
  roomSlug: RoomSlug;
  roomName: string;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  specialRequest: string;
  paymentMethod: 'Pay at Hotel' | 'Pay with Mobile Money after Confirmation';
  checkIn: string;
  checkOut: string;
  nights: number;
  numRooms: number;
  numGuests: number;
  pricePerNight: number;
  totalAmount: number;
  totalInventory: number;
  calendarMinAvailable: number;
}): BookingRecord {
  return runImmediateTx(() => {
    const stayNights = listStayDates(input.checkIn, input.checkOut);
    const dbBookings = getActiveBookingsForRoomAndRange(input.roomSlug, input.checkIn, input.checkOut);
    const blocks = getManualBlocks().filter(
      (b) => b.targetType === 'room' && b.targetSlug === input.roomSlug && b.startDate < input.checkOut && b.endDate > input.checkIn
    );

    let maxDbOccupied = 0;
    for (const night of stayNights) {
      let occupied = 0;
      for (const b of dbBookings) {
        if (b.checkIn <= night && b.checkOut > night) occupied += b.numRooms;
      }
      for (const blk of blocks) {
        if (blk.startDate <= night && blk.endDate > night) occupied += blk.roomsBlocked;
      }
      if (occupied > maxDbOccupied) maxDbOccupied = occupied;
    }

    const dbRemaining = Math.max(0, input.totalInventory - maxDbOccupied);
    const effectiveRemaining = Math.min(dbRemaining, input.calendarMinAvailable);
    if (effectiveRemaining < input.numRooms) {
      throw new Error('INVENTORY_CHANGED');
    }

    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO bookings (
          bookingRef, roomSlug, roomName, guestName, guestPhone, guestEmail,
          specialRequest, paymentMethod, checkIn, checkOut, nights, numRooms,
          numGuests, pricePerNight, totalAmount, status, calendarSyncStatus, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending_sync', ?, ?)`
      )
      .run(
        input.bookingRef,
        input.roomSlug,
        input.roomName,
        input.guestName,
        input.guestPhone,
        input.guestEmail,
        input.specialRequest,
        input.paymentMethod,
        input.checkIn,
        input.checkOut,
        input.nights,
        input.numRooms,
        input.numGuests,
        input.pricePerNight,
        input.totalAmount,
        now,
        now
      );

    return db.prepare('SELECT * FROM bookings WHERE id = ?').get(Number(info.lastInsertRowid)) as unknown as BookingRecord;
  });
}

function reserveConferenceAtomic(input: {
  bookingRef: string;
  eventDate: string;
  period: ConferencePeriod;
  attendees: number;
  guestName: string;
  guestPhone: string;
  message: string;
  totalAmount: number;
}): ConferenceBookingRecord {
  return runImmediateTx(() => {
    const existing = getActiveConferenceBookingsForDate(input.eventDate);
    for (const b of existing) {
      if (input.period === 'Full Day' || b.period === 'Full Day' || input.period === b.period) {
        throw new Error('CONFERENCE_TAKEN');
      }
    }
    const now = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO conference_bookings (
          bookingRef, eventDate, period, attendees, guestName, guestPhone,
          message, totalAmount, status, calendarSyncStatus, createdAt, updatedAt
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', 'pending_sync', ?, ?)`
      )
      .run(
        input.bookingRef,
        input.eventDate,
        input.period,
        input.attendees,
        input.guestName,
        input.guestPhone,
        input.message,
        input.totalAmount,
        now,
        now
      );
    return db
      .prepare('SELECT * FROM conference_bookings WHERE id = ?')
      .get(Number(info.lastInsertRowid)) as unknown as ConferenceBookingRecord;
  });
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '10mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/src/assets', express.static(path.resolve(process.cwd(), 'src/assets')));

  // Public bootstrap endpoint (no secrets exposed)
  app.get('/api/bootstrap', (_req, res) => {
    const settings = getSettings();
    const rooms = getRooms();
    const conference = getConferenceSettings();
    const gallery = getGallery();
    const testimonials = getTestimonials();
    const mapsApiKey = process.env.VITE_GOOGLE_MAPS_API_KEY || process.env.GOOGLE_MAPS_API_KEY || '';
    const allCalendarsLinked =
      rooms.every((r) => Boolean(r.calendarId?.trim())) &&
      Boolean(conference.calendarId?.trim()) &&
      hasCalendarCredentialsConfigured();

    res.json({
      settings,
      rooms,
      conference,
      gallery,
      testimonials,
      mapsApiKey,
      calendarConfigured: allCalendarsLinked,
      heroImageUrl: HERO_IMAGE_PATH,
    });
  });

  // Live Google Calendar room availability check
  app.post('/api/availability/rooms', async (req, res) => {
    try {
      const { roomSlug, checkIn, checkOut, numRooms = 1, numGuests = 1 } = req.body as {
        roomSlug?: RoomSlug;
        checkIn?: string;
        checkOut?: string;
        numRooms?: number;
        numGuests?: number;
      };

      if (!roomSlug || !checkIn || !checkOut) {
        res.status(400).json({ error: 'Please select check-in date, check-out date, and room type.' });
        return;
      }

      if (checkIn < todayIso()) {
        res.status(400).json({ error: 'Check-in date cannot be in the past.' });
        return;
      }

      if (checkOut <= checkIn) {
        res.status(400).json({ error: 'Check-out date must be after check-in date.' });
        return;
      }

      const room = getRoomBySlug(roomSlug);
      if (!room) {
        res.status(404).json({ error: 'Selected room category was not found.' });
        return;
      }

      const requestedRooms = Math.max(1, Number(numRooms || 1));
      const requestedGuests = Math.max(1, Number(numGuests || 1));

      if (requestedGuests > room.maxGuests * requestedRooms) {
        res.status(400).json({
          error: `${room.name} allows up to ${room.maxGuests} guests per room (${room.maxGuests * requestedRooms} guests max for ${requestedRooms} room(s)).`,
        });
        return;
      }

      const googleToken = getGoogleTokenFromHeader(req);
      const result = await checkRoomAvailability({
        roomSlug,
        checkIn,
        checkOut,
        requestedRooms,
        adminBearerToken: googleToken,
      });

      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Availability check failed.' });
    }
  });

  // Live Google Calendar Conference Hall availability check
  app.post('/api/availability/conference', async (req, res) => {
    try {
      const { eventDate, period, attendees } = req.body as {
        eventDate?: string;
        period?: ConferencePeriod;
        attendees?: number;
      };

      if (!eventDate || !period || !attendees) {
        res.status(400).json({ error: 'Please provide event date, booking period, and number of attendees.' });
        return;
      }

      if (eventDate < todayIso()) {
        res.status(400).json({ error: 'Event date cannot be in the past.' });
        return;
      }

      const googleToken = getGoogleTokenFromHeader(req);
      const result = await checkConferenceAvailability({
        eventDate,
        period,
        attendees: Number(attendees),
        adminBearerToken: googleToken,
      });
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Conference availability check failed.' });
    }
  });

  // Submit Room Booking Request (fresh server-side Google Calendar check + atomic SQLite write + Google Calendar Event)
  app.post('/api/bookings', async (req, res) => {
    try {
      const {
        roomSlug,
        checkIn,
        checkOut,
        numRooms = 1,
        numGuests = 1,
        guestName,
        guestPhone,
        guestEmail = '',
        specialRequest = '',
        paymentMethod = 'Pay at Hotel',
      } = req.body as {
        roomSlug?: RoomSlug;
        checkIn?: string;
        checkOut?: string;
        numRooms?: number;
        numGuests?: number;
        guestName?: string;
        guestPhone?: string;
        guestEmail?: string;
        specialRequest?: string;
        paymentMethod?: 'Pay at Hotel' | 'Pay with Mobile Money after Confirmation';
      };

      if (!roomSlug || !checkIn || !checkOut || !guestName?.trim() || !guestPhone?.trim()) {
        res.status(400).json({ error: 'Full name, phone number, dates, and room type are required.' });
        return;
      }

      if (checkIn < todayIso() || checkOut <= checkIn) {
        res.status(400).json({ error: 'Please select valid future check-in and check-out dates.' });
        return;
      }

      const room = getRoomBySlug(roomSlug);
      if (!room) {
        res.status(404).json({ error: 'Room category not found.' });
        return;
      }

      const roomsCount = Math.max(1, Number(numRooms));
      const guestsCount = Math.max(1, Number(numGuests));
      if (guestsCount > room.maxGuests * roomsCount) {
        res.status(400).json({
          error: `Maximum capacity for ${roomsCount} ${room.name}(s) is ${room.maxGuests * roomsCount} guests.`,
        });
        return;
      }

      const googleToken = getGoogleTokenFromHeader(req);
      const availability = await checkRoomAvailability({
        roomSlug,
        checkIn,
        checkOut,
        requestedRooms: roomsCount,
        adminBearerToken: googleToken,
      });

      if (!availability.calendarAvailable) {
        res.status(503).json({
          errorCode: availability.errorCode || 'CALENDAR_UNREACHABLE',
          error: availability.message,
        });
        return;
      }

      if (!availability.isAvailable) {
        res.status(409).json({
          errorCode: 'UNAVAILABLE',
          error: 'Availability changed for your selected dates. Please select alternative dates or fewer rooms.',
          availability,
        });
        return;
      }

      const nights = countNights(checkIn, checkOut);
      const totalAmount = room.pricePerNight * nights * roomsCount;
      const bookingRef = generateBookingRef('SH');

      let createdBooking: BookingRecord;
      try {
        createdBooking = reserveRoomAtomic({
          bookingRef,
          roomSlug: room.slug,
          roomName: room.name,
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          guestEmail: guestEmail.trim(),
          specialRequest: specialRequest.trim(),
          paymentMethod,
          checkIn,
          checkOut,
          nights,
          numRooms: roomsCount,
          numGuests: guestsCount,
          pricePerNight: room.pricePerNight,
          totalAmount,
          totalInventory: room.totalInventory,
          calendarMinAvailable: availability.availableRooms,
        });
      } catch (txErr) {
        if (txErr instanceof Error && txErr.message === 'INVENTORY_CHANGED') {
          res.status(409).json({
            errorCode: 'CONCURRENT_CONFLICT',
            error: 'Another guest just reserved the remaining room for those dates. Please try different dates.',
          });
          return;
        }
        throw txErr;
      }

      // Create corresponding Google Calendar event
      const calRes = await createRoomBookingCalendarEvent(createdBooking, room.calendarId, googleToken);
      if (calRes.ok && calRes.eventId) {
        db.prepare(
          `UPDATE bookings SET calendarEventId = ?, calendarSyncStatus = 'synced', calendarSyncError = NULL WHERE id = ?`
        ).run(calRes.eventId, createdBooking.id);
      } else {
        db.prepare(
          `UPDATE bookings SET calendarSyncStatus = 'pending_sync', calendarSyncError = ? WHERE id = ?`
        ).run(calRes.error || 'Calendar write credentials missing', createdBooking.id);
      }

      const finalBooking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(createdBooking.id) as unknown as BookingRecord;
      res.status(201).json({ booking: finalBooking });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to submit booking request.' });
    }
  });

  // Submit Conference Hall Booking Request
  app.post('/api/conference-bookings', async (req, res) => {
    try {
      const { eventDate, period, attendees, guestName, guestPhone, message = '' } = req.body as {
        eventDate?: string;
        period?: ConferencePeriod;
        attendees?: number;
        guestName?: string;
        guestPhone?: string;
        message?: string;
      };

      if (!eventDate || !period || !attendees || !guestName?.trim() || !guestPhone?.trim()) {
        res.status(400).json({ error: 'Date, period, attendee count, full name, and phone number are required.' });
        return;
      }

      if (eventDate < todayIso()) {
        res.status(400).json({ error: 'Event date cannot be in the past.' });
        return;
      }

      const googleToken = getGoogleTokenFromHeader(req);
      const availability = await checkConferenceAvailability({
        eventDate,
        period,
        attendees: Number(attendees),
        adminBearerToken: googleToken,
      });

      if (!availability.calendarAvailable) {
        res.status(503).json({
          errorCode: availability.errorCode || 'CALENDAR_UNREACHABLE',
          error: availability.message,
        });
        return;
      }

      if (!availability.isAvailable) {
        res.status(409).json({
          errorCode: 'UNAVAILABLE',
          error: availability.message,
        });
        return;
      }

      const conf = getConferenceSettings();
      const totalAmount = getConferencePriceForPeriod(conf, period);
      const bookingRef = generateBookingRef('CH');

      let created: ConferenceBookingRecord;
      try {
        created = reserveConferenceAtomic({
          bookingRef,
          eventDate,
          period,
          attendees: Number(attendees),
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          message: message.trim(),
          totalAmount,
        });
      } catch (txErr) {
        if (txErr instanceof Error && txErr.message === 'CONFERENCE_TAKEN') {
          res.status(409).json({ error: 'This Conference Hall slot was just booked. Please select another time.' });
          return;
        }
        throw txErr;
      }

      const calRes = await createConferenceCalendarEvent(created, conf.calendarId, googleToken);
      if (calRes.ok && calRes.eventId) {
        db.prepare(
          `UPDATE conference_bookings SET calendarEventId = ?, calendarSyncStatus = 'synced', calendarSyncError = NULL WHERE id = ?`
        ).run(calRes.eventId, created.id);
      } else {
        db.prepare(
          `UPDATE conference_bookings SET calendarSyncStatus = 'pending_sync', calendarSyncError = ? WHERE id = ?`
        ).run(calRes.error || 'Calendar write credentials missing', created.id);
      }

      const finalRecord = db
        .prepare('SELECT * FROM conference_bookings WHERE id = ?')
        .get(created.id) as unknown as ConferenceBookingRecord;
      res.status(201).json({ booking: finalRecord });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to submit conference booking.' });
    }
  });

  // Public contact enquiry submission
  app.post('/api/enquiries', (req, res) => {
    const { fullName, phone, message } = req.body as {
      fullName?: string;
      phone?: string;
      message?: string;
    };
    if (!fullName?.trim() || !phone?.trim() || !message?.trim()) {
      res.status(400).json({ error: 'Full Name, Phone Number, and Message are required.' });
      return;
    }
    const now = new Date().toISOString();
    const info = db
      .prepare(`INSERT INTO enquiries (fullName, phone, message, status, createdAt) VALUES (?, ?, ?, 'new', ?)`)
      .run(fullName.trim(), phone.trim(), message.trim(), now);
    const created = db.prepare('SELECT * FROM enquiries WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json({ enquiry: created });
  });

  // Admin Login / Logout / Session Check
  app.post('/api/admin/login', (req, res) => {
    const { email, password } = req.body as { email?: string; password?: string };
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }
    const check = verifyAdminLogin(email, password);
    if (!check.ok || !check.email) {
      res.status(401).json({ error: 'Invalid admin email or password.' });
      return;
    }
    const token = signSessionToken(check.email);
    res.cookie(COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      maxAge: 1000 * 60 * 60 * 24 * 7,
      path: '/',
    });
    res.json({ authenticated: true, email: check.email });
  });

  app.post('/api/admin/logout', (_req, res) => {
    res.clearCookie(COOKIE_NAME, { path: '/' });
    res.json({ ok: true });
  });

  app.get('/api/admin/me', (req, res) => {
    const cookies = parseCookies(req);
    const verified = verifySessionToken(cookies[COOKIE_NAME]);
    res.json({
      authenticated: verified.valid,
      email: verified.email || null,
      adminEmailConfigured: getAdminEmail(),
    });
  });

  // Protected Admin Dashboard Data
  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const settings = getSettings();
    const rooms = getRooms();
    const conference = getConferenceSettings();
    const bookings = getBookings();
    const conferenceBookings = getConferenceBookings();
    const manualBlocks = getManualBlocks();
    const gallery = getGallery();
    const enquiries = getEnquiries();
    const testimonials = getTestimonials();
    const creds = getCalendarCredentials();
    const syncLogs = getCalendarSyncLogs(30);

    const today = todayIso();
    const stats = {
      totalBookings: bookings.length,
      pendingBookings: bookings.filter((b) => b.status === 'pending').length,
      confirmedBookings: bookings.filter((b) => b.status === 'confirmed').length,
      cancelledBookings: bookings.filter((b) => b.status === 'cancelled').length,
      upcomingCheckIns: bookings.filter((b) => b.status !== 'cancelled' && b.checkIn >= today).length,
      upcomingCheckOuts: bookings.filter((b) => b.status !== 'cancelled' && b.checkOut >= today).length,
    };

    res.json({
      stats,
      settings,
      rooms,
      conference,
      bookings,
      conferenceBookings,
      manualBlocks,
      gallery,
      enquiries,
      testimonials,
      calendarConfig: {
        hasServiceAccount: Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim() || creds.serviceAccountJson?.trim()),
        hasApiKey: Boolean(process.env.GOOGLE_CALENDAR_API_KEY?.trim() || creds.apiKey?.trim()),
        lastSyncAt: creds.lastSyncAt,
        lastSyncError: creds.lastSyncError,
      },
      syncLogs,
    });
  });

  // Admin: Update Room Category (strictly 3 categories)
  app.put('/api/admin/rooms/:slug', requireAdmin, (req, res) => {
    const slug = req.params.slug as RoomSlug;
    if (slug !== 'standard' && slug !== 'deluxe' && slug !== 'executive') {
      res.status(400).json({ error: 'Only Standard, Deluxe, and Executive room categories are supported.' });
      return;
    }
    const updated = updateRoom(slug, req.body);
    res.json({ room: updated });
  });

  // Admin: Confirm / Cancel Room Booking + sync to Google Calendar
  app.patch('/api/admin/bookings/:id/status', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: BookingStatus };
    if (status !== 'confirmed' && status !== 'cancelled' && status !== 'pending') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as unknown as BookingRecord | undefined;
    if (!booking) {
      res.status(404).json({ error: 'Booking not found.' });
      return;
    }

    const room = getRoomBySlug(booking.roomSlug);
    const googleToken = getGoogleTokenFromHeader(req);
    let syncStatus = booking.calendarSyncStatus;
    let syncError: string | null = null;
    let calendarEventId = booking.calendarEventId;

    if (room?.calendarId) {
      if (booking.calendarEventId) {
        const calRes = await updateRoomBookingCalendarEventStatus(booking, room.calendarId, status, googleToken);
        if (calRes.ok) {
          syncStatus = 'synced';
          if (status === 'cancelled') calendarEventId = null;
        } else {
          syncStatus = 'error';
          syncError = calRes.error || 'Failed to update Google Calendar event';
        }
      } else if (status !== 'cancelled') {
        const calRes = await createRoomBookingCalendarEvent({ ...booking, status }, room.calendarId, googleToken);
        if (calRes.ok && calRes.eventId) {
          calendarEventId = calRes.eventId;
          syncStatus = 'synced';
        } else {
          syncStatus = 'pending_sync';
          syncError = calRes.error || null;
        }
      }
    }

    db.prepare(
      `UPDATE bookings SET status = ?, calendarEventId = ?, calendarSyncStatus = ?, calendarSyncError = ?, updatedAt = ? WHERE id = ?`
    ).run(status, calendarEventId, syncStatus, syncError, new Date().toISOString(), id);

    const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(id) as unknown as BookingRecord;
    res.json({ booking: updated });
  });

  // Admin: Update Conference Hall Settings
  app.put('/api/admin/conference', requireAdmin, (req, res) => {
    const updated = updateConferenceSettings(req.body);
    res.json({ conference: updated });
  });

  // Admin: Confirm / Cancel Conference Booking
  app.patch('/api/admin/conference-bookings/:id/status', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: BookingStatus };
    if (status !== 'confirmed' && status !== 'cancelled' && status !== 'pending') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    const booking = db.prepare('SELECT * FROM conference_bookings WHERE id = ?').get(id) as unknown as
      | ConferenceBookingRecord
      | undefined;
    if (!booking) {
      res.status(404).json({ error: 'Conference booking not found.' });
      return;
    }

    const conf = getConferenceSettings();
    const googleToken = getGoogleTokenFromHeader(req);
    let syncStatus = booking.calendarSyncStatus;
    let syncError: string | null = null;
    let calendarEventId = booking.calendarEventId;

    if (conf.calendarId) {
      if (booking.calendarEventId) {
        const calRes = await updateConferenceCalendarEventStatus(booking, conf.calendarId, status, googleToken);
        if (calRes.ok) {
          syncStatus = 'synced';
          if (status === 'cancelled') calendarEventId = null;
        } else {
          syncStatus = 'error';
          syncError = calRes.error || 'Failed to update Conference Calendar event';
        }
      } else if (status !== 'cancelled') {
        const calRes = await createConferenceCalendarEvent({ ...booking, status }, conf.calendarId, googleToken);
        if (calRes.ok && calRes.eventId) {
          calendarEventId = calRes.eventId;
          syncStatus = 'synced';
        } else {
          syncStatus = 'pending_sync';
          syncError = calRes.error || null;
        }
      }
    }

    db.prepare(
      `UPDATE conference_bookings SET status = ?, calendarEventId = ?, calendarSyncStatus = ?, calendarSyncError = ?, updatedAt = ? WHERE id = ?`
    ).run(status, calendarEventId, syncStatus, syncError, new Date().toISOString(), id);

    const updated = db.prepare('SELECT * FROM conference_bookings WHERE id = ?').get(id);
    res.json({ booking: updated });
  });

  // Admin: Manual Inventory / Maintenance Blocks
  app.post('/api/admin/blocks', requireAdmin, async (req, res) => {
    const { targetType, targetSlug, startDate, endDate, roomsBlocked = 1, reason, notes = '' } = req.body as {
      targetType: 'room' | 'conference';
      targetSlug: string;
      startDate: string;
      endDate: string;
      roomsBlocked?: number;
      reason: string;
      notes?: string;
    };

    if (!targetType || !targetSlug || !startDate || !endDate || endDate <= startDate || !reason) {
      res.status(400).json({ error: 'Target, valid date range, and reason are required.' });
      return;
    }

    const googleToken = getGoogleTokenFromHeader(req);
    let calendarId = '';
    let totalInventory: number | undefined;
    if (targetType === 'room') {
      const room = getRoomBySlug(targetSlug as RoomSlug);
      if (!room) {
        res.status(404).json({ error: 'Room category not found.' });
        return;
      }
      calendarId = room.calendarId;
      totalInventory = room.totalInventory;
    } else {
      calendarId = getConferenceSettings().calendarId;
    }

    let eventId: string | null = null;
    if (calendarId) {
      const calRes = await createManualBlockCalendarEvent({
        calendarId,
        targetType,
        targetSlug,
        startDate,
        endDate,
        roomsBlocked: Number(roomsBlocked),
        reason,
        notes,
        totalInventory,
        adminBearerToken: googleToken,
      });
      if (calRes.ok && calRes.eventId) eventId = calRes.eventId;
    }

    const info = db
      .prepare(
        `INSERT INTO manual_blocks (targetType, targetSlug, startDate, endDate, roomsBlocked, reason, notes, calendarEventId, createdAt)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        targetType,
        targetSlug,
        startDate,
        endDate,
        Math.max(1, Number(roomsBlocked)),
        reason,
        notes,
        eventId,
        new Date().toISOString()
      );

    res.status(201).json({ block: db.prepare('SELECT * FROM manual_blocks WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.delete('/api/admin/blocks/:id', requireAdmin, async (req, res) => {
    const id = Number(req.params.id);
    const blk = db.prepare('SELECT * FROM manual_blocks WHERE id = ?').get(id) as
      | { targetType: 'room' | 'conference'; targetSlug: string; calendarEventId: string | null }
      | undefined;
    if (!blk) {
      res.status(404).json({ error: 'Block not found.' });
      return;
    }

    if (blk.calendarEventId) {
      const calId =
        blk.targetType === 'room'
          ? getRoomBySlug(blk.targetSlug as RoomSlug)?.calendarId || ''
          : getConferenceSettings().calendarId;
      if (calId) {
        await deleteCalendarEventRaw(calId, blk.calendarEventId, getGoogleTokenFromHeader(req));
      }
    }

    db.prepare('DELETE FROM manual_blocks WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  // Admin: Google Calendar OAuth List / Provision / Test / Credentials / Sync
  app.get('/api/admin/calendars/google-list', requireAdmin, async (req, res) => {
    try {
      const googleToken = getGoogleTokenFromHeader(req);
      if (!googleToken) {
        res.status(400).json({ error: 'Please Sign in with Google first to list your Google Calendars.' });
        return;
      }
      const calendars = await listUserGoogleCalendars(googleToken);
      res.json({ calendars });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : 'Unable to fetch Google Calendars.' });
    }
  });

  app.post('/api/admin/calendars/provision', requireAdmin, async (req, res) => {
    try {
      const googleToken = getGoogleTokenFromHeader(req);
      if (!googleToken) {
        res.status(400).json({ error: 'Please Sign in with Google first to create the 4 hotel calendars.' });
        return;
      }
      const settings = getSettings();
      const rooms = getRooms();
      const conf = getConferenceSettings();

      const createdIds: Record<string, string> = {};
      for (const room of rooms) {
        if (!room.calendarId?.trim()) {
          const calId = await createGoogleCalendar(
            `${settings.hotelName} — ${room.name}`,
            `Live inventory calendar for ${room.name} (${room.totalInventory} rooms) at ${settings.hotelName}, Tamale.`,
            googleToken
          );
          updateRoom(room.slug, { calendarId: calId });
          createdIds[room.slug] = calId;
        } else {
          createdIds[room.slug] = room.calendarId;
        }
      }

      if (!conf.calendarId?.trim()) {
        const confCalId = await createGoogleCalendar(
          `${settings.hotelName} — Conference Hall`,
          `Live reservation calendar for ${conf.name} (Max 50 guests) at ${settings.hotelName}, Tamale.`,
          googleToken
        );
        updateConferenceSettings({ calendarId: confCalId });
        createdIds.conference = confCalId;
      } else {
        createdIds.conference = conf.calendarId;
      }

      addCalendarSyncLog('all', 'provision_4_calendars', 'ok', 'Provisioned/verified 4 separate Google Calendars.');
      res.json({ createdIds, rooms: getRooms(), conference: getConferenceSettings() });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to create calendars';
      addCalendarSyncLog('all', 'provision_4_calendars', 'error', msg);
      res.status(500).json({ error: msg });
    }
  });

  app.put('/api/admin/calendars/credentials', requireAdmin, (req, res) => {
    const { serviceAccountJson, apiKey, clearServiceAccount } = req.body as {
      serviceAccountJson?: string;
      apiKey?: string;
      clearServiceAccount?: boolean;
    };

    if (clearServiceAccount) {
      saveCalendarCredentials({ serviceAccountJson: '' });
      res.json({ ok: true });
      return;
    }

    if (serviceAccountJson !== undefined && serviceAccountJson.trim()) {
      try {
        const parsed = JSON.parse(serviceAccountJson);
        if (!parsed.client_email || !parsed.private_key) {
          res.status(400).json({ error: 'Invalid Service Account JSON: client_email and private_key are required.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Invalid JSON syntax in Service Account key.' });
        return;
      }
      saveCalendarCredentials({ serviceAccountJson: serviceAccountJson.trim(), lastSyncError: null });
      addCalendarSyncLog('credentials', 'save_service_account', 'ok', 'Saved Service Account JSON securely on server.');
    }

    if (apiKey !== undefined) {
      saveCalendarCredentials({ apiKey: apiKey.trim() });
    }

    res.json({ ok: true });
  });

  app.post('/api/admin/calendars/test-and-sync', requireAdmin, async (req, res) => {
    const googleToken = getGoogleTokenFromHeader(req);
    const rooms = getRooms();
    const conf = getConferenceSettings();
    const today = todayIso();
    const future = new Date(Date.now() + 1000 * 60 * 60 * 24 * 60).toISOString().slice(0, 10);

    const results: Array<{ target: string; calendarId: string; ok: boolean; eventCount: number; error?: string }> = [];

    for (const room of rooms) {
      if (!room.calendarId?.trim()) {
        results.push({ target: room.name, calendarId: '', ok: false, eventCount: 0, error: 'Calendar ID not set' });
        continue;
      }
      try {
        const events = await listCalendarEvents(room.calendarId, `${today}T00:00:00Z`, `${future}T23:59:59Z`, googleToken);
        results.push({ target: room.name, calendarId: room.calendarId, ok: true, eventCount: events.length });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Connection failed';
        results.push({ target: room.name, calendarId: room.calendarId, ok: false, eventCount: 0, error: msg });
        addCalendarSyncLog(room.slug, 'test_connection', 'error', msg);
      }
    }

    if (!conf.calendarId?.trim()) {
      results.push({ target: 'Conference Hall', calendarId: '', ok: false, eventCount: 0, error: 'Calendar ID not set' });
    } else {
      try {
        const events = await listCalendarEvents(conf.calendarId, `${today}T00:00:00Z`, `${future}T23:59:59Z`, googleToken);
        results.push({ target: 'Conference Hall', calendarId: conf.calendarId, ok: true, eventCount: events.length });
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Connection failed';
        results.push({ target: 'Conference Hall', calendarId: conf.calendarId, ok: false, eventCount: 0, error: msg });
        addCalendarSyncLog('conference', 'test_connection', 'error', msg);
      }
    }

    // Push any pending_sync room bookings if write auth is available
    const pendingRoomBookings = getBookings().filter((b) => b.status !== 'cancelled' && b.calendarSyncStatus === 'pending_sync');
    for (const b of pendingRoomBookings) {
      const room = rooms.find((r) => r.slug === b.roomSlug);
      if (room?.calendarId) {
        const created = await createRoomBookingCalendarEvent(b, room.calendarId, googleToken);
        if (created.ok && created.eventId) {
          db.prepare(
            `UPDATE bookings SET calendarEventId = ?, calendarSyncStatus = 'synced', calendarSyncError = NULL WHERE id = ?`
          ).run(created.eventId, b.id);
        }
      }
    }

    const pendingConf = getConferenceBookings().filter((b) => b.status !== 'cancelled' && b.calendarSyncStatus === 'pending_sync');
    for (const b of pendingConf) {
      if (conf.calendarId) {
        const created = await createConferenceCalendarEvent(b, conf.calendarId, googleToken);
        if (created.ok && created.eventId) {
          db.prepare(
            `UPDATE conference_bookings SET calendarEventId = ?, calendarSyncStatus = 'synced', calendarSyncError = NULL WHERE id = ?`
          ).run(created.eventId, b.id);
        }
      }
    }

    const anyError = results.find((r) => !r.ok)?.error || null;
    saveCalendarCredentials({ lastSyncAt: new Date().toISOString(), lastSyncError: anyError });
    res.json({ results });
  });

  // Admin: Image upload (base64 data URL -> saved cleanly to /uploads/)
  app.post('/api/admin/upload', requireAdmin, (req, res) => {
    const { dataUrl, filename = 'photo.jpg' } = req.body as { dataUrl?: string; filename?: string };
    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'Valid image file is required.' });
      return;
    }
    const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/i);
    if (!match) {
      res.status(400).json({ error: 'Supported image formats: JPG, PNG, WEBP.' });
      return;
    }
    const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
    const safeName = filename.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'hotel';
    const outName = `${safeName}_${Date.now()}.${ext}`;
    const outPath = path.join(UPLOADS_DIR, outName);
    fs.writeFileSync(outPath, Buffer.from(match[2], 'base64'));
    res.status(201).json({ imageUrl: `/uploads/${outName}` });
  });

  // Admin: Gallery CRUD
  app.post('/api/admin/gallery', requireAdmin, (req, res) => {
    const { title, category, imageUrl, sortOrder = 0 } = req.body as {
      title?: string;
      category?: GalleryCategory;
      imageUrl?: string;
      sortOrder?: number;
    };
    if (!title?.trim() || !category || !imageUrl?.trim()) {
      res.status(400).json({ error: 'Title, category, and image are required.' });
      return;
    }
    const info = db
      .prepare(`INSERT INTO gallery_images (title, category, imageUrl, sortOrder, createdAt) VALUES (?, ?, ?, ?, ?)`)
      .run(title.trim(), category, imageUrl.trim(), Number(sortOrder), new Date().toISOString());
    res.status(201).json({ image: db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(info.lastInsertRowid) });
  });

  app.put('/api/admin/gallery/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { title, category, imageUrl } = req.body as { title?: string; category?: GalleryCategory; imageUrl?: string };
    const existing = db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id) as
      | { title: string; category: string; imageUrl: string }
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Gallery image not found.' });
      return;
    }
    db.prepare('UPDATE gallery_images SET title = ?, category = ?, imageUrl = ? WHERE id = ?').run(
      title?.trim() || existing.title,
      category || existing.category,
      imageUrl?.trim() || existing.imageUrl,
      id
    );
    res.json({ image: db.prepare('SELECT * FROM gallery_images WHERE id = ?').get(id) });
  });

  app.delete('/api/admin/gallery/:id', requireAdmin, (req, res) => {
    db.prepare('DELETE FROM gallery_images WHERE id = ?').run(Number(req.params.id));
    res.json({ ok: true });
  });

  // Admin: Enquiries status update
  app.patch('/api/admin/enquiries/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { status } = req.body as { status?: 'new' | 'contacted' | 'resolved' };
    if (status !== 'new' && status !== 'contacted' && status !== 'resolved') {
      res.status(400).json({ error: 'Invalid status.' });
      return;
    }
    db.prepare('UPDATE enquiries SET status = ? WHERE id = ?').run(status, id);
    res.json({ enquiry: db.prepare('SELECT * FROM enquiries WHERE id = ?').get(id) });
  });

  // Admin: Hotel Settings & Optional Password Update
  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const { newAdminPassword, adminEmail, ...settingsPatch } = req.body as Record<string, unknown>;
    const updated = updateSettings(settingsPatch);
    if (typeof newAdminPassword === 'string' && newAdminPassword.trim().length >= 8) {
      updateAdminPassword(newAdminPassword.trim(), typeof adminEmail === 'string' ? adminEmail : undefined);
    }
    res.json({ settings: updated });
  });

  // Admin: Edit Testimonials
  app.put('/api/admin/testimonials/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    const { guestName, origin, stayType, quote, isSample } = req.body as {
      guestName?: string;
      origin?: string;
      stayType?: string;
      quote?: string;
      isSample?: boolean;
    };
    db.prepare('UPDATE testimonials SET guestName = ?, origin = ?, stayType = ?, quote = ?, isSample = ? WHERE id = ?').run(
      guestName || '',
      origin || '',
      stayType || '',
      quote || '',
      isSample ? 1 : 0,
      id
    );
    res.json({ testimonials: getTestimonials() });
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Savannah Haven Hotel server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
