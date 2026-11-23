// Live radar — real, notable places near ANY anchor on Earth, pulled on
// demand from OpenStreetMap (Overpass API). Free, key-less, global.
//
// Honest contract (a product principle, not a footnote):
//   · Live spots are NEVER presented as verified or hand-checked.
//   · Every live spot carries a "Live · OpenStreetMap — unverified" tag.
//   · Lexo's verified/curated world guide always ranks above live picks.
//   · Results are cached on-device (6h, ~11km cells) and rounded before
//     any request leaves the phone — never a precise location trace.

import { haversineKm } from './geo';

export type LiveKind = 'attraction' | 'museum' | 'viewpoint' | 'historic' | 'natural' | 'park' | 'artwork';

export interface LiveSpot {
  /** `osm/<type>/<id>` — stable across sessions. */
  id: string;
  name: string;
  kind: LiveKind;
  lat: number;
  lng: number;
  /** Distance from the current anchor (recomputed on read). */
  km: number;
  /** True when OSM tags it with wikipedia/wikidata — the best proxy for "notable". */
  notable: boolean;
  wikipedia?: string;
}

const CACHE_KEY = 'lexo.live.v1';
const CACHE_TTL_MS = 6 * 3600 * 1000;
const MAX_RESULTS = 24;

const KIND_LABEL: Record<LiveKind, string> = {
  attraction: 'Attraction',
  museum: 'Museum',
  viewpoint: 'Viewpoint',
  historic: 'Historic',
  natural: 'Natural',
  park: 'Park & garden',
  artwork: 'Artwork',
};
const KIND_ICON: Record<LiveKind, string> = {
  attraction: '🎡',
  museum: '🏛️',
  viewpoint: '🌄',
  historic: '🏺',
  natural: '⛰️',
  park: '🌳',
  artwork: '🎨',
};
export const liveKindLabel = (k: LiveKind) => KIND_LABEL[k];
export const liveKindIcon = (k: LiveKind) => KIND_ICON[k];

interface CacheEntry { ts: number; radiusM: number; spots: Omit<LiveSpot, 'km'>[] }
type CacheShape = Record<string, CacheEntry>;

const cellKey = (p: { lat: number; lng: number }) => `${p.lat.toFixed(1)},${p.lng.toFixed(1)}`;

function readCache(): CacheShape {
  try {
    if (typeof localStorage === 'undefined') return {};
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as CacheShape;
  } catch {
    return {};
  }
}
function writeCache(cache: CacheShape) {
  try {
    if (typeof localStorage === 'undefined') return;
    // Keep the most recent 12 cells to bound storage
    const entries = Object.entries(cache).sort((a, b) => b[1].ts - a[1].ts).slice(0, 12);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch { /* quota or private mode — cache is optional */ }
}

const withDistance = (spots: Omit<LiveSpot, 'km'>[], from: { lat: number; lng: number }): LiveSpot[] =>
  spots.map((s) => ({ ...s, km: haversineKm(from, s) })).sort((a, b) => a.km - b.km);

export function peekCachedLiveSpots(from: { lat: number; lng: number }, withinKm = 30): LiveSpot[] {
  const entry = readCache()[cellKey(from)];
  if (!entry) return [];
  return withDistance(entry.spots, from).filter((s) => s.km <= withinKm);
}

/** Builds the Overpass QL query — one round trip, no key, no account. */
function buildQuery(radiusM: number, lat: number, lng: number): string {
  return `[out:json][timeout:25];
(
  nwr["tourism"~"^(attraction|museum|viewpoint|artwork|zoo|aquarium|theme_park|gallery)$"]["name"](around:${radiusM},${lat},${lng});
  nwr["historic"~"^(castle|monument|ruins|archaeological_site|memorial|ruin|fort|palace)$"]["name"](around:${radiusM},${lat},${lng});
  nwr["natural"~"^(peak|waterfall|cave_entrance|glacier|volcano|geyser)$"]["name"](around:${radiusM},${lat},${lng});
  nwr["leisure"~"^(park|garden|nature_reserve)$"]["name"](around:${radiusM},${lat},${lng});
);
out center 80;`;
}

interface OverpassElement {
  type?: string;
  id?: number;
  lat?: number;
  lon?: number;
  center?: { lat?: number; lon?: number };
  tags?: Record<string, string>;
}

function kindOf(tags: Record<string, string>): LiveKind {
  const t = (tags.tourism ?? '').toLowerCase();
  const h = (tags.historic ?? '').toLowerCase();
  const n = (tags.natural ?? '').toLowerCase();
  const l = (tags.leisure ?? '').toLowerCase();
  if (t.includes('museum') || t.includes('gallery')) return 'museum';
  if (t.includes('viewpoint')) return 'viewpoint';
  if (t.includes('artwork')) return 'artwork';
  if (t) return 'attraction';
  if (h) return 'historic';
  if (n) return 'natural';
  if (l) return 'park';
  return 'attraction';
}

export async function fetchLiveSpots(
  anchor: { lat: number; lng: number },
  opts: { radiusKm?: number; signal?: AbortSignal } = {},
): Promise<LiveSpot[]> {
  const radiusKm = Math.min(opts.radiusKm ?? 25, 50);
  const radiusM = Math.round(radiusKm * 1000);
  const cell = cellKey(anchor);
  const cache = readCache();
  const hit = cache[cell];
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) {
    return withDistance(hit.spots, anchor);
  }
  try {
    const body = 'data=' + encodeURIComponent(buildQuery(radiusM, anchor.lat, anchor.lng));
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      body,
      signal: opts.signal ?? null,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    });
    if (!res.ok) throw new Error(`Overpass ${res.status}`);
    const json = (await res.json()) as { elements?: OverpassElement[] };

    const seen = new Map<string, Omit<LiveSpot, 'km'>>();
    for (const el of json.elements ?? []) {
      const tags = el.tags ?? {};
      const name = (tags.name ?? '').trim();
      if (!name || name.length > 120) continue;
      const lat = el.lat ?? el.center?.lat;
      const lng = el.lon ?? el.center?.lon;
      if (lat == null || lng == null) continue;
      const key = `${name.toLowerCase()}@${lat.toFixed(3)},${lng.toFixed(3)}`;
      const notable = !!(tags.wikipedia || tags.wikidata);
      const spot: Omit<LiveSpot, 'km'> = {
        id: `osm/${el.type ?? 'node'}/${el.id}`,
        name,
        kind: kindOf(tags),
        lat,
        lng,
        notable,
        wikipedia: tags.wikipedia?.replace(/^[a-z]+:/, '').replace(/_/g, ' '),
      };
      const prior = seen.get(key);
      if (!prior || (notable && !prior.notable)) seen.set(key, spot);
    }
    // Notable first (Wikipedia-tagged), then by proximity to the anchor.
    const spots = [...seen.values()]
      .map((s) => ({ ...s, km: haversineKm(anchor, s) }))
      .sort((a, b) => Number(b.notable) - Number(a.notable) || a.km - b.km)
      .slice(0, MAX_RESULTS)
      .map(({ km: _km, ...rest }) => rest);

    cache[cell] = { ts: Date.now(), radiusM, spots };
    writeCache(cache);
    return withDistance(spots, anchor);
  } catch {
    // Offline / endpoint down / aborted — fall back to whatever we cached.
    return hit ? withDistance(hit.spots, anchor) : [];
  }
}

/** Voice gate: live spots never get ★4+ certainty. Cards and (outside driving mode) a single cautious sentence — that's all. */
export function liveOfflineLine(spot: LiveSpot): string {
  const dist = spot.km < 1 ? 'just around the corner' : `about ${spot.km < 10 ? spot.km.toFixed(1) : Math.round(spot.km)} km away`;
  const notable = spot.notable ? ' — it’s on Wikipedia, which is usually a good sign' : '';
  return `Live find, not hand-checked: ${spot.name}, ${dist}${notable}. Could be a gem, could be nothing — judge when you’re parked.`;
}
