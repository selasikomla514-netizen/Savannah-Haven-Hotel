export function formatGhc(amount: number): string {
  return `GH₵ ${Number(amount || 0).toLocaleString('en-GH')}`;
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = (phone || '+233557013291').replace(/[^\d]/g, '');
  return digits.startsWith('0') ? `233${digits.slice(1)}` : digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const digits = normalizeWhatsAppDigits(phone);
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`;
}

export function buildTelUrl(phone: string): string {
  return `tel:${(phone || '+233557013291').replace(/\s+/g, '')}`;
}

export function buildRoomWhatsAppMessage(params: {
  roomName: string;
  checkIn?: string;
  checkOut?: string;
  guests?: number;
  rooms?: number;
}): string {
  return [
    `Hello, I would like to enquire about booking a ${params.roomName}.`,
    '',
    `Check-in: ${params.checkIn || '[Select Date]'}`,
    `Check-out: ${params.checkOut || '[Select Date]'}`,
    `Guests: ${params.guests ?? 1}`,
    `Rooms: ${params.rooms ?? 1}`,
    '',
    'Please confirm availability and the applicable price.',
  ].join('\n');
}

export function buildBookingConfirmationWhatsAppMessage(params: {
  hotelName: string;
  bookingRef: string;
  guestName: string;
  roomName: string;
  checkIn: string;
  checkOut: string;
  nights: number;
  numRooms: number;
  numGuests: number;
  totalAmount: number;
  paymentMethod: string;
}): string {
  return [
    `Hello ${params.hotelName}, I have just submitted a booking request:`,
    '',
    `Booking Reference: ${params.bookingRef}`,
    `Guest Name: ${params.guestName}`,
    `Room Type: ${params.roomName}`,
    `Check-in: ${params.checkIn} (2:00 PM)`,
    `Check-out: ${params.checkOut} (12:00 PM)`,
    `Nights: ${params.nights} | Rooms: ${params.numRooms} | Guests: ${params.numGuests}`,
    `Total Amount: ${formatGhc(params.totalAmount)}`,
    `Payment Preference: ${params.paymentMethod}`,
    '',
    'Please review and confirm my reservation.',
  ].join('\n');
}

export function buildContactEnquiryWhatsAppMessage(params: {
  hotelName: string;
  fullName: string;
  phone: string;
  message: string;
}): string {
  return [
    `Hello ${params.hotelName},`,
    '',
    `Name: ${params.fullName}`,
    `Phone: ${params.phone}`,
    `Enquiry: ${params.message}`,
  ].join('\n');
}

export function todayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysDateString(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function calculateNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(`${checkIn}T00:00:00Z`).getTime();
  const end = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.max(0, Math.round((end - start) / (1000 * 60 * 60 * 24)));
}
