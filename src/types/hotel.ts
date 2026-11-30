export type RoomSlug = 'standard' | 'deluxe' | 'executive';

export type BookingStatus = 'pending' | 'confirmed' | 'cancelled';

export type ConferencePeriod = 'Morning' | 'Afternoon' | 'Full Day';

export type GalleryCategory =
  | 'Rooms'
  | 'Reception'
  | 'Restaurant'
  | 'Conference Hall'
  | 'Hotel Exterior'
  | 'Pool & Recreation'
  | 'Exterior & Grounds'
  | 'Suites & Lounges'
  | 'Conference & Events';

export interface HotelSettings {
  hotelName: string;
  tagline: string;
  address: string;
  phone: string;
  whatsapp: string;
  email: string;
  checkInTime: string;
  checkOutTime: string;
  mapLat: number;
  mapLng: number;
  mapLabel: string;
  facebookUrl: string;
  instagramUrl: string;
  xUrl: string;
}

export interface RoomCategory {
  slug: RoomSlug;
  name: string;
  description: string;
  pricePerNight: number;
  bedConfig: string;
  maxGuests: number;
  totalInventory: number;
  amenities: string[];
  imageUrl: string;
  calendarId: string;
}

export interface ConferenceHallSettings {
  name: string;
  maxCapacity: number;
  morningPrice: number;
  afternoonPrice: number;
  fullDayPrice: number;
  calendarId: string;
  description: string;
  imageUrl: string;
}

export interface BookingRecord {
  id: number;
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
  status: BookingStatus;
  calendarEventId: string | null;
  calendarSyncStatus: 'synced' | 'pending_sync' | 'error' | 'unconfigured';
  calendarSyncError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ConferenceBookingRecord {
  id: number;
  bookingRef: string;
  eventDate: string;
  period: ConferencePeriod;
  attendees: number;
  guestName: string;
  guestPhone: string;
  message: string;
  totalAmount: number;
  status: BookingStatus;
  calendarEventId: string | null;
  calendarSyncStatus: 'synced' | 'pending_sync' | 'error' | 'unconfigured';
  calendarSyncError: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ManualBlockRecord {
  id: number;
  targetType: 'room' | 'conference';
  targetSlug: string;
  startDate: string;
  endDate: string;
  roomsBlocked: number;
  reason: string;
  notes: string;
  calendarEventId: string | null;
  createdAt: string;
}

export interface GalleryImage {
  id: number;
  title: string;
  category: GalleryCategory;
  imageUrl: string;
  sortOrder: number;
  createdAt: string;
}

export interface EnquiryRecord {
  id: number;
  fullName: string;
  phone: string;
  message: string;
  status: 'new' | 'contacted' | 'resolved';
  createdAt: string;
}

export interface TestimonialRecord {
  id: number;
  guestName: string;
  origin: string;
  stayType: string;
  quote: string;
  isSample: boolean;
}

export interface CalendarSyncLog {
  id: number;
  target: string;
  action: string;
  status: 'ok' | 'error';
  message: string;
  createdAt: string;
}

export interface RoomAvailabilityResult {
  roomSlug: RoomSlug;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  requestedRooms: number;
  totalInventory: number;
  availableRooms: number;
  isAvailable: boolean;
  calendarAvailable: boolean;
  pricePerNight: number;
  estimatedTotal: number;
  errorCode?: 'CALENDAR_UNCONFIGURED' | 'CALENDAR_UNREACHABLE' | 'INVALID_INPUT';
  message: string;
  calendarBlocksCount?: number;
}

export interface ConferenceAvailabilityResult {
  eventDate: string;
  period: ConferencePeriod;
  attendees: number;
  isAvailable: boolean;
  calendarAvailable: boolean;
  price: number;
  errorCode?: 'CALENDAR_UNCONFIGURED' | 'CALENDAR_UNREACHABLE' | 'INVALID_INPUT';
  message: string;
}

export interface PublicBootstrapData {
  settings: HotelSettings;
  rooms: RoomCategory[];
  conference: ConferenceHallSettings;
  gallery: GalleryImage[];
  testimonials: TestimonialRecord[];
  mapsApiKey: string;
  calendarConfigured: boolean;
  heroImageUrl: string;
}
