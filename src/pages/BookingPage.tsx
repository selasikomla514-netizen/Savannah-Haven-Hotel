import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Clock,
  MessageCircle,
  Phone,
  Users,
} from 'lucide-react';
import { type StayQuery } from '../components/AvailabilityBar.tsx';
import { HotelImage } from '../components/HotelImage.tsx';
import {
  addDaysDateString,
  buildBookingConfirmationWhatsAppMessage,
  buildRoomWhatsAppMessage,
  buildTelUrl,
  buildWhatsAppUrl,
  calculateNights,
  formatGhc,
  todayDateString,
} from '../lib/whatsapp.ts';
import type {
  BookingRecord,
  PublicBootstrapData,
  RoomAvailabilityResult,
  RoomSlug,
} from '../types/hotel.ts';

interface BookingPageProps {
  data: PublicBootstrapData;
  initialQuery: StayQuery | null;
  onNavigate: (path: string) => void;
}

export function BookingPage({ data, initialQuery, onNavigate }: BookingPageProps) {
  const { rooms, settings } = data;
  const today = todayDateString();

  const [checkIn, setCheckIn] = useState(initialQuery?.checkIn || today);
  const [checkOut, setCheckOut] = useState(initialQuery?.checkOut || addDaysDateString(today, 1));
  const [roomSlug, setRoomSlug] = useState<RoomSlug>(initialQuery?.roomSlug || 'standard');
  const [numRooms, setNumRooms] = useState(initialQuery?.numRooms || 1);
  const [numGuests, setNumGuests] = useState(initialQuery?.numGuests || 1);

  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<RoomAvailabilityResult | null>(null);
  const [showGuestForm, setShowGuestForm] = useState(false);
  const [error, setError] = useState('');

  // Guest form state (Step 3)
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [specialRequest, setSpecialRequest] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<
    'Pay at Hotel' | 'Pay with Mobile Money after Confirmation'
  >('Pay at Hotel');

  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<BookingRecord | null>(null);

  const selectedRoom = rooms.find((r) => r.slug === roomSlug) || rooms[0];
  const maxGuestsAllowed = (selectedRoom?.maxGuests || 2) * numRooms;
  const maxRoomsAllowed = selectedRoom?.totalInventory || 6;
  const nights = calculateNights(checkIn, checkOut);
  const estimatedTotal = (selectedRoom?.pricePerNight || 0) * nights * numRooms;

  const runLiveAvailabilityCheck = async (params: StayQuery) => {
    setError('');
    setAvailability(null);
    setShowGuestForm(false);

    if (params.checkIn < today) {
      setError('Check-in date cannot be in the past.');
      return;
    }
    if (params.checkOut <= params.checkIn) {
      setError('Check-out date must be after check-in date.');
      return;
    }

    setChecking(true);
    try {
      const res = await fetch('/api/availability/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(params),
      });
      const result = await res.json();
      if (!res.ok) {
        setError(result.error || 'Unable to check availability.');
      } else {
        setAvailability(result as RoomAvailabilityResult);
      }
    } catch {
      setAvailability({
        roomSlug: params.roomSlug,
        roomName: selectedRoom?.name || '',
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        nights: calculateNights(params.checkIn, params.checkOut),
        requestedRooms: params.numRooms,
        totalInventory: selectedRoom?.totalInventory || 0,
        availableRooms: 0,
        isAvailable: false,
        calendarAvailable: false,
        pricePerNight: selectedRoom?.pricePerNight || 0,
        estimatedTotal: 0,
        errorCode: 'CALENDAR_UNREACHABLE',
        message:
          "WE'RE CURRENTLY UNABLE TO CHECK LIVE AVAILABILITY. Please contact us by phone or WhatsApp to confirm your preferred dates.",
      });
    } finally {
      setChecking(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      setCheckIn(initialQuery.checkIn);
      setCheckOut(initialQuery.checkOut);
      setRoomSlug(initialQuery.roomSlug);
      setNumRooms(initialQuery.numRooms);
      setNumGuests(initialQuery.numGuests);
      void runLiveAvailabilityCheck(initialQuery);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuery]);

  const handleCheckSubmit = (e: FormEvent) => {
    e.preventDefault();
    void runLiveAvailabilityCheck({ checkIn, checkOut, roomSlug, numGuests, numRooms });
  };

  const handleConfirmBooking = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    if (!guestName.trim() || !guestPhone.trim()) {
      setError('Full Name and Phone Number are required.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          roomSlug,
          checkIn,
          checkOut,
          numRooms,
          numGuests,
          guestName: guestName.trim(),
          guestPhone: guestPhone.trim(),
          guestEmail: guestEmail.trim(),
          specialRequest: specialRequest.trim(),
          paymentMethod,
        }),
      });
      const payload = await res.json();
      if (!res.ok) {
        setError(payload.error || 'Could not complete booking request.');
        if (payload.availability) {
          setAvailability(payload.availability as RoomAvailabilityResult);
          setShowGuestForm(false);
        }
        return;
      }
      setConfirmedBooking(payload.booking as BookingRecord);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch {
      setError('Network error while submitting your booking request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  // STEP 5 CONFIRMATION PAGE
  if (confirmedBooking) {
    const waSummary = buildBookingConfirmationWhatsAppMessage({
      hotelName: settings.hotelName,
      bookingRef: confirmedBooking.bookingRef,
      guestName: confirmedBooking.guestName,
      roomName: confirmedBooking.roomName,
      checkIn: confirmedBooking.checkIn,
      checkOut: confirmedBooking.checkOut,
      nights: confirmedBooking.nights,
      numRooms: confirmedBooking.numRooms,
      numGuests: confirmedBooking.numGuests,
      totalAmount: confirmedBooking.totalAmount,
      paymentMethod: confirmedBooking.paymentMethod,
    });

    return (
      <div className="bg-[#F8F5F0] py-14 md:py-20 min-h-[75vh]">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white border border-[#EAEAEA] rounded p-6 sm:p-10 space-y-8">
            <div className="flex items-start gap-4">
              <CheckCircle2 className="w-8 h-8 text-[#15803D] shrink-0 mt-1" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#15803D]">
                  Pending Hotel Confirmation
                </p>
                <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A2B3C] mt-1">
                  YOUR BOOKING REQUEST HAS BEEN RECEIVED!
                </h1>
                <p className="mt-3 text-sm sm:text-base text-[#555555] leading-relaxed">
                  Thank you for choosing {settings.hotelName}. Our team will review your reservation and contact you on
                  WhatsApp within 30 minutes to confirm your booking.
                </p>
              </div>
            </div>

            <div className="border-t border-b border-[#EAEAEA] py-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-xs text-[#555555] block">Booking Reference</span>
                <strong className="text-base text-[#1A2B3C] tabular-nums">{confirmedBooking.bookingRef}</strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Guest Name</span>
                <strong className="text-base text-[#1A2B3C]">{confirmedBooking.guestName}</strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Room Type</span>
                <strong className="text-[#1A2B3C]">{confirmedBooking.roomName}</strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Payment Method</span>
                <strong className="text-[#1A2B3C]">{confirmedBooking.paymentMethod}</strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Check-in Date</span>
                <strong className="text-[#1A2B3C] tabular-nums">
                  {confirmedBooking.checkIn} ({settings.checkInTime})
                </strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Check-out Date</span>
                <strong className="text-[#1A2B3C] tabular-nums">
                  {confirmedBooking.checkOut} ({settings.checkOutTime})
                </strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Stay Breakdown</span>
                <strong className="text-[#1A2B3C] tabular-nums">
                  {confirmedBooking.nights} {confirmedBooking.nights === 1 ? 'Night' : 'Nights'} ·{' '}
                  {confirmedBooking.numRooms} {confirmedBooking.numRooms === 1 ? 'Room' : 'Rooms'} ·{' '}
                  {confirmedBooking.numGuests} {confirmedBooking.numGuests === 1 ? 'Guest' : 'Guests'}
                </strong>
              </div>
              <div>
                <span className="text-xs text-[#555555] block">Total Amount</span>
                <strong className="text-xl text-[#1A2B3C] tabular-nums">
                  {formatGhc(confirmedBooking.totalAmount)}
                </strong>
              </div>
            </div>

            <div className="bg-[#F8F5F0] p-4 rounded text-xs text-[#555555] leading-relaxed">
              Note: This confirms that your booking request has been logged and your room inventory is held for review.
              Your reservation becomes officially confirmed once our front desk contacts you on WhatsApp or phone.
            </div>

            <div className="flex flex-wrap gap-3">
              <a
                href={buildWhatsAppUrl(settings.whatsapp, waSummary)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-luxury inline-flex items-center gap-2 px-6 py-3 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249]"
              >
                <MessageCircle className="w-4 h-4" />
                Open WhatsApp Confirmation Summary
              </a>
              <button
                type="button"
                onClick={() => onNavigate('/')}
                className="btn-luxury px-5 py-3 border border-[#EAEAEA] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#F8F5F0] cursor-pointer"
              >
                Return to Homepage
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F8F5F0] min-h-[80vh] py-12 md:py-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <p className="text-xs font-ui font-semibold uppercase tracking-[0.2em] text-[#C9A45C] mb-1.5">
            Fast 1-Minute Reservation
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#1A2B3C]">
            Check Live Availability &amp; Book
          </h1>
          <p className="mt-2 text-sm text-[#555555]">
            Live room inventory is checked directly against our Google Calendar system. Check-in: {settings.checkInTime}{' '}
            · Check-out: {settings.checkOutTime}.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Main Left Column: Steps 1 -> 2 -> 3 */}
          <div className="lg:col-span-8 space-y-6">
            {/* Step 1: Select Stay Details */}
            <form onSubmit={handleCheckSubmit} className="bg-white border border-[#EAEAEA] rounded p-6 space-y-5">
              <div className="flex items-center justify-between border-b border-[#EAEAEA] pb-3">
                <h2 className="font-serif text-xl font-bold text-[#1A2B3C]">1. Select Stay Details</h2>
                <span className="text-xs text-[#555555] tabular-nums">
                  {nights} {nights === 1 ? 'night' : 'nights'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="book-checkin" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Check-in Date *
                  </label>
                  <input
                    id="book-checkin"
                    type="date"
                    min={today}
                    value={checkIn}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCheckIn(val);
                      if (checkOut <= val) setCheckOut(addDaysDateString(val, 1));
                      setAvailability(null);
                      setShowGuestForm(false);
                    }}
                    className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="book-checkout" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Check-out Date *
                  </label>
                  <input
                    id="book-checkout"
                    type="date"
                    min={addDaysDateString(checkIn, 1)}
                    value={checkOut}
                    onChange={(e) => {
                      setCheckOut(e.target.value);
                      setAvailability(null);
                      setShowGuestForm(false);
                    }}
                    className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="book-room" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Room Type *
                  </label>
                  <select
                    id="book-room"
                    value={roomSlug}
                    onChange={(e) => {
                      const nextSlug = e.target.value as RoomSlug;
                      setRoomSlug(nextSlug);
                      const nextRoom = rooms.find((r) => r.slug === nextSlug);
                      if (nextRoom) {
                        const clampedRooms = Math.min(numRooms, nextRoom.totalInventory);
                        setNumRooms(clampedRooms);
                        setNumGuests((g) => Math.min(g, nextRoom.maxGuests * clampedRooms));
                      }
                      setAvailability(null);
                      setShowGuestForm(false);
                    }}
                    className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                  >
                    {rooms.map((r) => (
                      <option key={r.slug} value={r.slug}>
                        {r.name} — {formatGhc(r.pricePerNight)}/night
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="book-rooms" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                      Rooms
                    </label>
                    <select
                      id="book-rooms"
                      value={numRooms}
                      onChange={(e) => {
                        const count = Number(e.target.value);
                        setNumRooms(count);
                        if (selectedRoom) setNumGuests((g) => Math.min(g, selectedRoom.maxGuests * count));
                        setAvailability(null);
                        setShowGuestForm(false);
                      }}
                      className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                    >
                      {Array.from({ length: maxRoomsAllowed }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Room' : 'Rooms'}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="book-guests" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                      Guests
                    </label>
                    <select
                      id="book-guests"
                      value={numGuests}
                      onChange={(e) => setNumGuests(Number(e.target.value))}
                      className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                    >
                      {Array.from({ length: maxGuestsAllowed }, (_, i) => i + 1).map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? 'Guest' : 'Guests'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                <div className="text-xs text-[#555555] flex flex-wrap items-center gap-4">
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-[#C9A45C]" />
                    Check-in {settings.checkInTime} / Check-out {settings.checkOutTime}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#C9A45C]" />
                    Max {selectedRoom?.maxGuests} guests/room
                  </span>
                </div>

                <button
                  type="submit"
                  disabled={checking}
                  className="btn-luxury px-6 py-3 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] disabled:opacity-60 cursor-pointer"
                >
                  {checking ? 'Checking Live Calendar...' : 'Check Live Availability'}
                </button>
              </div>
            </form>

            {error && (
              <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-[#B91C1C] flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {/* Step 2: Live Availability Result */}
            {availability && !availability.calendarAvailable && (
              <div className="bg-white border border-[#EAEAEA] rounded p-6 space-y-4">
                <div className="flex items-start gap-3 text-[#1A2B3C]">
                  <AlertCircle className="w-6 h-6 text-[#C9A45C] shrink-0 mt-0.5" />
                  <div>
                    <h2 className="font-serif text-lg font-bold">
                      WE&apos;RE CURRENTLY UNABLE TO CHECK LIVE AVAILABILITY.
                    </h2>
                    <p className="text-sm text-[#555555] mt-1">
                      Please contact us by phone or WhatsApp to confirm your preferred dates.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <a
                    href={buildTelUrl(settings.phone)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded"
                  >
                    <Phone className="w-4 h-4" />
                    Call Hotel
                  </a>
                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsapp,
                      buildRoomWhatsAppMessage({
                        roomName: selectedRoom?.name || '',
                        checkIn,
                        checkOut,
                        guests: numGuests,
                        rooms: numRooms,
                      })
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded"
                  >
                    <MessageCircle className="w-4 h-4" />
                    WhatsApp Hotel
                  </a>
                </div>
              </div>
            )}

            {availability && availability.calendarAvailable && !availability.isAvailable && (
              <div className="bg-white border border-red-200 rounded p-6 space-y-4">
                <div className="flex items-start gap-3 text-[#B91C1C]">
                  <AlertCircle className="w-6 h-6 shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider">NOT AVAILABLE</div>
                    <p className="text-sm mt-1 text-[#1A2B3C]">{availability.message}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => document.getElementById('book-checkin')?.focus()}
                    className="px-4 py-2.5 border border-[#EAEAEA] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#F8F5F0] cursor-pointer"
                  >
                    Try Different Dates
                  </button>
                  <button
                    type="button"
                    onClick={() => document.getElementById('book-room')?.focus()}
                    className="px-4 py-2.5 border border-[#EAEAEA] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#F8F5F0] cursor-pointer"
                  >
                    Check Another Room Type
                  </button>
                  <a
                    href={buildWhatsAppUrl(
                      settings.whatsapp,
                      buildRoomWhatsAppMessage({
                        roomName: selectedRoom?.name || '',
                        checkIn,
                        checkOut,
                        guests: numGuests,
                        rooms: numRooms,
                      })
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Contact Us on WhatsApp
                  </a>
                </div>
              </div>
            )}

            {availability && availability.calendarAvailable && availability.isAvailable && (
              <div className="bg-white border border-green-300 rounded p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3 text-[#15803D]">
                    <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" />
                    <div>
                      <div className="text-xs font-bold uppercase tracking-wider">AVAILABLE</div>
                      <p className="text-base font-semibold text-[#1A2B3C] mt-0.5">{availability.message}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-[#555555]">Estimated Total</div>
                    <div className="text-2xl font-bold text-[#1A2B3C] tabular-nums">
                      {formatGhc(availability.estimatedTotal)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#F8F5F0] p-4 rounded text-xs">
                  <div>
                    <span className="text-[#555555] block">Room Type</span>
                    <strong className="text-[#1A2B3C]">{availability.roomName}</strong>
                  </div>
                  <div>
                    <span className="text-[#555555] block">Dates</span>
                    <strong className="text-[#1A2B3C] tabular-nums">
                      {availability.checkIn} → {availability.checkOut}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#555555] block">Stay</span>
                    <strong className="text-[#1A2B3C] tabular-nums">
                      {availability.nights} {availability.nights === 1 ? 'night' : 'nights'} · {numRooms}{' '}
                      {numRooms === 1 ? 'room' : 'rooms'}
                    </strong>
                  </div>
                  <div>
                    <span className="text-[#555555] block">Rate / Night</span>
                    <strong className="text-[#1A2B3C] tabular-nums">{formatGhc(availability.pricePerNight)}</strong>
                  </div>
                </div>

                {!showGuestForm && (
                  <button
                    type="button"
                    onClick={() => setShowGuestForm(true)}
                    className="btn-luxury w-full sm:w-auto px-7 py-3 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
                  >
                    Continue to Booking
                  </button>
                )}
              </div>
            )}

            {/* Steps 3 & 4: Guest Information & Confirm Booking */}
            {showGuestForm && availability?.isAvailable && (
              <form onSubmit={handleConfirmBooking} className="bg-white border border-[#EAEAEA] rounded p-6 space-y-5">
                <h2 className="font-serif text-xl font-bold text-[#1A2B3C] border-b border-[#EAEAEA] pb-3">
                  2. Guest Information &amp; Confirmation
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="guest-name" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="guest-name"
                      type="text"
                      value={guestName}
                      onChange={(e) => setGuestName(e.target.value)}
                      placeholder="e.g. Samuel Fuseini"
                      className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="guest-phone" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                      Phone Number (WhatsApp preferred) *
                    </label>
                    <input
                      id="guest-phone"
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => setGuestPhone(e.target.value)}
                      placeholder="e.g. +233 55 701 3291"
                      className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="guest-email" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Email Address (Optional)
                  </label>
                  <input
                    id="guest-email"
                    type="email"
                    value={guestEmail}
                    onChange={(e) => setGuestEmail(e.target.value)}
                    placeholder="e.g. amina.yakubu@gmail.com"
                    className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
                  />
                </div>

                <div>
                  <label htmlFor="guest-req" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                    Special Request (Optional)
                  </label>
                  <textarea
                    id="guest-req"
                    rows={2}
                    value={specialRequest}
                    onChange={(e) => setSpecialRequest(e.target.value)}
                    placeholder="Late arrival time, airport pick-up request, bedding preference..."
                    className="w-full p-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#1A2B3C] mb-2">Payment Preference</span>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(
                      ['Pay at Hotel', 'Pay with Mobile Money after Confirmation'] as const
                    ).map((option) => (
                      <label
                        key={option}
                        className={`p-3.5 border rounded cursor-pointer flex items-center gap-2.5 text-sm ${
                          paymentMethod === option
                            ? 'border-[#C9A45C] bg-[#F8F5F0] text-[#1A2B3C] font-medium'
                            : 'border-[#EAEAEA] text-[#555555]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentMethod"
                          value={option}
                          checked={paymentMethod === option}
                          onChange={() => setPaymentMethod(option)}
                          className="accent-[#1A2B3C]"
                        />
                        <span>{option}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="p-4 bg-[#F8F5F0] border border-[#EAEAEA] rounded flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-[#555555]">
                    {formatGhc(availability.pricePerNight)} × {availability.nights} night(s) × {numRooms} room(s)
                  </div>
                  <div className="text-lg font-bold text-[#1A2B3C] tabular-nums">
                    Total: {formatGhc(availability.estimatedTotal)}
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="btn-luxury w-full py-3.5 px-6 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? 'Confirming Availability & Saving Request...' : 'Confirm Booking'}
                </button>
              </form>
            )}
          </div>

          {/* Right Summary Card */}
          <aside className="lg:col-span-4 bg-white border border-[#EAEAEA] rounded overflow-hidden sticky top-24">
            {selectedRoom && (
              <>
                <div className="group aspect-[4/3] bg-[#F8F5F0] overflow-hidden">
                  <HotelImage
                    src={selectedRoom.imageUrl}
                    alt={selectedRoom.name}
                    className="img-luxury-zoom w-full h-full object-cover"
                  />
                </div>
                <div className="p-6 space-y-4">
                  <div>
                    <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">{selectedRoom.name}</h3>
                    <p className="text-xs text-[#555555] mt-1">
                      {selectedRoom.bedConfig} · Max {selectedRoom.maxGuests} Guests per room
                    </p>
                  </div>

                  <div className="border-t border-[#EAEAEA] pt-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#555555]">Rate per night</span>
                      <span className="font-medium text-[#1A2B3C] tabular-nums">
                        {formatGhc(selectedRoom.pricePerNight)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#555555]">Nights</span>
                      <span className="font-medium text-[#1A2B3C] tabular-nums">{nights}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#555555]">Rooms</span>
                      <span className="font-medium text-[#1A2B3C] tabular-nums">{numRooms}</span>
                    </div>
                    <div className="border-t border-[#EAEAEA] pt-2 flex justify-between text-base font-bold text-[#1A2B3C]">
                      <span>Estimated Total</span>
                      <span className="tabular-nums">{formatGhc(estimatedTotal)}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[#EAEAEA]">
                    <a
                      href={buildWhatsAppUrl(
                        settings.whatsapp,
                        buildRoomWhatsAppMessage({
                          roomName: selectedRoom.name,
                          checkIn,
                          checkOut,
                          guests: numGuests,
                          rooms: numRooms,
                        })
                      )}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-luxury w-full py-2.5 px-4 border border-[#EAEAEA] text-xs font-medium text-[#1A2B3C] rounded flex items-center justify-center gap-2 hover:bg-[#F8F5F0]"
                    >
                      <MessageCircle className="w-4 h-4 text-[#15803D]" />
                      Book on WhatsApp Instead
                    </a>
                  </div>

                  <div className="text-xs text-[#555555] flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-[#C9A45C] shrink-0" />
                    <span>No hidden fees or online card charges.</span>
                  </div>
                </div>
              </>
            )}
          </aside>
        </div>
      </div>
    </div>
  );
}
