import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { MessageCircle } from 'lucide-react';
import { type StayQuery } from './components/AvailabilityBar.tsx';
import { Footer } from './components/Footer.tsx';
import { Header } from './components/Header.tsx';
import { EDITORIAL_EASE } from './components/MotionPrimitives.tsx';
import { addDaysDateString, buildWhatsAppUrl, todayDateString } from './lib/whatsapp.ts';
import { AboutPage } from './pages/AboutPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { BookingPage } from './pages/BookingPage.tsx';
import { ContactPage } from './pages/ContactPage.tsx';
import { GalleryPage } from './pages/GalleryPage.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { RoomsServicesPage } from './pages/RoomsServicesPage.tsx';
import type { PublicBootstrapData, RoomSlug } from './types/hotel.ts';

function normalizePath(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.replace(/\/+$/, '') || '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => normalizePath(window.location.pathname));
  const [data, setData] = useState<PublicBootstrapData | null>(null);
  const [loadError, setLoadError] = useState('');
  const [bookingQuery, setBookingQuery] = useState<StayQuery | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  const loadBootstrap = useCallback(async () => {
    try {
      const res = await fetch('/api/bootstrap');
      if (!res.ok) throw new Error('Failed to load hotel details');
      const payload = (await res.json()) as PublicBootstrapData;
      setData(payload);
      setLoadError('');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to connect to hotel server.');
    }
  }, []);

  useEffect(() => {
    void loadBootstrap();

    const onPopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);

    window.addEventListener('popstate', onPopState);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
    };
  }, [loadBootstrap]);

  useEffect(() => {
    if (!data) return;
    const hotel = data.settings.hotelName;
    const titles: Record<string, string> = {
      '/': `${hotel} – Comfortable Stays in Tamale, Ghana`,
      '/about': `About Us – ${hotel} | Tamale, Ghana`,
      '/rooms': `Rooms & Services – ${hotel} | Tamale, Ghana`,
      '/gallery': `Photo Gallery – ${hotel} | Tamale, Ghana`,
      '/contact': `Contact & Directions – ${hotel} | Tamale, Ghana`,
      '/book': `Check Availability & Book – ${hotel} | Tamale, Ghana`,
      '/admin': `Admin Dashboard – ${hotel}`,
    };
    document.title = titles[currentPath] || titles['/'];
  }, [currentPath, data]);

  const navigate = useCallback((path: string) => {
    const clean = normalizePath(path);
    if (window.location.pathname !== clean) {
      window.history.pushState({}, '', clean);
    }
    setCurrentPath(clean);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleStartBooking = useCallback(
    (query: StayQuery) => {
      setBookingQuery(query);
      navigate('/book');
    },
    [navigate]
  );

  const handleSelectRoomForBooking = useCallback(
    (roomSlug: RoomSlug) => {
      const today = todayDateString();
      setBookingQuery({
        checkIn: today,
        checkOut: addDaysDateString(today, 1),
        roomSlug,
        numGuests: 1,
        numRooms: 1,
      });
      navigate('/book');
    },
    [navigate]
  );

  if (loadError && !data) {
    return (
      <div className="min-h-screen bg-white flex flex-col items-center justify-center p-6 text-center">
        <h1 className="font-serif text-2xl font-bold text-[#1A2B3C]">Unable to Load Hotel Website</h1>
        <p className="mt-2 text-sm text-[#555555]">{loadError}</p>
        <button
          type="button"
          onClick={() => void loadBootstrap()}
          className="btn-luxury mt-5 px-5 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold uppercase tracking-wider rounded cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center text-sm text-[#555555]">
        Loading hotel website...
      </div>
    );
  }

  const isAdminRoute = currentPath === '/admin';

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen flex flex-col bg-white">
        {mapsQuotaExceeded && (
          <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
            <span>
              Google Maps Platform quota reached. If you are the app owner, visit{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold text-amber-950 hover:text-amber-800"
              >
                maps developer site
              </a>{' '}
              for instructions to update your account.
            </span>
          </div>
        )}

        {!isAdminRoute && (
          <Header
            hotelName={data.settings.hotelName}
            currentPath={currentPath}
            onNavigate={navigate}
          />
        )}

        <main className="flex-1 overflow-x-clip">
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentPath}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.36, ease: EDITORIAL_EASE }}
            >
              {currentPath === '/' && (
                <HomePage
                  data={data}
                  onNavigate={navigate}
                  onStartBooking={handleStartBooking}
                  onSelectRoomForBooking={handleSelectRoomForBooking}
                />
              )}
              {currentPath === '/about' && <AboutPage data={data} onNavigate={navigate} />}
              {currentPath === '/rooms' && (
                <RoomsServicesPage data={data} onSelectRoomForBooking={handleSelectRoomForBooking} />
              )}
              {currentPath === '/gallery' && <GalleryPage data={data} />}
              {currentPath === '/contact' && <ContactPage data={data} />}
              {currentPath === '/book' && (
                <BookingPage data={data} initialQuery={bookingQuery} onNavigate={navigate} />
              )}
              {currentPath === '/admin' && (
                <AdminPage onDataUpdated={() => void loadBootstrap()} onNavigate={navigate} />
              )}
              {!['/', '/about', '/rooms', '/gallery', '/contact', '/book', '/admin'].includes(currentPath) && (
                <HomePage
                  data={data}
                  onNavigate={navigate}
                  onStartBooking={handleStartBooking}
                  onSelectRoomForBooking={handleSelectRoomForBooking}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>

        {!isAdminRoute && <Footer settings={data.settings} onNavigate={navigate} />}

        {/* Floating WhatsApp CTA on every public-facing page */}
        {!isAdminRoute && (
          <a
            href={buildWhatsAppUrl(
              data.settings.whatsapp,
              `Hello ${data.settings.hotelName}, I would like to enquire about booking a room.`
            )}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Chat with us on WhatsApp"
            className="btn-luxury fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 px-4 h-11 rounded-full bg-[#15803D] text-white text-xs font-semibold shadow-md hover:bg-[#166534]"
          >
            <MessageCircle className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">WhatsApp</span>
          </a>
        )}
      </div>
    </MotionConfig>
  );
}
