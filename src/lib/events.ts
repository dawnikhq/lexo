// Live events — Ticketmaster Discovery API. Requires VITE_TICKETMASTER_API_KEY
// (free at developer.ticketmaster.com). Without a key this module returns an
// empty list and the UI renders nothing — Lexo never invents an event, a
// stage, or a price.

export interface LiveEvent {
  id: string;
  name: string;
  url: string;
  dateLabel: string; // ISO date, e.g. 2026-12-04
  venue: string | null;
  city: string | null;
}

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const KEY = (ENV.VITE_TICKETMASTER_API_KEY ?? '').trim();
const CACHE_KEY = 'lexo.events.v1';
const TTL_MS = 30 * 60 * 1000;

export const eventsConfigured = Boolean(KEY);

interface CacheEntry { ts: number; events: LiveEvent[] }
const cacheKey = (lat: number, lng: number) => `${lat.toFixed(1)},${lng.toFixed(1)}`;

export async function fetchNearbyEvents(anchor: { lat: number; lng: number }, signal?: AbortSignal): Promise<LiveEvent[]> {
  if (!KEY) return [];
  let cache: Record<string, CacheEntry> = {};
  try { cache = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Record<string, CacheEntry>; } catch { cache = {}; }
  const hit = cache[cacheKey(anchor.lat, anchor.lng)];
  if (hit && Date.now() - hit.ts < TTL_MS) return hit.events;

  try {
    const url = new URL('https://app.ticketmaster.com/discovery/v2/events.json');
    url.searchParams.set('apikey', KEY);
    url.searchParams.set('latlong', `${anchor.lat.toFixed(4)},${anchor.lng.toFixed(4)}`);
    url.searchParams.set('radius', '30');
    url.searchParams.set('unit', 'km');
    url.searchParams.set('sort', 'date,asc');
    url.searchParams.set('size', '8');
    url.searchParams.set('locale', '*');
    const res = await fetch(url.toString(), { signal });
    if (!res.ok) return hit?.events ?? [];
    const json = (await res.json()) as {
      _embedded?: { events?: Array<{ id?: string; name?: string; url?: string; dates?: { start?: { localDate?: string } }; _embedded?: { venues?: Array<{ name?: string; city?: { name?: string } }> } }> };
    };
    const events: LiveEvent[] = (json._embedded?.events ?? [])
      .filter((e) => e?.id && e?.name && e?.url && e?.dates?.start?.localDate)
      .map((e) => ({
        id: e.id as string,
        name: e.name as string,
        url: e.url as string,
        dateLabel: e.dates!.start!.localDate as string,
        venue: e._embedded?.venues?.[0]?.name ?? null,
        city: e._embedded?.venues?.[0]?.city?.name ?? null,
      }))
      .slice(0, 8);
    cache[cacheKey(anchor.lat, anchor.lng)] = { ts: Date.now(), events };
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* optional */ }
    return events;
  } catch {
    return hit?.events ?? [];
  }
}
