import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { Reveal, StaggerContainer, StaggerItem } from './MotionPrimitives.tsx';
import { buildTelUrl, buildWhatsAppUrl } from '../lib/whatsapp.ts';
import type { HotelSettings } from '../types/hotel.ts';

interface FooterProps {
  settings: HotelSettings;
  onNavigate: (path: string) => void;
}

export function Footer({ settings, onNavigate }: FooterProps) {
  const year = new Date().getFullYear();
  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    `Hello ${settings.hotelName}, I would like to enquire about a stay in Tamale.`
  );

  return (
    <footer className="bg-[#1A2B3C] text-white border-t border-[#1A2B3C]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
        <StaggerContainer stagger={0.1} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <StaggerItem>
            <h2 className="font-serif text-xl font-bold text-white tracking-tight">{settings.hotelName}</h2>
            <p className="mt-3 text-sm text-white/75 leading-relaxed">
              Comfortable accommodation, friendly Ghanaian hospitality, and a 50-seat conference facility in Tamale,
              Northern Region.
            </p>
          </StaggerItem>

          <StaggerItem>
            <h3 className="font-ui text-xs font-semibold uppercase tracking-wider text-[#C9A45C] mb-4">
              Quick Links
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Home', path: '/' },
                { label: 'About Us', path: '/about' },
                { label: 'Rooms & Services', path: '/rooms' },
                { label: 'Photo Gallery', path: '/gallery' },
                { label: 'Check Availability', path: '/book' },
                { label: 'Contact', path: '/contact' },
              ].map((link) => (
                <li key={link.path}>
                  <a
                    href={link.path}
                    onClick={(e) => {
                      e.preventDefault();
                      onNavigate(link.path);
                    }}
                    className="text-white/80 hover:text-[#C9A45C] transition-colors duration-250 inline-block"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </StaggerItem>

          <StaggerItem>
            <h3 className="font-ui text-xs font-semibold uppercase tracking-wider text-[#C9A45C] mb-4">
              Contact Information
            </h3>
            <ul className="space-y-3 text-sm text-white/80">
              <li>
                <a
                  href={buildTelUrl(settings.phone)}
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-250"
                >
                  <Phone className="w-4 h-4 text-[#C9A45C] shrink-0" />
                  <span className="tabular-nums">{settings.phone}</span>
                </a>
              </li>
              <li>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 hover:text-white transition-colors duration-250"
                >
                  <MessageCircle className="w-4 h-4 text-[#C9A45C] shrink-0" />
                  <span>WhatsApp Reservations</span>
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${settings.email}`}
                  className="inline-flex items-center gap-2 hover:text-white break-all transition-colors duration-250"
                >
                  <Mail className="w-4 h-4 text-[#C9A45C] shrink-0" />
                  <span>{settings.email}</span>
                </a>
              </li>
              <li className="inline-flex items-start gap-2">
                <MapPin className="w-4 h-4 text-[#C9A45C] shrink-0 mt-0.5" />
                <span>{settings.address}</span>
              </li>
            </ul>
          </StaggerItem>

          <StaggerItem>
            <h3 className="font-ui text-xs font-semibold uppercase tracking-wider text-[#C9A45C] mb-4">
              Guest Hours &amp; Connect
            </h3>
            <div className="space-y-2 text-sm text-white/80">
              <p>Check-in: {settings.checkInTime}</p>
              <p>Check-out: {settings.checkOutTime}</p>
              <p>Currency: Ghana Cedis (GH₵)</p>
            </div>
            {(settings.facebookUrl || settings.instagramUrl || settings.xUrl) && (
              <div className="mt-4 flex flex-wrap gap-4 text-sm">
                {settings.facebookUrl && (
                  <a
                    href={settings.facebookUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white/80 hover:text-[#C9A45C] transition-colors duration-250"
                  >
                    Facebook
                  </a>
                )}
                {settings.instagramUrl && (
                  <a
                    href={settings.instagramUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white/80 hover:text-[#C9A45C] transition-colors duration-250"
                  >
                    Instagram
                  </a>
                )}
                {settings.xUrl && (
                  <a
                    href={settings.xUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-white/80 hover:text-[#C9A45C] transition-colors duration-250"
                  >
                    X
                  </a>
                )}
              </div>
            )}
          </StaggerItem>
        </StaggerContainer>

        <Reveal y={14} duration={0.6}>
          <div className="mt-12 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/65">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span>
                &copy; {year} {settings.hotelName}. All rights reserved.
              </span>
              <span aria-hidden="true">·</span>
              <span>Designed by Selasi Ephraim.</span>
            </div>
            <a
              href="/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/admin');
              }}
              className="text-white/55 hover:text-white transition-colors duration-250"
            >
              Staff Admin Login
            </a>
          </div>
        </Reveal>
      </div>
    </footer>
  );
}
