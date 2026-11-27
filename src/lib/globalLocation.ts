// Global anchors — where in the world Lexo should pay attention.
// Lexo's map, weather, chat and co-pilot anchor themselves anywhere on
// Earth; the hand-checked guide roams with you.

import type { GlobalLocation } from '../types';
import { PLACES } from '../data/places';
import { haversineKm } from './geo';
import { mapboxGeocodeUrl } from './mapbox';

export const GLOBAL_SUGGESTIONS: GlobalLocation[] = [
  { id: 'london-gb', label: 'London, United Kingdom', country: 'United Kingdom', lat: 51.5072, lng: -0.1276, source: 'search' },
  { id: 'new-york-us', label: 'New York, United States', country: 'United States', lat: 40.7128, lng: -74.006, source: 'search' },
  { id: 'paris-fr', label: 'Paris, France', country: 'France', lat: 48.8566, lng: 2.3522, source: 'search' },
  { id: 'tokyo-jp', label: 'Tokyo, Japan', country: 'Japan', lat: 35.6762, lng: 139.6503, source: 'search' },
  { id: 'nairobi-ke', label: 'Nairobi, Kenya', country: 'Kenya', lat: -1.2921, lng: 36.8219, source: 'search' },
  { id: 'dubai-ae', label: 'Dubai, United Arab Emirates', country: 'United Arab Emirates', lat: 25.2048, lng: 55.2708, source: 'search' },
  { id: 'singapore-sg', label: 'Singapore, Singapore', country: 'Singapore', lat: 1.3521, lng: 103.8198, source: 'search' },
  { id: 'sydney-au', label: 'Sydney, Australia', country: 'Australia', lat: -33.8688, lng: 151.2093, source: 'search' },
  { id: 'toronto-ca', label: 'Toronto, Canada', country: 'Canada', lat: 43.6532, lng: -79.3832, source: 'search' },
  { id: 'cape-town-za', label: 'Cape Town, South Africa', country: 'South Africa', lat: -33.9249, lng: 18.4241, source: 'search' },
  { id: 'lagos-ng', label: 'Lagos, Nigeria', country: 'Nigeria', lat: 6.5244, lng: 3.3792, source: 'search' },
  { id: 'abuja-ng', label: 'Abuja, Nigeria', country: 'Nigeria', lat: 9.0765, lng: 7.3986, source: 'search' },
  { id: 'port-harcourt-ng', label: 'Port Harcourt, Nigeria', country: 'Nigeria', lat: 4.8156, lng: 7.0498, source: 'search' },
  { id: 'accra-gh', label: 'Accra, Ghana', country: 'Ghana', lat: 5.6037, lng: -0.187, source: 'search' },
  { id: 'mumbai-in', label: 'Mumbai, India', country: 'India', lat: 19.076, lng: 72.8777, source: 'search' },
  { id: 'berlin-de', label: 'Berlin, Germany', country: 'Germany', lat: 52.52, lng: 13.405, source: 'search' },
  { id: 'istanbul-tr', label: 'Istanbul, Türkiye', country: 'Türkiye', lat: 41.0082, lng: 28.9784, source: 'search' },
  { id: 'buenos-aires-ar', label: 'Buenos Aires, Argentina', country: 'Argentina', lat: -34.6037, lng: -58.3816, source: 'search' },
  { id: 'sao-paulo-br', label: 'São Paulo, Brazil', country: 'Brazil', lat: -23.5505, lng: -46.6333, source: 'search' },
];

interface NominatimItem {
  place_id?: number;
  lat?: string;
  lon?: string;
  display_name?: string;
  name?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    suburb?: string;
    state?: string;
    country?: string;
  };
}

function toLocation(item: NominatimItem): GlobalLocation | null {
  const lat = Number(item.lat);
  const lng = Number(item.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const a = item.address ?? {};
  const primary = a.city || a.town || a.village || a.suburb || item.name || (item.display_name ?? '').split(',')[0] || 'Somewhere';
  const country = a.country;
  const label = country && !primary.toLowerCase().includes(country.toLowerCase())
    ? `${primary}, ${country}`
    : (item.display_name ? item.display_name.split(',').slice(0, 2).map((s) => s.trim()).join(', ') : primary);
  return {
    id: String(item.place_id ?? `${lat.toFixed(4)},${lng.toFixed(4)}`),
    label,
    country,
    lat,
    lng,
    source: 'search',
  };
}

interface MapboxFeature {
  id?: string;
  text?: string;
  place_name?: string;
  center?: [number, number];
  context?: Array<{ id?: string; text?: string }>;
}

function toMapboxLocation(f: MapboxFeature): GlobalLocation | null {
  const [lng, lat] = f.center ?? [];
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const country = (f.context ?? []).find((c) => (c.id ?? '').startsWith('country'))?.text;
  const label = (f.place_name ?? f.text ?? 'Somewhere').trim();
  return {
    id: f.id ?? `${lat.toFixed(4)},${lng.toFixed(4)}`,
    label: label.length > 80 ? `${label.slice(0, 77)}…` : label,
    country,
    lat,
    lng,
    source: 'search',
  };
}

/** Mapbox Geocoding v5 — better POI coverage than Nominatim. Falls back on any failure or empty result. */
async function searchMapbox(q: string, signal?: AbortSignal): Promise<GlobalLocation[]> {
  const res = await fetch(mapboxGeocodeUrl(q, 6), { signal });
  if (!res.ok) throw new Error(`Mapbox geocoding failed (${res.status})`);
  const data = (await res.json()) as { features?: MapboxFeature[] };
  const spots = (data.features ?? []).map(toMapboxLocation).filter((x): x is GlobalLocation => !!x);
  if (spots.length === 0) throw new Error('Mapbox returned no results');
  return spots;
}

/** Search the world — Mapbox first, key-less Nominatim as the safety net. Online only. */
export async function searchLocations(query: string, signal?: AbortSignal): Promise<GlobalLocation[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  try {
    return await searchMapbox(q, signal);
  } catch {
    // fall through to Nominatim — never a dead search box while a free mirror lives
  }
  const url = new URL('https://nominatim.openstreetmap.org/search');
  url.searchParams.set('format', 'jsonv2');
  url.searchParams.set('limit', '6');
  url.searchParams.set('addressdetails', '1');
  url.searchParams.set('accept-language', 'en');
  url.searchParams.set('q', q);
  const res = await fetch(url.toString(), { signal, headers: { 'Accept-Language': 'en' } });
  if (!res.ok) throw new Error(`Location search failed (${res.status})`);
  const data = (await res.json()) as NominatimItem[];
  return data.map(toLocation).filter((x): x is GlobalLocation => !!x);
}

/** How far away a hand-checked place can be before we stop claiming local coverage. */
export const CURATED_RADIUS_KM = 400;

/** True when a hand-checked place sits near the anchor — the honest-shell gate. */
export function hasCuratedCoverage(p: { lat: number; lng: number }): boolean {
  return PLACES.some((q) => haversineKm(p, q) <= CURATED_RADIUS_KM);
}

/** Nearest hand-checked place to the anchor — where the shell CTA flies to. */
export function nearestCuratedPlace(p: { lat: number; lng: number }) {
  let best = PLACES[0];
  let bestKm = Infinity;
  for (const q of PLACES) {
    const km = haversineKm(p, q);
    if (km < bestKm) { bestKm = km; best = q; }
  }
  return { place: best, km: bestKm };
}
