import { useState } from 'react';
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, MapPin } from 'lucide-react';
import type { HotelSettings } from '../types/hotel.ts';

interface HotelMapProps {
  settings: HotelSettings;
  apiKey: string;
  heightClass?: string;
}

function HotelMarker({ settings }: { settings: HotelSettings }) {
  const [infoOpen, setInfoOpen] = useState(true);
  const [markerRef, marker] = useAdvancedMarkerRef();
  const position = { lat: Number(settings.mapLat) || 9.4034, lng: Number(settings.mapLng) || -0.8424 };

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={position}
        onClick={() => setInfoOpen(true)}
        title={settings.hotelName}
      >
        <Pin background="#C9A45C" borderColor="#1A2B3C" glyphColor="#1A2B3C" />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} maxWidth={240} onCloseClick={() => setInfoOpen(false)}>
          <div className="p-1 text-left">
            <p className="font-semibold text-[#1A2B3C] text-sm">{settings.hotelName}</p>
            <p className="text-xs text-[#555555] mt-0.5">{settings.mapLabel || settings.address}</p>
          </div>
        </InfoWindow>
      )}
    </>
  );
}

export function HotelMap({ settings, apiKey, heightClass = 'h-[360px] md:h-[400px]' }: HotelMapProps) {
  const lat = Number(settings.mapLat) || 9.4034;
  const lng = Number(settings.mapLng) || -0.8424;
  const effectiveKey = apiKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || '';
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;

  return (
    <div className="space-y-4">
      <div className={`w-full ${heightClass} border border-[#EAEAEA] bg-[#F8F5F0] overflow-hidden relative`}>
        {effectiveKey ? (
          <APIProvider apiKey={effectiveKey} language="en" region="GH" libraries={['marker']}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              defaultCenter={{ lat, lng }}
              defaultZoom={14}
              gestureHandling="cooperative"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              style={{ width: '100%', height: '100%' }}
            >
              <HotelMarker settings={settings} />
            </GoogleMap>
          </APIProvider>
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center">
            <MapPin className="w-10 h-10 text-[#C9A45C] mb-3" strokeWidth={1.5} />
            <p className="font-serif text-xl text-[#1A2B3C] font-semibold">{settings.hotelName}</p>
            <p className="text-sm text-[#555555] mt-1 max-w-md">{settings.address}</p>
            <p className="text-xs text-[#555555]/80 mt-2 tabular-nums">
              Tamale Coordinates: {lat.toFixed(4)}° N, {Math.abs(lng).toFixed(4)}° W
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-sm text-[#555555] flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#C9A45C] shrink-0" />
          <span>{settings.address}</span>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-luxury inline-flex items-center gap-2 px-5 py-2.5 bg-[#1A2B3C] text-white text-sm font-medium rounded hover:bg-[#243B53] whitespace-nowrap shrink-0"
        >
          <span>Get Directions</span>
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  );
}
