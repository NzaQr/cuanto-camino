import { useCallback, useEffect, useRef, useState } from 'react';
import { reverseGeocode } from '../api/geocode.ts';
import { errorMessage } from '../components/UserLocation.tsx';
import type { LatLng } from '../types.ts';

const ERROR_TTL_MS = 4000;

/**
 * Reads the device position one time, for the "use my location" button,
 * then looks up the nearest street address. `address` is null when the
 * geocoder fails or has no answer.
 * The locate button on the map keeps a watch open; this hook does not.
 */
export function useLocateOnce(onFix: (latlng: LatLng, address: string | null) => void) {
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const onFixRef = useRef(onFix);
  onFixRef.current = onFix;

  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), ERROR_TTL_MS);
    return () => window.clearTimeout(t);
  }, [error]);

  const locate = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setError('Tu navegador no ofrece ubicación');
      return;
    }
    setError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      async (fix) => {
        const latlng = { lat: fix.coords.latitude, lng: fix.coords.longitude };
        const address = await reverseGeocode(latlng).catch(() => null);
        setLocating(false);
        onFixRef.current(latlng, address);
      },
      (err) => {
        setLocating(false);
        setError(errorMessage(err));
      },
      { enableHighAccuracy: true, maximumAge: 30_000, timeout: 15_000 },
    );
  }, []);

  return { locate, locating, error };
}
