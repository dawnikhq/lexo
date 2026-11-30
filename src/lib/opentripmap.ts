// OpenTripMap — free-tier keyed POI service (opentripmap.org, 1k-5k calls/day free).
// When VITE_OPENTRIPMAP_API_KEY is set, live cards get *real preview photos*,
// Wikidata rate scores and richer kinds. Without a key, everything here returns
// nothing and the UI quietly shows the un-enriched live finds. No key = no errors.

import { haversineKm } from './geo';
import type { LiveKind } from './live';

export interface OtmSpot {
  xid: string;
  name: string;
  kind: LiveKind;
  lat: number;
  lng: number;
  km: number;
  /** 0–3 (legacy scale). We only keep rate >= 2 — notable for tourists. */
  rate: number;
  kinds: string;
}

export interface OtmPreview {
  xid: string;
  image: string | null;
  description: string | null;
}

const ENV = (import.meta as unknown as { env?: Record<string, string | undefined> }).env ?? {};
const KEY = (ENV.VITE_OPENTRIPMAP_API_KEY ?? '').trim();

export const opentripmapConfigured = Boolean(KEY);

const CACHE_KEY = 'lexo.otm.v1';
const TTL_MS = 12 * 3600 * 1000;
const cacheCell = (lat: number, lng: number) => `${lat.toFixed(1)},${lng.toFixed(1)}`;

interface RadiusCache { ts: number; spots: Omit<OtmSpot, 'km'>[] }
interface PreviewBucket { ts: number; entries: Record<string, OtmPreview> }
interface CacheShape { radius: Record<string, RadiusCache>; previews: PreviewBucket | null }

const readCache = (): CacheShape => {
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as Partial<CacheShape> | null;
    return { radius: raw?.radius ?? {}, previews: raw?.previews ?? null };
  } catch {
    return { radius: {}, previews: null };
  }
};
const writeCache = (cache: CacheShape) => {
  try {
    const trim = <T extends { ts: number }>(o: Record<string, T>) =>
      Object.fromEntries(Object.entries(o).sort((a, b) => b[1].ts - a[1].ts).slice(0, 6));
    localStorage.setItem(CACHE_KEY, JSON.stringify({ radius: trim(cache.radius), previews: cache.previews }));
  } catch { /* optional cache */ }
};

const KIND_RULES: Array<[RegExp, LiveKind]> = [
  [/museums|galleries/i, 'museum'],
  [/historic|monuments_and_memorials|castles_and_fortifications|churches_and_cathedrals|mosques|temples|archaeological|battlefields|wayside_crosses/i, 'historic'],
  [/natural|mountains|springs|waterfalls|caves|geological|beaches/i, 'natural'],
  [/gardens_and_parks|parks|nature_reserves|gardens/i, 'park'],
  [/view_points|viewpoints/i, 'viewpoint'],
  [/public_art|art/i, 'artwork'],
];
const kindOfKinds = (kinds: string): LiveKind => {
  for (const [re, k] of KIND_RULES) if (re.test(kinds)) return k;
  return 'attraction';
};

interface RadiusFeature {
  geometry?: { coordinates?: [number, number] };
  properties?: { xid?: string; name?: string; rate?: number | string; kinds?: string };
}

/** Notable OTM spots around an anchor. Rate >= 2 only — the tourist-relevant tier. */
export async function fetchOpentripmapSpots(
  anchor: { lat: number; lng: number },
  opts: { radiusKm?: number; signal?: AbortSignal } = {},
): Promise<OtmSpot[]> {
  if (!KEY) return [];
  const radiusKm = Math.min(Math.max(opts.radiusKm ?? 90, 1), 150);
  const cell = cacheCell(anchor.lat, anchor.lng);
  const cache = readCache();
  const hit = cache.radius[cell];
  if (hit && Date.now() - hit.ts < TTL_MS) {
    return hit.spots.map((s) => ({ ...s, km: haversineKm(anchor, s) })).sort((a, b) => b.rate - a.rate || a.km - b.km);
  }
  const url = new URL('https://api.opentripmap.com/0.1/en/places/radius');
  url.searchParams.set('radius', String(Math.round(radiusKm * 1000)));
  url.searchParams.set('lon', anchor.lng.toFixed(4));
  url.searchParams.set('lat', anchor.lat.toFixed(4));
  url.searchParams.set('kinds', 'interesting_places');
  url.searchParams.set('rate', '2');
  url.searchParams.set('limit', '30');
  url.searchParams.set('format', 'geojson');
  url.searchParams.set('apikey', KEY);
  const res = await fetch(url.toString(), { signal: opts.signal });
  if (!res.ok) return hit ? hit.spots.map((s) => ({ ...s, km: haversineKm(anchor, s) })) : [];
  const json = (await res.json()) as { features?: RadiusFeature[] };
  const seen = new Set<string>();
  const spots: Omit<OtmSpot, 'km'>[] = [];
  for (const f of json.features ?? []) {
    const p = f.properties ?? {};
    const name = (p.name ?? '').trim();
    const xid = p.xid ?? '';
    const [lng, lat] = f.geometry?.coordinates ?? [];
    const rate = Number(p.rate ?? 0);
    if (!name || !xid || lat == null || lng == null || !Number.isFinite(rate) || rate < 2) continue;
    if (seen.has(xid)) continue;
    seen.add(xid);
    spots.push({ xid, name, kind: kindOfKinds(p.kinds ?? ''), lat, lng, rate, kinds: p.kinds ?? '' });
  }
  cache.radius[cell] = { ts: Date.now(), spots };
  writeCache(cache);
  return spots.map((s) => ({ ...s, km: haversineKm(anchor, s) })).sort((a, b) => b.rate - a.rate || a.km - b.km);
}

interface DetailResponse {
  xid?: string;
  preview?: { source?: string };
  wikipedia_extracts?: { text?: string };
}

/** Preview photo + one-line extract for a specific spot. Best-effort, never throws. */
export async function fetchOpentripmapPreview(
  xid: string,
  opts: { signal?: AbortSignal } = {},
): Promise<OtmPreview | null> {
  if (!KEY) return null;
  const cache = readCache();
  const bucket = cache.previews;
  if (bucket && Date.now() - bucket.ts < TTL_MS && bucket.entries[xid]) return bucket.entries[xid];
  try {
    const url = `https://api.opentripmap.com/0.1/en/places/xid/${encodeURIComponent(xid)}?apikey=${KEY}`;
    const res = await fetch(url, { signal: opts.signal });
    if (!res.ok) return null;
    const json = (await res.json()) as DetailResponse;
    const raw = json.wikipedia_extracts?.text?.replace(/\s+/g, ' ').trim() ?? '';
    const preview: OtmPreview = {
      xid,
      image: json.preview?.source && /^https?:\/\//.test(json.preview.source) ? json.preview.source : null,
      description: raw ? (raw.length > 160 ? `${raw.slice(0, 157)}…` : raw) : null,
    };
    const fresh: PreviewBucket = cache.previews && Date.now() - cache.previews.ts < TTL_MS ? cache.previews : { ts: Date.now(), entries: {} };
    fresh.entries[xid] = preview;
    cache.previews = fresh;
    writeCache(cache);
    return preview;
  } catch {
    return null;
  }
}
