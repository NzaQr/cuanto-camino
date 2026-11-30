import type { LatLng } from '../types.ts';

const NOMINATIM_REVERSE_URL = 'https://nominatim.openstreetmap.org/reverse';
/** The button must not wait for a slow geocoder; coordinates are the fallback. */
const REVERSE_TIMEOUT_MS = 6000;

interface NominatimAddress {
  house_number?: string;
  road?: string;
  pedestrian?: string;
  footway?: string;
  neighbourhood?: string;
  suburb?: string;
  quarter?: string;
  city_district?: string;
  city?: string;
  town?: string;
  village?: string;
}

interface NominatimReverseResult {
  display_name?: string;
  address?: NominatimAddress;
  error?: string;
}

/**
 * Short street address, e.g. "Avenida Santa Fe 3253, Palermo".
 * Falls back to Nominatim's full display name when the parts are missing.
 */
function formatAddress(result: NominatimReverseResult): string | null {
  const a = result.address;
  const street = a?.road ?? a?.pedestrian ?? a?.footway;
  if (a && street) {
    const line = a.house_number ? `${street} ${a.house_number}` : street;
    const area =
      a.suburb ?? a.neighbourhood ?? a.quarter ?? a.city_district ?? a.city ?? a.town ?? a.village;
    return area ? `${line}, ${area}` : line;
  }
  return result.display_name ?? null;
}

/** Nearest street address to a point, or null when the geocoder has none. */
export async function reverseGeocode({ lat, lng }: LatLng): Promise<string | null> {
  const params = new URLSearchParams({
    lat: String(lat),
    lon: String(lng),
    format: 'jsonv2',
    zoom: '18',
    // Only address objects (houses and streets). Without this the answer is
    // often a park or a street segment with no number.
    layer: 'address',
    addressdetails: '1',
    'accept-language': 'es',
  });
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), REVERSE_TIMEOUT_MS);
  try {
    const res = await fetch(`${NOMINATIM_REVERSE_URL}?${params}`, {
      headers: { 'Accept-Language': 'es' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const result = (await res.json()) as NominatimReverseResult;
    if (result.error) return null;
    return formatAddress(result);
  } finally {
    window.clearTimeout(timer);
  }
}
