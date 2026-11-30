import { Check, Coffee, MessageCircle, Plane, Users, Wifi } from 'lucide-react';
import { ConferenceBookingWidget } from '../components/ConferenceBookingWidget.tsx';
import { HotelImage } from '../components/HotelImage.tsx';
import {
  MaskReveal,
  MountFade,
  Reveal,
  StaggerContainer,
  StaggerItem,
} from '../components/MotionPrimitives.tsx';
import { buildRoomWhatsAppMessage, buildWhatsAppUrl, formatGhc } from '../lib/whatsapp.ts';
import type { PublicBootstrapData, RoomSlug } from '../types/hotel.ts';

interface RoomsServicesPageProps {
  data: PublicBootstrapData;
  onSelectRoomForBooking: (roomSlug: RoomSlug) => void;
}

export function RoomsServicesPage({ data, onSelectRoomForBooking }: RoomsServicesPageProps) {
  const { rooms, conference, settings } = data;

  return (
    <div className="bg-white">
      <section className="bg-[#F8F5F0] border-b border-[#EAEAEA] py-14 md:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <MountFade y={14} duration={0.62}>
            <p className="text-xs font-ui font-semibold uppercase tracking-[0.2em] text-[#C9A45C] mb-2">
              Accommodation &amp; Facilities
            </p>
          </MountFade>
          <MountFade y={22} delay={0.1} duration={0.76}>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#1A2B3C]">
              Rooms &amp; Services
            </h1>
          </MountFade>
          <MountFade y={16} delay={0.18} duration={0.7}>
            <p className="mt-3 text-base text-[#555555] max-w-2xl">
              Three straightforward room categories and four essential guest services, backed by real-time Google Calendar
              availability.
            </p>
          </MountFade>
        </div>
      </section>

      {/* 3 Room Categories */}
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          {rooms.map((room, idx) => {
            const waUrl = buildWhatsAppUrl(settings.whatsapp, buildRoomWhatsAppMessage({ roomName: room.name }));
            return (
              <Reveal key={room.slug} delay={idx * 0.06}>
                <article className="card-luxury group border border-[#EAEAEA] rounded bg-white overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
                  <div className="lg:col-span-5 aspect-[4/3] lg:aspect-auto bg-[#F8F5F0] overflow-hidden">
                    <HotelImage
                      src={room.imageUrl}
                      alt={room.name}
                      className="img-luxury-zoom w-full h-full object-cover"
                    />
                  </div>
                  <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
                    <div>
                      <div className="flex flex-wrap items-baseline justify-between gap-3">
                        <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A2B3C]">{room.name}</h2>
                        <div className="text-xl font-bold text-[#1A2B3C] tabular-nums">
                          {formatGhc(room.pricePerNight)}
                          <span className="text-xs font-normal text-[#555555]"> / night</span>
                        </div>
                      </div>

                      <div className="mt-2 text-xs text-[#555555] flex flex-wrap items-center gap-3">
                        <span>{room.bedConfig}</span>
                        <span aria-hidden="true">·</span>
                        <span>Maximum {room.maxGuests} Guests</span>
                      </div>

                      <p className="mt-4 text-sm sm:text-base text-[#555555] leading-relaxed">{room.description}</p>

                      <div className="mt-6">
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-[#1A2B3C] mb-3">
                          Key Amenities
                        </h3>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {room.amenities.slice(0, 6).map((amenity) => (
                            <li key={amenity} className="flex items-center gap-2 text-sm text-[#555555]">
                              <Check className="w-4 h-4 text-[#C9A45C] shrink-0" />
                              <span>{amenity}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="mt-8 pt-5 border-t border-[#EAEAEA] flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onSelectRoomForBooking(room.slug)}
                        className="btn-luxury px-5 py-2.5 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#243B53] cursor-pointer"
                      >
                        Check Availability
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelectRoomForBooking(room.slug)}
                        className="btn-luxury px-5 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
                      >
                        Book Now
                      </button>
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-luxury inline-flex items-center gap-1.5 px-4 py-2.5 border border-[#EAEAEA] text-xs font-medium text-[#1A2B3C] rounded hover:bg-[#F8F5F0]"
                      >
                        <MessageCircle className="w-4 h-4 text-[#15803D]" />
                        Book on WhatsApp
                      </a>
                    </div>
                  </div>
                </article>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Only Four Hotel Services */}
      <section className="bg-[#F8F5F0] border-t border-[#EAEAEA] py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12">
          <MaskReveal>
            <h2 className="font-serif text-3xl font-bold text-[#1A2B3C]">Hotel Services</h2>
            <p className="mt-2 text-sm sm:text-base text-[#555555]">
              Practical services designed around comfort, business meetings, and easy travel in Tamale.
            </p>
          </MaskReveal>

          <StaggerContainer stagger={0.1} className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 flex items-start gap-4 h-full">
                <Coffee className="w-6 h-6 text-[#C9A45C] shrink-0 mt-1" />
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">1. Restaurant / Breakfast</h3>
                  <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                    On-site restaurant serving fresh morning breakfast and local and continental dishes throughout the day.
                    Breakfast is included with Deluxe Rooms and Executive Suites.
                  </p>
                </div>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 flex items-start gap-4 h-full">
                <Users className="w-6 h-6 text-[#C9A45C] shrink-0 mt-1" />
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">2. Conference Hall</h3>
                  <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                    Dedicated meeting and training facility with a maximum capacity of {conference.maxCapacity} people,
                    connected to its own independent Google Calendar for live availability checks below.
                  </p>
                </div>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 flex items-start gap-4 h-full">
                <Wifi className="w-6 h-6 text-[#C9A45C] shrink-0 mt-1" />
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">3. Free WiFi &amp; Parking</h3>
                  <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                    Complimentary wireless internet in all guest rooms and public areas, paired with secure on-site guest
                    parking.
                  </p>
                </div>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 flex items-start gap-4 h-full">
                <Plane className="w-6 h-6 text-[#C9A45C] shrink-0 mt-1" />
                <div>
                  <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">4. Airport Pick-up</h3>
                  <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                    Available on request for arrivals at Tamale Airport. Additional charges may apply—please mention your
                    flight details in your booking request or on WhatsApp.
                  </p>
                </div>
              </div>
            </StaggerItem>
          </StaggerContainer>

          <Reveal delay={0.1}>
            <ConferenceBookingWidget conference={conference} settings={settings} />
          </Reveal>
        </div>
      </section>
    </div>
  );
}
