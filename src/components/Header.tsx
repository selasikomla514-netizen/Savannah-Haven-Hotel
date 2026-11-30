import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Menu, X } from 'lucide-react';
import { EDITORIAL_EASE } from './MotionPrimitives.tsx';

interface HeaderProps {
  hotelName: string;
  currentPath: string;
  onNavigate: (path: string) => void;
}

const NAV_ITEMS = [
  { label: 'Home', path: '/' },
  { label: 'About', path: '/about' },
  { label: 'Rooms & Services', path: '/rooms' },
  { label: 'Gallery', path: '/gallery' },
  { label: 'Contact', path: '/contact' },
];

export function Header({ hotelName, currentPath, onNavigate }: HeaderProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLink = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header
      className={`sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#EAEAEA] transition-shadow duration-300 ${
        scrolled ? 'shadow-[0_6px_24px_-12px_rgba(26,43,60,0.14)]' : ''
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 md:h-[72px] flex items-center justify-between gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleLink('/');
          }}
          className="font-serif text-xl md:text-2xl font-bold text-[#1A2B3C] tracking-tight whitespace-nowrap shrink-0 transition-opacity duration-300 hover:opacity-85"
        >
          {hotelName}
        </a>

        <nav className="hidden lg:flex items-center gap-7" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const active = currentPath === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                data-active={active ? 'true' : 'false'}
                onClick={(e) => {
                  e.preventDefault();
                  handleLink(item.path);
                }}
                className={`nav-link-editorial text-sm font-medium whitespace-nowrap shrink-0 py-1.5 ${
                  active ? 'text-[#1A2B3C]' : 'text-[#555555] hover:text-[#1A2B3C]'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleLink('/book')}
            className="btn-luxury hidden sm:inline-flex items-center justify-center px-5 py-2.5 bg-[#C9A45C] text-[#1A2B3C] text-xs font-semibold tracking-wider uppercase rounded hover:bg-[#B89249] whitespace-nowrap shrink-0 cursor-pointer"
          >
            Check Availability
          </button>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-[#1A2B3C] hover:bg-[#F8F5F0] rounded transition-colors duration-200 cursor-pointer"
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
            className="lg:hidden overflow-hidden bg-white border-t border-[#EAEAEA]"
          >
            <div className="px-4 py-4 space-y-1">
              {NAV_ITEMS.map((item, idx) => {
                const active = currentPath === item.path;
                return (
                  <motion.a
                    key={item.path}
                    href={item.path}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.26, delay: idx * 0.045, ease: EDITORIAL_EASE }}
                    onClick={(e) => {
                      e.preventDefault();
                      handleLink(item.path);
                    }}
                    className={`block px-3 py-3 text-base font-medium rounded transition-colors duration-200 ${
                      active ? 'bg-[#F8F5F0] text-[#1A2B3C]' : 'text-[#555555] hover:bg-[#F8F5F0]'
                    }`}
                  >
                    {item.label}
                  </motion.a>
                );
              })}
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: 0.24, ease: EDITORIAL_EASE }}
                className="pt-2"
              >
                <button
                  type="button"
                  onClick={() => handleLink('/book')}
                  className="btn-luxury w-full py-3 px-4 bg-[#C9A45C] text-[#1A2B3C] text-sm font-semibold uppercase tracking-wider rounded hover:bg-[#B89249] cursor-pointer"
                >
                  Check Availability
                </button>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
