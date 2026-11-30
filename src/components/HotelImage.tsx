import { useState } from 'react';
import { Building2 } from 'lucide-react';

interface HotelImageProps {
  src?: string;
  alt: string;
  className?: string;
  loading?: 'lazy' | 'eager';
}

export function HotelImage({ src, alt, className = '', loading = 'lazy' }: HotelImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#F8F5F0] border border-[#EAEAEA] text-[#1A2B3C]/60 p-6 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Building2 className="w-8 h-8 mb-2 text-[#C9A45C]" strokeWidth={1.5} />
        <span className="text-xs font-medium tracking-wide text-[#1A2B3C]/70">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
