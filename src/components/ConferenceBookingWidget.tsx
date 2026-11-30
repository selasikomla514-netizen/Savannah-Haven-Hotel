import { useState, type FormEvent } from 'react';
import { AlertCircle, Calendar, CheckCircle2, MessageCircle, Phone, Users } from 'lucide-react';
import { buildTelUrl, buildWhatsAppUrl, formatGhc, todayDateString } from '../lib/whatsapp.ts';
import type {
  ConferenceAvailabilityResult,
  ConferenceBookingRecord,
  ConferenceHallSettings,
  ConferencePeriod,
  HotelSettings,
} from '../types/hotel.ts';

interface ConferenceBookingWidgetProps {
  conference: ConferenceHallSettings;
  settings: HotelSettings;
}

export function ConferenceBookingWidget({ conference, settings }: ConferenceBookingWidgetProps) {
  const today = todayDateString();
  const [eventDate, setEventDate] = useState(today);
  const [period, setPeriod] = useState<ConferencePeriod>('Full Day');
  const [attendees, setAttendees] = useState<number>(25);
  const [checking, setChecking] = useState(false);
  const [availability, setAvailability] = useState<ConferenceAvailabilityResult | null>(null);
  const [error, setError] = useState('');

  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<ConferenceBookingRecord | null>(null);

  const selectedPrice =
    period === 'Morning'
      ? conference.morningPrice
      : period === 'Afternoon'
      ? conference.afternoonPrice
      : conference.fullDayPrice;

  const handleCheck = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setAvailability(null);
    setConfirmedBooking(null);

    if (!eventDate || eventDate < today) {
      setError('Please select a current or future event date.');
      return;
    }
    if (attendees < 1 || attendees > conference.maxCapacity) {
      setError(`Attendees must be between 1 and ${conference.maxCapacity} people.`);
      return;
    }

    setChecking(true);
    try {
      const res = await fetch('/api/availability/conference', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventDate, period, attendees }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Unable to check conference hall availability.');
      } else {
        setAvailability(data as ConferenceAvailabilityResult);
      }
    } catch {
      setError('Network error while checking Conference Hall calendar.');
    } finally {
      setChecking(false);
    }
  };

  const handleSubmitBooking = async (e: FormEvent) => {
    e.preventDefault();
    if (!guestName.trim() || !guestPhone.trim()) {
      setError('Full Name and Phone Number are required.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await fetch('/api/conference-bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ eventDate, period, attendees, guestName, guestPhone, message }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Could not submit conference booking request.');
      } else {
        setConfirmedBooking(data.booking as ConferenceBookingRecord);
      }
    } catch {
      setError('Network error submitting conference hall booking.');
    } finally {
      setSubmitting(false);
    }
  };

  if (confirmedBooking) {
    const waText = [
      `Hello ${settings.hotelName}, I submitted a Conference Hall booking request:`,
      `Ref: ${confirmedBooking.bookingRef}`,
      `Date: ${confirmedBooking.eventDate} (${confirmedBooking.period})`,
      `Attendees: ${confirmedBooking.attendees}`,
      `Total: ${formatGhc(confirmedBooking.totalAmount)}`,
    ].join('\n');

    return (
      <div className="bg-white border border-[#EAEAEA] rounded p-6 md:p-8 space-y-5">
        <div className="flex items-start gap-3 text-[#15803D]">
          <CheckCircle2 className="w-6 h-6 shrink-0 mt-0.5" />
          <div>
            <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">
              Conference Hall Request Received
            </h3>
            <p className="text-sm text-[#555555] mt-1">
              Thank you for choosing {settings.hotelName}. Our events coordinator will review your request and reach out
              on WhatsApp within 30 minutes to confirm your booking.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#F8F5F0] p-4 rounded text-sm">
          <div>
            <span className="text-[#555555]">Booking Reference:</span>{' '}
            <strong className="text-[#1A2B3C] tabular-nums">{confirmedBooking.bookingRef}</strong>
          </div>
          <div>
            <span className="text-[#555555]">Event Date:</span>{' '}
            <strong className="text-[#1A2B3C] tabular-nums">{confirmedBooking.eventDate}</strong>
          </div>
          <div>
            <span className="text-[#555555]">Session:</span>{' '}
            <strong className="text-[#1A2B3C]">{confirmedBooking.period}</strong>
          </div>
          <div>
            <span className="text-[#555555]">Attendees:</span>{' '}
            <strong className="text-[#1A2B3C] tabular-nums">{confirmedBooking.attendees}</strong>
          </div>
          <div>
            <span className="text-[#555555]">Estimated Rate:</span>{' '}
            <strong className="text-[#1A2B3C] tabular-nums">{formatGhc(confirmedBooking.totalAmount)}</strong>
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <a
            href={buildWhatsAppUrl(settings.whatsapp, waText)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-sm font-semibold rounded hover:bg-[#B89249] transition-colors"
          >
            <MessageCircle className="w-4 h-4" />
            Send Details on WhatsApp
          </a>
          <button
            type="button"
            onClick={() => {
              setConfirmedBooking(null);
              setAvailability(null);
            }}
            className="px-4 py-2.5 border border-[#EAEAEA] text-sm font-medium text-[#1A2B3C] rounded hover:bg-[#F8F5F0] transition-colors cursor-pointer"
          >
            Check Another Date
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white border border-[#EAEAEA] rounded p-6 md:p-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#EAEAEA] pb-4">
        <div>
          <h3 className="font-serif text-2xl font-semibold text-[#1A2B3C]">Book the Conference Hall</h3>
          <p className="text-sm text-[#555555] mt-1">
            Live availability checked directly against our dedicated Conference Hall Google Calendar. Maximum{' '}
            {conference.maxCapacity} attendees.
          </p>
        </div>
        <div className="text-right text-sm">
          <div className="text-xs text-[#555555]">Selected Rate</div>
          <div className="text-lg font-semibold text-[#1A2B3C] tabular-nums">{formatGhc(selectedPrice)}</div>
        </div>
      </div>

      <form onSubmit={handleCheck} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div>
          <label htmlFor="conf-date" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Event Date
          </label>
          <input
            id="conf-date"
            type="date"
            min={today}
            value={eventDate}
            onChange={(e) => {
              setEventDate(e.target.value);
              setAvailability(null);
            }}
            className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
            required
          />
        </div>

        <div>
          <label htmlFor="conf-period" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Booking Period
          </label>
          <select
            id="conf-period"
            value={period}
            onChange={(e) => {
              setPeriod(e.target.value as ConferencePeriod);
              setAvailability(null);
            }}
            className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
          >
            <option value="Morning">Morning (8:00 AM – 12:30 PM) · {formatGhc(conference.morningPrice)}</option>
            <option value="Afternoon">Afternoon (1:30 PM – 6:00 PM) · {formatGhc(conference.afternoonPrice)}</option>
            <option value="Full Day">Full Day (8:00 AM – 6:00 PM) · {formatGhc(conference.fullDayPrice)}</option>
          </select>
        </div>

        <div>
          <label htmlFor="conf-attendees" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Number of Attendees (Max {conference.maxCapacity})
          </label>
          <input
            id="conf-attendees"
            type="number"
            min={1}
            max={conference.maxCapacity}
            value={attendees}
            onChange={(e) => setAttendees(Number(e.target.value))}
            className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] tabular-nums"
            required
          />
        </div>

          <button
            type="submit"
            disabled={checking}
            className="btn-luxury h-11 px-5 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#243B53] disabled:opacity-60 cursor-pointer"
          >
            {checking ? 'Checking Calendar...' : 'Check Hall Availability'}
          </button>
      </form>

      {error && (
        <div className="p-4 bg-red-50 border border-red-200 rounded text-sm text-[#B91C1C] flex items-start gap-2.5">
          <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {availability && !availability.calendarAvailable && (
        <div className="p-5 bg-[#F8F5F0] border border-[#EAEAEA] rounded space-y-3">
          <div className="flex items-start gap-2.5 text-[#1A2B3C]">
            <AlertCircle className="w-5 h-5 text-[#C9A45C] shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm uppercase tracking-wide">
                WE&apos;RE CURRENTLY UNABLE TO CHECK LIVE AVAILABILITY.
              </p>
              <p className="text-sm text-[#555555] mt-1">
                Please contact us by phone or WhatsApp to confirm your preferred dates for the Conference Hall.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <a
              href={buildTelUrl(settings.phone)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded"
            >
              <Phone className="w-4 h-4" />
              Call Hotel
            </a>
            <a
              href={buildWhatsAppUrl(
                settings.whatsapp,
                `Hello ${settings.hotelName}, I would like to check Conference Hall availability for ${eventDate} (${period}, ${attendees} attendees).`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Hotel
            </a>
          </div>
        </div>
      )}

      {availability && availability.calendarAvailable && !availability.isAvailable && (
        <div className="p-5 bg-red-50 border border-red-200 rounded space-y-3">
          <div className="flex items-start gap-2.5 text-[#B91C1C]">
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-sm">NOT AVAILABLE</p>
              <p className="text-sm mt-1">{availability.message}</p>
            </div>
          </div>
          <a
            href={buildWhatsAppUrl(
              settings.whatsapp,
              `Hello ${settings.hotelName}, I saw the Conference Hall is booked for ${eventDate} (${period}). Could you help us find an alternative slot?`
            )}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded"
          >
            <MessageCircle className="w-4 h-4" />
            Contact Us on WhatsApp
          </a>
        </div>
      )}

      {availability && availability.calendarAvailable && availability.isAvailable && (
        <form onSubmit={handleSubmitBooking} className="border-t border-[#EAEAEA] pt-6 space-y-4">
          <div className="p-4 bg-green-50 border border-green-200 rounded flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-[#15803D]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <div>
                <span className="font-semibold text-sm">AVAILABLE — </span>
                <span className="text-sm">{availability.message}</span>
              </div>
            </div>
            <div className="text-sm font-semibold text-[#1A2B3C] tabular-nums">
              Rate: {formatGhc(availability.price)}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="conf-name" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                Full Name *
              </label>
              <input
                id="conf-name"
                type="text"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                placeholder="e.g. Ibrahim Alhassan"
                className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C]"
                required
              />
            </div>
            <div>
              <label htmlFor="conf-phone" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
                Phone Number *
              </label>
              <input
                id="conf-phone"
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
            <label htmlFor="conf-msg" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
              Optional Message (Seating layout, projector, refreshment needs)
            </label>
            <textarea
              id="conf-msg"
              rows={2}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full p-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
              placeholder="e.g. U-shape seating for 35 delegates with morning tea and projector setup"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs text-[#555555] flex items-center gap-4">
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#C9A45C]" /> {eventDate} ({period})
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-[#C9A45C]" /> {attendees} Guests
              </span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="btn-luxury px-6 py-3 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] disabled:opacity-60 cursor-pointer"
            >
              {submitting ? 'Submitting Request...' : 'Submit Conference Request'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
