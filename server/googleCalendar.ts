import crypto from 'node:crypto';
import type {
  BookingRecord,
  BookingStatus,
  ConferenceAvailabilityResult,
  ConferenceBookingRecord,
  ConferencePeriod,
  RoomAvailabilityResult,
  RoomCategory,
  RoomSlug,
} from '../src/types/hotel.ts';
import {
  addCalendarSyncLog,
  countNights,
  getActiveBookingsForRoomAndRange,
  getActiveConferenceBookingsForDate,
  getCalendarCredentials,
  getConferencePriceForPeriod,
  getConferenceSettings,
  getManualBlocks,
  getRoomBySlug,
  getSettings,
  listStayDates,
  saveCalendarCredentials,
} from './db.ts';

const GCAL_BASE = 'https://www.googleapis.com/calendar/v3';
const CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar';

let cachedServiceToken: { token: string; expiresAt: number; keyFingerprint: string } | null = null;

interface ServiceAccountCreds {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

function getEffectiveServiceAccount(): ServiceAccountCreds | null {
  const dbCreds = getCalendarCredentials();
  const raw = process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim() || dbCreds.serviceAccountJson?.trim();
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ServiceAccountCreds;
    if (parsed.client_email && parsed.private_key) {
      return parsed;
    }
  } catch {
    return null;
  }
  return null;
}

function getEffectiveApiKey(): string {
  const dbCreds = getCalendarCredentials();
  return process.env.GOOGLE_CALENDAR_API_KEY?.trim() || dbCreds.apiKey?.trim() || '';
}

function base64Url(input: Buffer | string): string {
  return Buffer.from(input)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

export async function getServiceAccountAccessToken(): Promise<string | null> {
  const sa = getEffectiveServiceAccount();
  if (!sa) return null;

  const fingerprint = crypto.createHash('sha256').update(sa.client_email + sa.private_key.slice(0, 48)).digest('hex');
  if (
    cachedServiceToken &&
    cachedServiceToken.keyFingerprint === fingerprint &&
    cachedServiceToken.expiresAt > Date.now() + 60_000
  ) {
    return cachedServiceToken.token;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const payload = base64Url(
    JSON.stringify({
      iss: sa.client_email,
      scope: CALENDAR_SCOPE,
      aud: sa.token_uri || 'https://oauth2.googleapis.com/token',
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );
  const unsigned = `${header}.${payload}`;
  const signature = crypto.sign('RSA-SHA256', Buffer.from(unsigned), sa.private_key);
  const jwt = `${unsigned}.${base64Url(signature)}`;

  const res = await fetch(sa.token_uri || 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Service account token exchange failed (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as { access_token: string; expires_in?: number };
  cachedServiceToken = {
    token: data.access_token,
    expiresAt: Date.now() + (data.expires_in || 3600) * 1000,
    keyFingerprint: fingerprint,
  };
  return data.access_token;
}

export interface GCalEvent {
  id: string;
  status?: string;
  summary?: string;
  description?: string;
  transparency?: string;
  start?: { date?: string; dateTime?: string };
  end?: { date?: string; dateTime?: string };
  extendedProperties?: {
    private?: Record<string, string>;
    shared?: Record<string, string>;
  };
}

async function resolveAuthHeader(adminBearerToken?: string): Promise<{ token?: string; apiKey?: string }> {
  if (adminBearerToken && adminBearerToken.trim()) {
    return { token: adminBearerToken.replace(/^Bearer\s+/i, '').trim() };
  }
  const saToken = await getServiceAccountAccessToken();
  if (saToken) return { token: saToken };
  const apiKey = getEffectiveApiKey();
  if (apiKey) return { apiKey };
  return {};
}

export async function listCalendarEvents(
  calendarId: string,
  timeMinIso: string,
  timeMaxIso: string,
  adminBearerToken?: string
): Promise<GCalEvent[]> {
  const auth = await resolveAuthHeader(adminBearerToken);
  if (!auth.token && !auth.apiKey) {
    throw new Error('Google Calendar credentials are not configured on the server.');
  }

  const params = new URLSearchParams({
    timeMin: timeMinIso,
    timeMax: timeMaxIso,
    singleEvents: 'true',
    orderBy: 'startTime',
    maxResults: '250',
  });
  if (!auth.token && auth.apiKey) {
    params.set('key', auth.apiKey);
  }

  const url = `${GCAL_BASE}/calendars/${encodeURIComponent(calendarId)}/events?${params.toString()}`;
  const res = await fetch(url, {
    headers: auth.token ? { Authorization: `Bearer ${auth.token}` } : {},
  });

  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Google Calendar API error (${res.status}): ${body}`);
  }

  const data = (await res.json()) as { items?: GCalEvent[] };
  return (data.items || []).filter((ev) => ev.status !== 'cancelled');
}

function eventDateBounds(ev: GCalEvent): { startDate: string; endDate: string; isAllDay: boolean } {
  if (ev.start?.date && ev.end?.date) {
    return {
      startDate: ev.start.date.slice(0, 10),
      endDate: ev.end.date.slice(0, 10),
      isAllDay: true,
    };
  }
  const s = ev.start?.dateTime ? ev.start.dateTime.slice(0, 10) : '';
  let e = ev.end?.dateTime ? ev.end.dateTime.slice(0, 10) : s;
  if (e <= s && s) {
    const next = new Date(`${s}T00:00:00Z`);
    next.setUTCDate(next.getUTCDate() + 1);
    e = next.toISOString().slice(0, 10);
  }
  return { startDate: s, endDate: e, isAllDay: false };
}

function parseEventRoomsReserved(ev: GCalEvent, totalInventory: number): number {
  const priv = ev.extendedProperties?.private;
  if (priv?.blockType === 'FULL_CLOSURE') {
    return totalInventory;
  }
  if (priv?.roomsReserved) {
    const n = Number(priv.roomsReserved);
    if (Number.isFinite(n) && n > 0) return Math.min(totalInventory, Math.floor(n));
  }
  const text = `${ev.summary || ''}\n${ev.description || ''}`;
  if (/\[BLOCK:ALL\]/i.test(text)) {
    return totalInventory;
  }
  const m = text.match(/\[ROOMS:(\d+)\]/i);
  if (m) {
    const n = Number(m[1]);
    if (Number.isFinite(n) && n > 0) return Math.min(totalInventory, n);
  }
  return 1;
}

export async function checkRoomAvailability(params: {
  roomSlug: RoomSlug;
  checkIn: string;
  checkOut: string;
  requestedRooms: number;
  adminBearerToken?: string;
}): Promise<RoomAvailabilityResult> {
  const room = getRoomBySlug(params.roomSlug);
  if (!room) {
    return {
      roomSlug: params.roomSlug,
      roomName: 'Unknown Room',
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      nights: 0,
      requestedRooms: params.requestedRooms,
      totalInventory: 0,
      availableRooms: 0,
      isAvailable: false,
      calendarAvailable: false,
      pricePerNight: 0,
      estimatedTotal: 0,
      errorCode: 'INVALID_INPUT',
      message: 'Selected room category does not exist.',
    };
  }

  const nights = countNights(params.checkIn, params.checkOut);
  if (nights <= 0 || params.requestedRooms < 1) {
    return {
      roomSlug: room.slug,
      roomName: room.name,
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      nights: Math.max(0, nights),
      requestedRooms: params.requestedRooms,
      totalInventory: room.totalInventory,
      availableRooms: 0,
      isAvailable: false,
      calendarAvailable: false,
      pricePerNight: room.pricePerNight,
      estimatedTotal: 0,
      errorCode: 'INVALID_INPUT',
      message: 'Check-out date must be after check-in date.',
    };
  }

  if (!room.calendarId || !room.calendarId.trim()) {
    return {
      roomSlug: room.slug,
      roomName: room.name,
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      nights,
      requestedRooms: params.requestedRooms,
      totalInventory: room.totalInventory,
      availableRooms: 0,
      isAvailable: false,
      calendarAvailable: false,
      pricePerNight: room.pricePerNight,
      estimatedTotal: 0,
      errorCode: 'CALENDAR_UNCONFIGURED',
      message:
        "WE'RE CURRENTLY UNABLE TO CHECK LIVE AVAILABILITY. Please contact us by phone or WhatsApp to confirm your preferred dates.",
    };
  }

  let events: GCalEvent[] = [];
  try {
    events = await listCalendarEvents(
      room.calendarId.trim(),
      `${params.checkIn}T00:00:00Z`,
      `${params.checkOut}T23:59:59Z`,
      params.adminBearerToken
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Calendar connection error';
    addCalendarSyncLog(room.slug, 'availability_check', 'error', errMsg);
    saveCalendarCredentials({ lastSyncError: errMsg });
    return {
      roomSlug: room.slug,
      roomName: room.name,
      checkIn: params.checkIn,
      checkOut: params.checkOut,
      nights,
      requestedRooms: params.requestedRooms,
      totalInventory: room.totalInventory,
      availableRooms: 0,
      isAvailable: false,
      calendarAvailable: false,
      pricePerNight: room.pricePerNight,
      estimatedTotal: 0,
      errorCode: 'CALENDAR_UNREACHABLE',
      message:
        "WE'RE CURRENTLY UNABLE TO CHECK LIVE AVAILABILITY. Please contact us by phone or WhatsApp to confirm your preferred dates.",
    };
  }

  const stayNights = listStayDates(params.checkIn, params.checkOut);
  const dbBookings = getActiveBookingsForRoomAndRange(room.slug, params.checkIn, params.checkOut);
  const manualBlocks = getManualBlocks().filter(
    (b) => b.targetType === 'room' && b.targetSlug === room.slug && b.startDate < params.checkOut && b.endDate > params.checkIn
  );

  let maxOccupied = 0;
  let manualBlocksCount = 0;

  for (const night of stayNights) {
    let occupied = 0;
    const seenBookingRefs = new Set<string>();
    const seenCalendarEventIds = new Set<string>();

    for (const ev of events) {
      if (ev.transparency === 'transparent') continue;
      const priv = ev.extendedProperties?.private;
      if (priv?.bookingStatus === 'cancelled') continue;

      const bounds = eventDateBounds(ev);
      if (!bounds.startDate || !bounds.endDate) continue;
      if (!(bounds.startDate <= night && bounds.endDate > night)) continue;

      seenCalendarEventIds.add(ev.id);
      if (priv?.bookingRef) {
        seenBookingRefs.add(priv.bookingRef);
      } else {
        manualBlocksCount += 1;
      }
      occupied += parseEventRoomsReserved(ev, room.totalInventory);
    }

    for (const b of dbBookings) {
      if (b.checkIn <= night && b.checkOut > night) {
        if (!seenBookingRefs.has(b.bookingRef) && !(b.calendarEventId && seenCalendarEventIds.has(b.calendarEventId))) {
          occupied += b.numRooms;
          seenBookingRefs.add(b.bookingRef);
        }
      }
    }

    for (const blk of manualBlocks) {
      if (blk.startDate <= night && blk.endDate > night) {
        if (!(blk.calendarEventId && seenCalendarEventIds.has(blk.calendarEventId))) {
          occupied += blk.roomsBlocked;
          manualBlocksCount += 1;
        }
      }
    }

    if (occupied > maxOccupied) {
      maxOccupied = occupied;
    }
  }

  const availableRooms = Math.max(0, room.totalInventory - maxOccupied);
  const isAvailable = availableRooms >= params.requestedRooms;
  const estimatedTotal = room.pricePerNight * nights * params.requestedRooms;

  saveCalendarCredentials({ lastSyncAt: new Date().toISOString(), lastSyncError: null });

  return {
    roomSlug: room.slug,
    roomName: room.name,
    checkIn: params.checkIn,
    checkOut: params.checkOut,
    nights,
    requestedRooms: params.requestedRooms,
    totalInventory: room.totalInventory,
    availableRooms,
    isAvailable,
    calendarAvailable: true,
    pricePerNight: room.pricePerNight,
    estimatedTotal,
    calendarBlocksCount: manualBlocksCount,
    message: isAvailable
      ? `${availableRooms} ${availableRooms === 1 ? 'room' : 'rooms'} available for your selected dates.`
      : availableRooms > 0
      ? `Only ${availableRooms} ${availableRooms === 1 ? 'room' : 'rooms'} available for your selected dates (you requested ${params.requestedRooms}).`
      : 'This room type is fully booked for your selected dates. Please try different dates or select another room type.',
  };
}

function conferencePeriodsOverlap(a: ConferencePeriod, b: ConferencePeriod): boolean {
  if (a === 'Full Day' || b === 'Full Day') return true;
  return a === b;
}

function inferManualEventConferencePeriod(ev: GCalEvent): ConferencePeriod {
  const priv = ev.extendedProperties?.private;
  if (
    priv?.conferencePeriod === 'Morning' ||
    priv?.conferencePeriod === 'Afternoon' ||
    priv?.conferencePeriod === 'Full Day'
  ) {
    return priv.conferencePeriod;
  }
  if (ev.start?.date && !ev.start?.dateTime) {
    return 'Full Day';
  }
  const startDt = ev.start?.dateTime ? new Date(ev.start.dateTime) : null;
  const endDt = ev.end?.dateTime ? new Date(ev.end.dateTime) : null;
  if (!startDt || !endDt) return 'Full Day';
  const startH = startDt.getUTCHours() + startDt.getUTCMinutes() / 60;
  const endH = endDt.getUTCHours() + endDt.getUTCMinutes() / 60;
  const touchesMorning = startH < 13 && endH > 7;
  const touchesAfternoon = startH < 19 && endH > 13;
  if (touchesMorning && touchesAfternoon) return 'Full Day';
  if (touchesMorning) return 'Morning';
  return 'Afternoon';
}

export async function checkConferenceAvailability(params: {
  eventDate: string;
  period: ConferencePeriod;
  attendees: number;
  adminBearerToken?: string;
}): Promise<ConferenceAvailabilityResult> {
  const conf = getConferenceSettings();
  const price = getConferencePriceForPeriod(conf, params.period);

  if (params.attendees < 1 || params.attendees > conf.maxCapacity) {
    return {
      eventDate: params.eventDate,
      period: params.period,
      attendees: params.attendees,
      isAvailable: false,
      calendarAvailable: false,
      price,
      errorCode: 'INVALID_INPUT',
      message: `Conference Hall capacity is strictly limited to ${conf.maxCapacity} people.`,
    };
  }

  if (!conf.calendarId || !conf.calendarId.trim()) {
    return {
      eventDate: params.eventDate,
      period: params.period,
      attendees: params.attendees,
      isAvailable: false,
      calendarAvailable: false,
      price,
      errorCode: 'CALENDAR_UNCONFIGURED',
      message:
        "WE'RE CURRENTLY UNABLE TO CHECK LIVE AVAILABILITY. Please contact us by phone or WhatsApp to confirm your preferred dates.",
    };
  }

  let events: GCalEvent[] = [];
  try {
    events = await listCalendarEvents(
      conf.calendarId.trim(),
      `${params.eventDate}T00:00:00Z`,
      `${params.eventDate}T23:59:59Z`,
      params.adminBearerToken
    );
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Conference calendar connection error';
    addCalendarSyncLog('conference', 'availability_check', 'error', errMsg);
    return {
      eventDate: params.eventDate,
      period: params.period,
      attendees: params.attendees,
      isAvailable: false,
      calendarAvailable: false,
      price,
      errorCode: 'CALENDAR_UNREACHABLE',
      message:
        "WE'RE CURRENTLY UNABLE TO CHECK LIVE AVAILABILITY. Please contact us by phone or WhatsApp to confirm your preferred dates.",
    };
  }

  let conflict = false;
  for (const ev of events) {
    if (ev.transparency === 'transparent') continue;
    const priv = ev.extendedProperties?.private;
    if (priv?.bookingStatus === 'cancelled') continue;
    const bounds = eventDateBounds(ev);
    if (bounds.startDate <= params.eventDate && bounds.endDate > params.eventDate) {
      const evPeriod = inferManualEventConferencePeriod(ev);
      if (conferencePeriodsOverlap(params.period, evPeriod)) {
        conflict = true;
        break;
      }
    }
  }

  if (!conflict) {
    const dbBookings = getActiveConferenceBookingsForDate(params.eventDate);
    for (const b of dbBookings) {
      if (conferencePeriodsOverlap(params.period, b.period)) {
        conflict = true;
        break;
      }
    }
  }

  if (!conflict) {
    const blocks = getManualBlocks().filter(
      (b) => b.targetType === 'conference' && b.startDate <= params.eventDate && b.endDate > params.eventDate
    );
    if (blocks.length > 0) conflict = true;
  }

  return {
    eventDate: params.eventDate,
    period: params.period,
    attendees: params.attendees,
    isAvailable: !conflict,
    calendarAvailable: true,
    price,
    message: !conflict
      ? `Conference Hall is available on ${params.eventDate} (${params.period}).`
      : `The Conference Hall is already reserved for ${params.period} on ${params.eventDate}. Please choose another date or period, or contact us.`,
  };
}

export async function createRoomBookingCalendarEvent(
  booking: BookingRecord,
  calendarId: string,
  adminBearerToken?: string
): Promise<{ ok: boolean; eventId?: string; error?: string }> {
  const auth = await resolveAuthHeader(adminBearerToken);
  if (!auth.token) {
    return { ok: false, error: 'Google Calendar write credentials (Service Account or Admin Google Sign-In) not configured.' };
  }
  if (!calendarId.trim()) {
    return { ok: false, error: 'No Google Calendar ID configured for this room category.' };
  }

  const settings = getSettings();
  const payload = {
    summary: `[${booking.bookingRef}] ${booking.roomName} (${booking.numRooms} ${booking.numRooms === 1 ? 'Room' : 'Rooms'}) — ${booking.guestName}`,
    description: [
      `Booking Reference: ${booking.bookingRef}`,
      `Room Type: ${booking.roomName}`,
      `Rooms Reserved: ${booking.numRooms}`,
      `Guests: ${booking.numGuests}`,
      `Check-in: ${booking.checkIn} (${settings.checkInTime})`,
      `Check-out: ${booking.checkOut} (${settings.checkOutTime})`,
      `Status: ${booking.status.toUpperCase()}`,
      `Guest Name: ${booking.guestName}`,
      `Guest Phone: ${booking.guestPhone}`,
      booking.specialRequest ? `Special Request: ${booking.specialRequest}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    start: { date: booking.checkIn },
    end: { date: booking.checkOut },
    transparency: 'opaque',
    extendedProperties: {
      private: {
        bookingRef: booking.bookingRef,
        roomType: booking.roomSlug,
        roomsReserved: String(booking.numRooms),
        checkIn: booking.checkIn,
        checkOut: booking.checkOut,
        bookingStatus: booking.status,
        source: 'hotel-web',
      },
    },
  };

  const res = await fetch(`${GCAL_BASE}/calendars/${encodeURIComponent(calendarId.trim())}/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const errText = await res.text();
    addCalendarSyncLog(booking.roomSlug, 'create_event', 'error', errText);
    return { ok: false, error: `Calendar event creation failed (${res.status}): ${errText}` };
  }

  const created = (await res.json()) as { id: string };
  addCalendarSyncLog(booking.roomSlug, 'create_event', 'ok', `Created event ${created.id} for ${booking.bookingRef}`);
  return { ok: true, eventId: created.id };
}

export async function updateRoomBookingCalendarEventStatus(
  booking: BookingRecord,
  calendarId: string,
  status: BookingStatus,
  adminBearerToken?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!booking.calendarEventId || !calendarId.trim()) {
    return { ok: false, error: 'Missing calendarEventId or calendarId.' };
  }
  const auth = await resolveAuthHeader(adminBearerToken);
  if (!auth.token) {
    return { ok: false, error: 'Google Calendar write credentials not available.' };
  }

  if (status === 'cancelled') {
    const res = await fetch(
      `${GCAL_BASE}/calendars/${encodeURIComponent(calendarId.trim())}/events/${encodeURIComponent(booking.calendarEventId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` },
      }
    );
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      const errText = await res.text();
      addCalendarSyncLog(booking.roomSlug, 'delete_event', 'error', errText);
      return { ok: false, error: errText };
    }
    addCalendarSyncLog(booking.roomSlug, 'delete_event', 'ok', `Removed event for cancelled booking ${booking.bookingRef}`);
    return { ok: true };
  }

  const patchRes = await fetch(
    `${GCAL_BASE}/calendars/${encodeURIComponent(calendarId.trim())}/events/${encodeURIComponent(booking.calendarEventId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: `[${booking.bookingRef}] ${booking.roomName} (${booking.numRooms} ${booking.numRooms === 1 ? 'Room' : 'Rooms'}) — ${booking.guestName} [CONFIRMED]`,
        extendedProperties: {
          private: {
            bookingRef: booking.bookingRef,
            roomType: booking.roomSlug,
            roomsReserved: String(booking.numRooms),
            checkIn: booking.checkIn,
            checkOut: booking.checkOut,
            bookingStatus: status,
            source: 'hotel-web',
          },
        },
      }),
    }
  );

  if (!patchRes.ok) {
    const errText = await patchRes.text();
    addCalendarSyncLog(booking.roomSlug, 'update_event', 'error', errText);
    return { ok: false, error: errText };
  }
  addCalendarSyncLog(booking.roomSlug, 'update_event', 'ok', `Confirmed calendar event for ${booking.bookingRef}`);
  return { ok: true };
}

function getConferencePeriodTimes(eventDate: string, period: ConferencePeriod): { start: string; end: string } {
  if (period === 'Morning') {
    return { start: `${eventDate}T08:00:00Z`, end: `${eventDate}T12:30:00Z` };
  }
  if (period === 'Afternoon') {
    return { start: `${eventDate}T13:30:00Z`, end: `${eventDate}T18:00:00Z` };
  }
  return { start: `${eventDate}T08:00:00Z`, end: `${eventDate}T18:00:00Z` };
}

export async function createConferenceCalendarEvent(
  booking: ConferenceBookingRecord,
  calendarId: string,
  adminBearerToken?: string
): Promise<{ ok: boolean; eventId?: string; error?: string }> {
  const auth = await resolveAuthHeader(adminBearerToken);
  if (!auth.token || !calendarId.trim()) {
    return { ok: false, error: 'Conference Google Calendar write credentials or Calendar ID missing.' };
  }

  const times = getConferencePeriodTimes(booking.eventDate, booking.period);
  const res = await fetch(`${GCAL_BASE}/calendars/${encodeURIComponent(calendarId.trim())}/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: `[${booking.bookingRef}] Conference Hall (${booking.period}) — ${booking.guestName}`,
      description: [
        `Booking Reference: ${booking.bookingRef}`,
        `Period: ${booking.period}`,
        `Attendees: ${booking.attendees}`,
        `Contact: ${booking.guestName} (${booking.guestPhone})`,
        `Status: ${booking.status.toUpperCase()}`,
        booking.message ? `Notes: ${booking.message}` : '',
      ]
        .filter(Boolean)
        .join('\n'),
      start: { dateTime: times.start, timeZone: 'Africa/Accra' },
      end: { dateTime: times.end, timeZone: 'Africa/Accra' },
      transparency: 'opaque',
      extendedProperties: {
        private: {
          bookingRef: booking.bookingRef,
          conferencePeriod: booking.period,
          attendees: String(booking.attendees),
          bookingStatus: booking.status,
          source: 'hotel-web',
        },
      },
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    addCalendarSyncLog('conference', 'create_event', 'error', errText);
    return { ok: false, error: errText };
  }
  const created = (await res.json()) as { id: string };
  addCalendarSyncLog('conference', 'create_event', 'ok', `Created conference event ${created.id} for ${booking.bookingRef}`);
  return { ok: true, eventId: created.id };
}

export async function updateConferenceCalendarEventStatus(
  booking: ConferenceBookingRecord,
  calendarId: string,
  status: BookingStatus,
  adminBearerToken?: string
): Promise<{ ok: boolean; error?: string }> {
  if (!booking.calendarEventId || !calendarId.trim()) {
    return { ok: false, error: 'Missing calendarEventId or calendarId.' };
  }
  const auth = await resolveAuthHeader(adminBearerToken);
  if (!auth.token) {
    return { ok: false, error: 'Google Calendar write credentials not available.' };
  }

  if (status === 'cancelled') {
    const res = await fetch(
      `${GCAL_BASE}/calendars/${encodeURIComponent(calendarId.trim())}/events/${encodeURIComponent(booking.calendarEventId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${auth.token}` },
      }
    );
    if (!res.ok && res.status !== 404 && res.status !== 410) {
      return { ok: false, error: await res.text() };
    }
    addCalendarSyncLog('conference', 'delete_event', 'ok', `Removed conference event for ${booking.bookingRef}`);
    return { ok: true };
  }

  const res = await fetch(
    `${GCAL_BASE}/calendars/${encodeURIComponent(calendarId.trim())}/events/${encodeURIComponent(booking.calendarEventId)}`,
    {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${auth.token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        summary: `[${booking.bookingRef}] Conference Hall (${booking.period}) — ${booking.guestName} [CONFIRMED]`,
        extendedProperties: {
          private: {
            bookingRef: booking.bookingRef,
            conferencePeriod: booking.period,
            attendees: String(booking.attendees),
            bookingStatus: status,
            source: 'hotel-web',
          },
        },
      }),
    }
  );
  if (!res.ok) return { ok: false, error: await res.text() };
  addCalendarSyncLog('conference', 'update_event', 'ok', `Confirmed conference event for ${booking.bookingRef}`);
  return { ok: true };
}

export async function createManualBlockCalendarEvent(params: {
  calendarId: string;
  targetType: 'room' | 'conference';
  targetSlug: string;
  startDate: string;
  endDate: string;
  roomsBlocked: number;
  reason: string;
  notes: string;
  totalInventory?: number;
  adminBearerToken?: string;
}): Promise<{ ok: boolean; eventId?: string; error?: string }> {
  const auth = await resolveAuthHeader(params.adminBearerToken);
  if (!auth.token || !params.calendarId.trim()) {
    return { ok: false, error: 'Calendar credentials or Calendar ID missing.' };
  }

  const isFullClosure = params.totalInventory && params.roomsBlocked >= params.totalInventory;
  const res = await fetch(`${GCAL_BASE}/calendars/${encodeURIComponent(params.calendarId.trim())}/events`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${auth.token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary: `[MANUAL BLOCK] ${params.reason} (${params.targetType === 'room' ? `${params.roomsBlocked} room(s)` : 'Conference Hall'})`,
      description: `Reason: ${params.reason}\n[ROOMS:${params.roomsBlocked}]\n${params.notes}`,
      start: { date: params.startDate },
      end: { date: params.endDate },
      transparency: 'opaque',
      extendedProperties: {
        private: {
          blockType: isFullClosure ? 'FULL_CLOSURE' : 'MANUAL_BLOCK',
          roomsReserved: String(params.roomsBlocked),
          reason: params.reason,
          source: 'hotel-admin',
        },
      },
    }),
  });

  if (!res.ok) {
    return { ok: false, error: await res.text() };
  }
  const created = (await res.json()) as { id: string };
  addCalendarSyncLog(params.targetSlug, 'manual_block', 'ok', `Created block event ${created.id}`);
  return { ok: true, eventId: created.id };
}

export async function deleteCalendarEventRaw(
  calendarId: string,
  eventId: string,
  adminBearerToken?: string
): Promise<boolean> {
  const auth = await resolveAuthHeader(adminBearerToken);
  if (!auth.token || !calendarId.trim() || !eventId.trim()) return false;
  const res = await fetch(
    `${GCAL_BASE}/calendars/${encodeURIComponent(calendarId.trim())}/events/${encodeURIComponent(eventId)}`,
    {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${auth.token}` },
    }
  );
  return res.ok || res.status === 404 || res.status === 410;
}

export async function listUserGoogleCalendars(adminBearerToken: string): Promise<Array<{ id: string; summary: string; primary?: boolean }>> {
  const token = adminBearerToken.replace(/^Bearer\s+/i, '').trim();
  const res = await fetch(`${GCAL_BASE}/users/me/calendarList`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error(`Failed to list Google Calendars (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as { items?: Array<{ id: string; summary: string; primary?: boolean }> };
  return data.items || [];
}

export async function createGoogleCalendar(summary: string, description: string, adminBearerToken: string): Promise<string> {
  const token = adminBearerToken.replace(/^Bearer\s+/i, '').trim();
  const res = await fetch(`${GCAL_BASE}/calendars`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      summary,
      description,
      timeZone: 'Africa/Accra',
    }),
  });
  if (!res.ok) {
    throw new Error(`Failed to create calendar "${summary}" (${res.status}): ${await res.text()}`);
  }
  const data = (await res.json()) as { id: string };
  return data.id;
}

export function extractRoomSummary(room: RoomCategory, eventCount: number): { calendarId: string; linked: boolean; eventsCount: number } {
  return {
    calendarId: room.calendarId,
    linked: Boolean(room.calendarId?.trim()),
    eventsCount: eventCount,
  };
}
