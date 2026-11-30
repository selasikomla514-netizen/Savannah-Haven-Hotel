import { useState, type FormEvent } from 'react';
import { CalendarDays, Users } from 'lucide-react';
import { addDaysDateString, todayDateString } from '../lib/whatsapp.ts';
import type { RoomCategory, RoomSlug } from '../types/hotel.ts';

export interface StayQuery {
  checkIn: string;
  checkOut: string;
  roomSlug: RoomSlug;
  numGuests: number;
  numRooms: number;
}

interface AvailabilityBarProps {
  rooms: RoomCategory[];
  initialQuery?: Partial<StayQuery>;
  onCheckAvailability: (query: StayQuery) => void;
  isChecking?: boolean;
}

export function AvailabilityBar({ rooms, initialQuery, onCheckAvailability, isChecking = false }: AvailabilityBarProps) {
  const today = todayDateString();
  const [checkIn, setCheckIn] = useState(initialQuery?.checkIn || today);
  const [checkOut, setCheckOut] = useState(initialQuery?.checkOut || addDaysDateString(today, 1));
  const [roomSlug, setRoomSlug] = useState<RoomSlug>(initialQuery?.roomSlug || 'standard');
  const [numRooms, setNumRooms] = useState<number>(initialQuery?.numRooms || 1);
  const [numGuests, setNumGuests] = useState<number>(initialQuery?.numGuests || 1);
  const [error, setError] = useState<string>('');

  const selectedRoom = rooms.find((r) => r.slug === roomSlug) || rooms[0];
  const maxGuestsAllowed = (selectedRoom?.maxGuests || 2) * numRooms;
  const maxRoomsAllowed = selectedRoom?.totalInventory || 6;

  const handleCheckInChange = (val: string) => {
    setCheckIn(val);
    setError('');
    if (checkOut <= val) {
      setCheckOut(addDaysDateString(val, 1));
    }
  };

  const handleRoomTypeChange = (slug: RoomSlug) => {
    setRoomSlug(slug);
    setError('');
    const nextRoom = rooms.find((r) => r.slug === slug);
    if (nextRoom) {
      const clampedRooms = Math.min(numRooms, nextRoom.totalInventory);
      setNumRooms(clampedRooms);
      setNumGuests((g) => Math.min(g, nextRoom.maxGuests * clampedRooms));
    }
  };

  const handleNumRoomsChange = (count: number) => {
    setNumRooms(count);
    setError('');
    if (selectedRoom) {
      setNumGuests((g) => Math.min(g, selectedRoom.maxGuests * count));
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!checkIn || !checkOut) {
      setError('Please choose both check-in and check-out dates.');
      return;
    }
    if (checkIn < today) {
      setError('Check-in date cannot be in the past.');
      return;
    }
    if (checkOut <= checkIn) {
      setError('Check-out date must be at least one night after check-in.');
      return;
    }
    if (numGuests > maxGuestsAllowed) {
      setError(`${selectedRoom?.name} allows up to ${maxGuestsAllowed} guests for ${numRooms} room(s).`);
      return;
    }
    setError('');
    onCheckAvailability({ checkIn, checkOut, roomSlug, numGuests, numRooms });
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-[#EAEAEA] shadow-sm rounded p-5 md:p-6"
      aria-label="Room availability search"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4 items-end">
        <div>
          <label htmlFor="bar-checkin" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Check-in Date
          </label>
          <div className="relative">
            <input
              id="bar-checkin"
              type="date"
              min={today}
              value={checkIn}
              onChange={(e) => handleCheckInChange(e.target.value)}
              className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] bg-white focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="bar-checkout" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Check-out Date
          </label>
          <input
            id="bar-checkout"
            type="date"
            min={addDaysDateString(checkIn, 1)}
            value={checkOut}
            onChange={(e) => {
              setCheckOut(e.target.value);
              setError('');
            }}
            className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] bg-white focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
            required
          />
        </div>

        <div>
          <label htmlFor="bar-room" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Room Type
          </label>
          <select
            id="bar-room"
            value={roomSlug}
            onChange={(e) => handleRoomTypeChange(e.target.value as RoomSlug)}
            className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] bg-white focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
          >
            {rooms.map((r) => (
              <option key={r.slug} value={r.slug}>
                {r.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="bar-guests" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Guests
          </label>
          <div className="relative">
            <select
              id="bar-guests"
              value={numGuests}
              onChange={(e) => setNumGuests(Number(e.target.value))}
              className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] bg-white focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
            >
              {Array.from({ length: maxGuestsAllowed }, (_, idx) => idx + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'Guest' : 'Guests'}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="bar-rooms" className="block text-xs font-medium text-[#1A2B3C] mb-1.5">
            Rooms
          </label>
          <select
            id="bar-rooms"
            value={numRooms}
            onChange={(e) => handleNumRoomsChange(Number(e.target.value))}
            className="w-full h-11 px-3 border border-[#EAEAEA] rounded text-sm text-[#1A2B3C] bg-white focus:outline-none focus:border-[#C9A45C] transition-colors duration-250"
          >
            {Array.from({ length: maxRoomsAllowed }, (_, idx) => idx + 1).map((n) => (
              <option key={n} value={n}>
                {n} {n === 1 ? 'Room' : 'Rooms'}
              </option>
            ))}
          </select>
        </div>

        <div>
          <button
            type="submit"
            disabled={isChecking}
            className="btn-luxury w-full h-11 px-4 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] disabled:opacity-60 whitespace-nowrap cursor-pointer"
          >
            {isChecking ? 'Checking...' : 'Check Availability'}
          </button>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#555555]">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#C9A45C]" />
            Check-in: 2:00 PM · Check-out: 12:00 PM
          </span>
          <span className="hidden sm:inline-flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#C9A45C]" />
            Up to {selectedRoom?.maxGuests} guests per {selectedRoom?.name}
          </span>
        </div>
        {error && <p className="text-[#B91C1C] font-medium">{error}</p>}
      </div>
    </form>
  );
}
