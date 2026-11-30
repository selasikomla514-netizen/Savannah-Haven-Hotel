import { motion } from 'motion/react';
import { BedDouble, HeartHandshake, MapPin, MessageCircle, Users } from 'lucide-react';
import { AvailabilityBar, type StayQuery } from '../components/AvailabilityBar.tsx';
import { HotelImage } from '../components/HotelImage.tsx';
import { HotelMap } from '../components/HotelMap.tsx';
import {
  EDITORIAL_EASE,
  MaskReveal,
  MountFade,
  Reveal,
  StaggerContainer,
  StaggerItem,
} from '../components/MotionPrimitives.tsx';
import { buildRoomWhatsAppMessage, buildWhatsAppUrl, formatGhc } from '../lib/whatsapp.ts';
import type { PublicBootstrapData, RoomSlug } from '../types/hotel.ts';

interface HomePageProps {
  data: PublicBootstrapData;
  onNavigate: (path: string) => void;
  onStartBooking: (query: StayQuery) => void;
  onSelectRoomForBooking: (roomSlug: RoomSlug) => void;
}

export function HomePage({
  data,
  onNavigate,
  onStartBooking,
  onSelectRoomForBooking,
}: HomePageProps) {
  const { settings, rooms, gallery, testimonials, mapsApiKey, heroImageUrl } = data;
  const previewGallery = gallery.slice(0, 6);

  return (
    <div>
      {/* Section 1: Hero */}
      <section className="relative bg-[#1A2B3C] overflow-hidden">
        <div className="relative min-h-[540px] lg:min-h-[600px] flex items-center">
          <motion.div
            initial={{ opacity: 0.72, scale: 1.045 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.98, ease: EDITORIAL_EASE }}
            className="absolute inset-0 w-full h-full"
          >
            <HotelImage
              src={heroImageUrl}
              alt={`${settings.hotelName} exterior in Tamale, Ghana`}
              loading="eager"
              className="w-full h-full object-cover"
            />
          </motion.div>
          <div
            className="absolute inset-0 bg-[#1A2B3C]/65"
            aria-hidden="true"
          />
          <div className="relative z-10 max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-20 lg:py-24">
            <div className="max-w-2xl">
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.62, delay: 0.08, ease: EDITORIAL_EASE }}
                className="text-xs font-ui font-semibold uppercase tracking-[0.2em] text-[#C9A45C] mb-3"
              >
                Tamale, Northern Region · Ghana
              </motion.p>
              <div className="overflow-hidden">
                <motion.h1
                  initial={{ opacity: 0, y: 26 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.78, delay: 0.16, ease: EDITORIAL_EASE }}
                  className="font-serif text-4xl sm:text-5xl lg:text-[54px] font-bold text-white leading-[1.12] text-balance"
                >
                  A Comfortable Stay in the Heart of Tamale.
                </motion.h1>
              </div>
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.72, delay: 0.28, ease: EDITORIAL_EASE }}
                className="mt-5 text-base sm:text-lg text-white/90 leading-relaxed max-w-xl"
              >
                Experience comfortable accommodation, warm Ghanaian hospitality, and convenient facilities designed to
                make every stay relaxing.
              </motion.p>
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.68, delay: 0.38, ease: EDITORIAL_EASE }}
                className="mt-8 flex flex-wrap items-center gap-4"
              >
                <button
                  type="button"
                  onClick={() => onNavigate('/book')}
                  className="btn-luxury px-7 py-3.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
                >
                  Check Availability
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('/contact')}
                  className="btn-luxury px-7 py-3.5 border border-white/80 text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-white hover:text-[#1A2B3C] cursor-pointer"
                >
                  Contact Us
                </button>
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Availability Booking Bar */}
      <section className="relative z-20 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-10 md:-mt-12">
        <MountFade delay={0.32} y={20} duration={0.72}>
          <AvailabilityBar rooms={rooms} onCheckAvailability={onStartBooking} />
        </MountFade>
      </section>

      {/* Section 3: Welcome Message */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <MaskReveal>
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#1A2B3C]">
              Welcome to {settings.hotelName}
            </h2>
          </MaskReveal>
          <Reveal delay={0.12}>
            <p className="mt-5 text-base text-[#555555] leading-relaxed">
              Whether you are visiting Tamale for business, development work, or a family visit, {settings.hotelName}{' '}
              provides spotless rooms, attentive Ghanaian hospitality, and a peaceful place to unwind. Conveniently
              situated in Tamale, our team is ready to make your stay comfortable, reliable, and effortless from arrival
              to check-out.
            </p>
          </Reveal>
        </div>
      </section>

      {/* Section 4: Featured Rooms (Only 3 Categories) */}
      <section className="bg-[#F8F5F0] py-16 md:py-24 border-y border-[#EAEAEA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#1A2B3C]">Our Guest Rooms</h2>
              <p className="mt-2 text-sm sm:text-base text-[#555555]">
                Three thoughtfully prepared room categories, priced transparently in Ghana Cedis (GH₵).
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/rooms')}
              className="text-sm font-medium text-[#1A2B3C] underline underline-offset-4 hover:text-[#C9A45C] transition-colors duration-250 self-start md:self-auto cursor-pointer"
            >
              View All Rooms &amp; Services
            </button>
          </Reveal>

          <StaggerContainer stagger={0.12} className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {rooms.map((room) => {
              const waMsg = buildRoomWhatsAppMessage({ roomName: room.name });
              return (
                <StaggerItem key={room.slug} className="flex">
                  <article className="card-luxury group bg-white border border-[#EAEAEA] rounded overflow-hidden flex flex-col w-full">
                    <div className="aspect-[4/3] w-full overflow-hidden bg-[#F8F5F0]">
                      <HotelImage
                        src={room.imageUrl}
                        alt={room.name}
                        className="img-luxury-zoom w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-6 flex-1 flex flex-col">
                      <div className="flex items-baseline justify-between gap-3">
                        <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">{room.name}</h3>
                        <span className="text-base font-semibold text-[#1A2B3C] tabular-nums shrink-0">
                          {formatGhc(room.pricePerNight)}
                          <span className="text-xs font-normal text-[#555555]"> / night</span>
                        </span>
                      </div>

                      <div className="mt-2 text-xs text-[#555555] flex items-center gap-2">
                        <span>{room.bedConfig}</span>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5 text-[#C9A45C]" />
                          Max {room.maxGuests} Guests
                        </span>
                      </div>

                      <p className="mt-3 text-sm text-[#555555] leading-relaxed flex-1">{room.description}</p>

                      <div className="mt-6 pt-4 border-t border-[#EAEAEA] space-y-2.5">
                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => onNavigate('/rooms')}
                            className="btn-luxury py-2.5 px-3 border border-[#EAEAEA] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#F8F5F0] cursor-pointer"
                          >
                            View Details
                          </button>
                          <button
                            type="button"
                            onClick={() => onSelectRoomForBooking(room.slug)}
                            className="btn-luxury py-2.5 px-3 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
                          >
                            Book Now
                          </button>
                        </div>
                        <a
                          href={buildWhatsAppUrl(settings.whatsapp, waMsg)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-luxury w-full py-2 px-3 border border-[#EAEAEA] text-[#555555] hover:text-[#1A2B3C] text-xs font-medium rounded flex items-center justify-center gap-1.5 hover:bg-[#F8F5F0]"
                        >
                          <MessageCircle className="w-3.5 h-3.5 text-[#15803D]" />
                          Book on WhatsApp
                        </a>
                      </div>
                    </div>
                  </article>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </div>
      </section>

      {/* Section 5: Why Choose Us? (Only 3 Benefits) */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <MaskReveal className="text-center max-w-xl mx-auto mb-12">
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#1A2B3C]">Why Choose Us?</h2>
          </MaskReveal>

          <StaggerContainer stagger={0.12} className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <StaggerItem>
              <div className="card-luxury p-6 border border-[#EAEAEA] rounded bg-white h-full">
                <BedDouble className="w-7 h-7 text-[#C9A45C] mb-4" strokeWidth={1.6} />
                <h3 className="font-serif text-xl font-semibold text-[#1A2B3C]">Comfortable Accommodation</h3>
                <p className="mt-2.5 text-sm text-[#555555] leading-relaxed">
                  Clean, well-kept rooms with supportive bedding, reliable air conditioning, private bathrooms, and
                  restful quiet after a full day in Tamale.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury p-6 border border-[#EAEAEA] rounded bg-white h-full">
                <HeartHandshake className="w-7 h-7 text-[#C9A45C] mb-4" strokeWidth={1.6} />
                <h3 className="font-serif text-xl font-semibold text-[#1A2B3C]">Friendly Hospitality</h3>
                <p className="mt-2.5 text-sm text-[#555555] leading-relaxed">
                  Attentive Ghanaian service from an approachable local team ready to assist with check-in, meals, and
                  airport transfers on request.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury p-6 border border-[#EAEAEA] rounded bg-white h-full">
                <MapPin className="w-7 h-7 text-[#C9A45C] mb-4" strokeWidth={1.6} />
                <h3 className="font-serif text-xl font-semibold text-[#1A2B3C]">Convenient Location in Tamale</h3>
                <p className="mt-2.5 text-sm text-[#555555] leading-relaxed">
                  Easy access to Tamale&apos;s business districts, conference venues, and transport links, with
                  complimentary on-site parking for guests.
                </p>
              </div>
            </StaggerItem>
          </StaggerContainer>
        </div>
      </section>

      {/* Section 6: Gallery Preview */}
      <section className="bg-[#F8F5F0] py-16 md:py-20 border-y border-[#EAEAEA]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#1A2B3C]">Inside Our Hotel</h2>
              <p className="mt-2 text-sm sm:text-base text-[#555555]">
                Guest rooms, reception, dining room, 50-seat conference hall, and hotel grounds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('/gallery')}
              className="btn-luxury px-5 py-2.5 bg-[#1A2B3C] text-white text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#243B53] self-start sm:self-auto cursor-pointer"
            >
              View Gallery
            </button>
          </Reveal>

          <StaggerContainer stagger={0.09} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {previewGallery.map((img) => (
              <StaggerItem key={img.id}>
                <div
                  onClick={() => onNavigate('/gallery')}
                  className="card-luxury group cursor-pointer bg-white border border-[#EAEAEA] rounded overflow-hidden"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden">
                    <HotelImage
                      src={img.imageUrl}
                      alt={img.title}
                      className="img-luxury-zoom w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#1A2B3C] truncate">{img.title}</span>
                    <span className="text-[#555555] shrink-0">{img.category}</span>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* Section 7: Guest Testimonials */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="text-center max-w-xl mx-auto mb-12">
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#1A2B3C]">Guest Impressions</h2>
            <p className="mt-2 text-xs sm:text-sm text-[#555555]">
              Feedback from recent guests staying at {settings.hotelName} in Tamale.
            </p>
          </Reveal>

          <StaggerContainer stagger={0.12} className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {testimonials.slice(0, 3).map((t) => (
              <StaggerItem key={t.id} className="flex">
                <blockquote className="card-luxury p-6 bg-[#F8F5F0] border border-[#EAEAEA] rounded flex flex-col w-full">
                  <p className="text-sm text-[#1A2B3C] leading-relaxed flex-1 italic font-serif text-base">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <footer className="mt-5 pt-4 border-t border-[#EAEAEA]">
                    <div className="text-sm font-semibold text-[#1A2B3C]">{t.guestName}</div>
                    <div className="text-xs text-[#555555] mt-0.5">
                      {t.origin} · {t.stayType}
                    </div>
                  </footer>
                </blockquote>
              </StaggerItem>
            ))}
          </StaggerContainer>
        </div>
      </section>

      {/* Section 8: WhatsApp CTA */}
      <section className="bg-[#1A2B3C] py-16 md:py-20 text-white">
        <Reveal className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="font-serif text-3xl md:text-4xl font-bold text-white">
            We&apos;re Ready to Welcome You.
          </h2>
          <p className="mt-4 text-base text-white/85 max-w-xl mx-auto leading-relaxed">
            Have questions or need assistance with your reservation? Contact our team directly.
          </p>
          <div className="mt-8">
            <a
              href={buildWhatsAppUrl(
                settings.whatsapp,
                `Hello ${settings.hotelName}, I would like assistance with a room or conference hall reservation.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-luxury inline-flex items-center gap-2.5 px-7 py-3.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249]"
            >
              <MessageCircle className="w-4 h-4" />
              Chat With Us on WhatsApp
            </a>
          </div>
        </Reveal>
      </section>

      {/* Section 9: Location Preview */}
      <section className="bg-white py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <Reveal className="mb-8">
            <h2 className="font-serif text-3xl md:text-4xl font-bold text-[#1A2B3C]">Find Us in Tamale</h2>
            <p className="mt-2 text-sm sm:text-base text-[#555555]">{settings.address}</p>
          </Reveal>
          <Reveal delay={0.1}>
            <HotelMap settings={settings} apiKey={mapsApiKey} />
          </Reveal>
        </div>
      </section>
    </div>
  );
}
