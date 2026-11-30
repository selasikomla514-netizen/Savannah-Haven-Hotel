import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { HotelImage } from '../components/HotelImage.tsx';
import { EDITORIAL_EASE, MountFade } from '../components/MotionPrimitives.tsx';
import type { GalleryCategory, GalleryImage, PublicBootstrapData } from '../types/hotel.ts';

interface GalleryPageProps {
  data: PublicBootstrapData;
}

const CATEGORIES: Array<'All' | GalleryCategory> = [
  'All',
  'Rooms',
  'Reception',
  'Restaurant',
  'Conference Hall',
  'Hotel Exterior',
  'Pool & Recreation',
  'Exterior & Grounds',
  'Suites & Lounges',
  'Conference & Events',
];

export function GalleryPage({ data }: GalleryPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | GalleryCategory>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filtered: GalleryImage[] =
    selectedCategory === 'All'
      ? data.gallery
      : data.gallery.filter((img) => img.category === selectedCategory);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % filtered.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) => (i === null ? null : (i - 1 + filtered.length) % filtered.length));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, filtered.length]);

  const activePhoto = lightboxIndex !== null ? filtered[lightboxIndex] : null;

  return (
    <div className="bg-white">
      <section className="bg-[#F8F5F0] border-b border-[#EAEAEA] py-14 md:py-18">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <MountFade y={14} duration={0.62}>
            <p className="text-xs font-ui font-semibold uppercase tracking-[0.2em] text-[#C9A45C] mb-2">
              Photo Gallery
            </p>
          </MountFade>
          <MountFade y={22} delay={0.1} duration={0.76}>
            <h1 className="font-serif text-3xl sm:text-4xl md:text-5xl font-bold text-[#1A2B3C]">
              Explore {data.settings.hotelName}
            </h1>
          </MountFade>
          <MountFade y={16} delay={0.18} duration={0.7}>
            <p className="mt-3 text-base text-[#555555] max-w-2xl">
              Browse our guest rooms, reception lounge, restaurant, 50-seat conference hall, and hotel exterior in Tamale.
            </p>
          </MountFade>
        </div>
      </section>

      <section className="py-12 md:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-center gap-2 pb-8 border-b border-[#EAEAEA]" role="tablist">
            {CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setSelectedCategory(cat);
                    setLightboxIndex(null);
                  }}
                  className={`btn-luxury px-4 py-2 text-xs font-medium rounded border whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#1A2B3C] text-white border-[#1A2B3C]'
                      : 'bg-white text-[#555555] border-[#EAEAEA] hover:bg-[#F8F5F0] hover:text-[#1A2B3C]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          {filtered.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#555555]">
              No photographs are currently listed in this category.
            </div>
          ) : (
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((img, idx) => (
                <motion.button
                  key={`${selectedCategory}-${img.id}`}
                  type="button"
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.15 }}
                  transition={{ duration: 0.62, delay: Math.min(idx, 5) * 0.08, ease: EDITORIAL_EASE }}
                  onClick={() => setLightboxIndex(idx)}
                  className="card-luxury group text-left bg-white border border-[#EAEAEA] rounded overflow-hidden focus:outline-none focus:ring-2 focus:ring-[#C9A45C] cursor-pointer"
                >
                  <div className="aspect-[4/3] w-full overflow-hidden bg-[#F8F5F0]">
                    <HotelImage
                      src={img.imageUrl}
                      alt={img.title}
                      className="img-luxury-zoom w-full h-full object-cover"
                    />
                  </div>
                  <div className="px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-[#1A2B3C] truncate">{img.title}</span>
                    <span className="text-xs text-[#555555] shrink-0">{img.category}</span>
                  </div>
                </motion.button>
              ))}
            </div>
          )}
        </div>
      </section>

      <AnimatePresence>
        {activePhoto && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.28, ease: EDITORIAL_EASE }}
            className="fixed inset-0 z-50 bg-[#1A2B3C]/95 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-label={activePhoto.title}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              className="btn-luxury absolute top-4 right-4 w-11 h-11 rounded bg-white/10 text-white hover:bg-white/20 flex items-center justify-center cursor-pointer"
              aria-label="Close lightbox"
            >
              <X className="w-6 h-6" />
            </button>

            {filtered.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((i) => (i === null ? 0 : (i - 1 + filtered.length) % filtered.length))
                  }
                  className="btn-luxury absolute left-3 sm:left-6 w-11 h-11 rounded bg-white/10 text-white hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  aria-label="Previous image"
                >
                  <ChevronLeft className="w-6 h-6" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxIndex((i) => (i === null ? 0 : (i + 1) % filtered.length))}
                  className="btn-luxury absolute right-3 sm:right-6 w-11 h-11 rounded bg-white/10 text-white hover:bg-white/20 flex items-center justify-center cursor-pointer"
                  aria-label="Next image"
                >
                  <ChevronRight className="w-6 h-6" />
                </button>
              </>
            )}

            <motion.div
              key={activePhoto.id}
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.97 }}
              transition={{ duration: 0.34, ease: EDITORIAL_EASE }}
              className="max-w-4xl w-full space-y-3"
            >
              <div className="aspect-[4/3] w-full bg-black/20 rounded overflow-hidden">
                <HotelImage
                  src={activePhoto.imageUrl}
                  alt={activePhoto.title}
                  loading="eager"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="flex items-center justify-between text-white text-sm px-1">
                <span className="font-medium">{activePhoto.title}</span>
                <span className="text-white/75">{activePhoto.category}</span>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
