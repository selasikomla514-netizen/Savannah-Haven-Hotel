import { CheckCircle2, Coffee, Plane, Users, Wifi } from 'lucide-react';
import { HotelImage } from '../components/HotelImage.tsx';
import {
  MaskReveal,
  MountFade,
  Reveal,
  StaggerContainer,
  StaggerItem,
} from '../components/MotionPrimitives.tsx';
import type { PublicBootstrapData } from '../types/hotel.ts';

interface AboutPageProps {
  data: PublicBootstrapData;
  onNavigate: (path: string) => void;
}

export function AboutPage({ data, onNavigate }: AboutPageProps) {
  const { settings, heroImageUrl, gallery } = data;
  const receptionImage =
    gallery.find((g) => g.category === 'Reception')?.imageUrl || heroImageUrl;

  return (
    <div className="bg-white">
      <section className="bg-[#F8F5F0] border-b border-[#EAEAEA] py-14 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <MountFade y={14} duration={0.62}>
            <p className="text-xs font-ui font-semibold uppercase tracking-[0.2em] text-[#C9A45C] mb-2">
              About Us
            </p>
          </MountFade>
          <MountFade y={22} delay={0.1} duration={0.76}>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#1A2B3C] max-w-2xl">
              Warm Hospitality in Tamale, Northern Ghana.
            </h1>
          </MountFade>
        </div>
      </section>

      {/* Our Story */}
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
          <Reveal>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A2B3C]">Our Story</h2>
            <p className="mt-4 text-base text-[#555555] leading-relaxed">
              {settings.hotelName} was established to offer travellers visiting Tamale a calm, dependable, and genuinely
              welcoming place to stay. Whether guests arrive for regional conferences, field work, or family visits, we
              focus on the essentials that matter most: spotless rooms, restful sleep, friendly local service, and
              clear, straightforward booking.
            </p>
            <div className="card-luxury mt-8 p-6 bg-[#F8F5F0] border border-[#EAEAEA] rounded">
              <h3 className="font-serif text-xl font-bold text-[#1A2B3C]">Our Mission</h3>
              <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                To deliver consistently clean, comfortable accommodation and attentive Ghanaian hospitality at honest
                rates, making every guest feel looked after from first enquiry to check-out.
              </p>
            </div>
          </Reveal>

          <Reveal delay={0.14}>
            <div className="group aspect-[4/3] w-full overflow-hidden rounded border border-[#EAEAEA]">
              <HotelImage
                src={receptionImage}
                alt={`${settings.hotelName} reception lobby`}
                className="img-luxury-zoom w-full h-full object-cover"
              />
            </div>
          </Reveal>
        </div>
      </section>

      {/* Our Facilities (Strictly the 4 Services) */}
      <section className="bg-[#F8F5F0] border-y border-[#EAEAEA] py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <MaskReveal className="mb-8">
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A2B3C]">Our Facilities</h2>
          </MaskReveal>
          <StaggerContainer stagger={0.1} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 h-full">
                <Coffee className="w-6 h-6 text-[#C9A45C] mb-3" />
                <h3 className="font-serif text-lg font-bold text-[#1A2B3C]">Restaurant / Breakfast</h3>
                <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                  Freshly prepared breakfast and dining service available on-site daily.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 h-full">
                <Users className="w-6 h-6 text-[#C9A45C] mb-3" />
                <h3 className="font-serif text-lg font-bold text-[#1A2B3C]">Conference Hall</h3>
                <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                  Dedicated air-conditioned meeting hall accommodating up to 50 guests.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 h-full">
                <Wifi className="w-6 h-6 text-[#C9A45C] mb-3" />
                <h3 className="font-serif text-lg font-bold text-[#1A2B3C]">Free WiFi &amp; Parking</h3>
                <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                  Complimentary wireless internet across the property and secure guest parking.
                </p>
              </div>
            </StaggerItem>

            <StaggerItem>
              <div className="card-luxury bg-white border border-[#EAEAEA] rounded p-6 h-full">
                <Plane className="w-6 h-6 text-[#C9A45C] mb-3" />
                <h3 className="font-serif text-lg font-bold text-[#1A2B3C]">Airport Pick-up</h3>
                <p className="mt-2 text-sm text-[#555555] leading-relaxed">
                  Tamale Airport transfers available on request (additional charges may apply).
                </p>
              </div>
            </StaggerItem>
          </StaggerContainer>
        </div>
      </section>

      {/* What Guests Can Expect */}
      <section className="py-16 md:py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl">
            <MaskReveal>
              <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#1A2B3C]">What Guests Can Expect</h2>
            </MaskReveal>
            <StaggerContainer stagger={0.1} className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-6">
              {[
                {
                  title: 'Comfort',
                  text: 'Supportive Queen and King beds, climate control, and quiet rooms designed for deep rest.',
                },
                {
                  title: 'Cleanliness',
                  text: 'Daily housekeeping and thorough room preparation before every arrival.',
                },
                {
                  title: 'Friendly Service',
                  text: 'A helpful front desk and quick WhatsApp communication before and during your stay.',
                },
                {
                  title: 'Convenience',
                  text: 'Simple online availability checks, transparent GH₵ rates, and flexible payment at the hotel.',
                },
              ].map((item) => (
                <StaggerItem key={item.title} className="flex items-start gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#C9A45C] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-serif text-lg font-semibold text-[#1A2B3C]">{item.title}</h3>
                    <p className="mt-1 text-sm text-[#555555] leading-relaxed">{item.text}</p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>

            <Reveal delay={0.15} className="mt-10 flex flex-wrap gap-4">
              <button
                type="button"
                onClick={() => onNavigate('/book')}
                className="btn-luxury px-6 py-3 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
              >
                Check Room Availability
              </button>
              <button
                type="button"
                onClick={() => onNavigate('/rooms')}
                className="btn-luxury px-6 py-3 border border-[#EAEAEA] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded hover:bg-[#F8F5F0] cursor-pointer"
              >
                Explore Rooms &amp; Services
              </button>
            </Reveal>
          </div>
        </div>
      </section>
    </div>
  );
}
