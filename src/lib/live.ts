// Live radar — real places across ANY anchored area on Earth, pulled on
// demand from OpenStreetMap (Overpass API). Free, key-less, global.
//
// Lexo doesn't look 25 km around a dot and call that the world. The scan
// sweeps the WHOLE anchored location (the city/region the user picked or
// is standing in) — popular finds, quiet ones, unusual ones — so the
// mix is never 30 of the same kind.
//
// Honest contract (a product principle, not a footnote):
//   · Live spots are NEVER presented as verified or hand-checked.
//   · Every live spot carries a "Live · OpenStreetMap — unverified" tag.
//   · Lexo's verified/curated world guide always ranks above live picks.
//   · Results are cached on-device (6h, ~11km cells). Requests truncate
//     the anchor to ~1km (2 decimals) — never a precise location trace.
//   · If VITE_WORLD_POI_URL is set (self-hosted Supabase service), it is
//     tried first; any failure falls back to public Overpass, then cache.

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

export type LiveBBox = [number, number, number, number]; // south, west, north, east
/** Sweep the feature's actual footprint when we know it (state, park, reserve). */
const bboxSpansOk = (b: LiveBBox) => (b[2] - b[0]) <= 5 && (b[3] - b[1]) <= 5 && b[0] < b[2] && b[1] < b[3];
const whereClause = (radiusM: number, lat: number, lng: number, bbox?: LiveBBox | null) =>
  bbox && bboxSpansOk(bbox) ? `(${bbox[0]},${bbox[1]},${bbox[2]},${bbox[3]})` : `(around:${radiusM},${Number(lat.toFixed(2))},${Number(lng.toFixed(2))})`;

const CACHE_KEY = 'lexo.live.v1';
const CACHE_TTL_MS = 6 * 3600 * 1000;
const MAX_RESULTS = 30;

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

const cellKey = (p: { lat: number; lng: number }, bbox?: LiveBBox | null) =>
  bbox && bboxSpansOk(bbox) ? `${bbox.map((n) => n.toFixed(1)).join(',')}` : `${p.lat.toFixed(1)},${p.lng.toFixed(1)}`;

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

export function peekCachedLiveSpots(from: { lat: number; lng: number }, withinKm = 200): LiveSpot[] {
  const entry = readCache()[cellKey(from)];
  if (!entry) return [];
  return withDistance(entry.spots, from).filter((s) => s.km <= withinKm);
}

/** Builds the Overpass QL query — one round trip, no key, no account. */
function buildQuery(radiusM: number, lat: number, lng: number, bbox?: LiveBBox | null): string {
  const qLat = Number(lat.toFixed(2)), qLng = Number(lng.toFixed(2)); // ~1km — never the precise anchor
  const where = whereClause(radiusM, qLat, qLng, bbox);
  return `[out:json][timeout:25];
(
  nwr["tourism"~"^(attraction|museum|viewpoint|artwork|zoo|aquarium|theme_park|gallery)$"]["name"]${where};
  nwr["historic"~"^(castle|monument|ruins|archaeological_site|memorial|ruin|fort|palace|monastery|abbey)$"]["name"]${where};
  nwr["natural"~"^(peak|waterfall|cave_entrance|glacier|volcano|geyser|beach|cliff|reef)$"]["name"]${where};
  nwr["leisure"~"^(park|garden|nature_reserve|wildlife_park|wildlife_reserve)$"]["name"]${where};
  nwr["landuse"="conservation"]["name"]${where};
);
out center 240;`;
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
  const lu = (tags.landuse ?? '').toLowerCase();
  if (lu === 'conservation') return 'natural';
  return 'attraction';
}

const KIND_ORDER: LiveKind[] = ['attraction', 'museum', 'viewpoint', 'natural', 'park', 'historic', 'artwork'];

/**
 * Mix the sweep: round-robin across kinds so the radar blends popular finds
 * (Wikipedia/wikidata-tagged), quiet ones and unusual ones — never 30 of the
 * same thing. Within each kind, notable first, then nearest to the anchor.
 */
function diversify<T extends Omit<LiveSpot, 'km'> & { km: number }>(spots: T[], max: number): T[] {
  const buckets = new Map<LiveKind, T[]>();
  for (const spot of spots) {
    const bucket = buckets.get(spot.kind);
    if (bucket) bucket.push(spot); else buckets.set(spot.kind, [spot]);
  }
  for (const bucket of buckets.values()) {
    bucket.sort((a, b) => Number(b.notable) - Number(a.notable) || a.km - b.km);
  }
  const order = [...KIND_ORDER.filter((k) => buckets.has(k)), ...[...buckets.keys()].filter((k) => !KIND_ORDER.includes(k))];
  const out: T[] = [];
  for (let pass = 0; out.length < max; pass++) {
    let moved = false;
    for (const kind of order) {
      const bucket = buckets.get(kind);
      if (bucket?.[pass]) { out.push(bucket[pass]); moved = true; if (out.length >= max) break; }
    }
    if (!moved) break;
  }
  return out;
}

/** Public Overpass mirrors, tried in order — one rate-limited mirror must not empty the radar. */
const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

/** POST an Overpass QL query, walking the mirrors until one answers. Throws when every mirror fails. */
async function postOverpass(query: string, timeoutMs: number, signal?: AbortSignal): Promise<{ elements?: OverpassElement[] }> {
  const body = 'data=' + encodeURIComponent(query);
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    if (signal?.aborted) break;
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        body,
        signal: withTimeoutSignal(signal, timeoutMs),
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
      });
      if (!res.ok) { lastError = new Error(`Overpass ${res.status} from ${endpoint}`); continue; }
      return (await res.json()) as { elements?: OverpassElement[] };
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError instanceof Error ? lastError : new Error('All Overpass mirrors unreachable');
}

const WORLD_POI_URL = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_WORLD_POI_URL ?? '').trim();
const VALID_KINDS: ReadonlySet<string> = new Set(['attraction', 'museum', 'viewpoint', 'historic', 'natural', 'park', 'artwork']);

/** Combine a caller's abort signal with a hard timeout, so a slow service never hangs the UI. */
function withTimeoutSignal(signal: AbortSignal | undefined, ms: number): AbortSignal | null {
  const Static = AbortSignal as unknown as { timeout?: (n: number) => AbortSignal; any?: (xs: AbortSignal[]) => AbortSignal };
  const timeout = Static.timeout?.(ms);
  if (timeout && Static.any) return Static.any(signal ? [timeout, signal] : [timeout]);
  return signal ?? timeout ?? null;
}

/** Normalise spots coming back from the world_poi service. */
function normalizeServiceSpots(list: Array<Partial<LiveSpot>>): Omit<LiveSpot, 'km'>[] {
  return list
    .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && Number.isFinite(s.lat) && Number.isFinite(s.lng))
    .slice(0, MAX_RESULTS)
    .map((s) => ({
      id: s.id as string,
      name: s.name as string,
      kind: (VALID_KINDS.has(s.kind as string) ? s.kind : 'attraction') as LiveKind,
      lat: s.lat as number,
      lng: s.lng as number,
      notable: Boolean(s.notable),
      wikipedia: typeof s.wikipedia === 'string' ? s.wikipedia : undefined,
    }));
}

/** Try the self-hosted Supabase world_poi service first. Returns null on any failure. */
async function fetchFromWorldPoiService(
  anchor: { lat: number; lng: number },
  radiusKm: number,
  signal?: AbortSignal,
  bbox?: LiveBBox | null,
): Promise<Omit<LiveSpot, 'km'>[] | null> {
  const qLat = anchor.lat.toFixed(2), qLng = anchor.lng.toFixed(2);
  const bboxQ = bbox && bboxSpansOk(bbox) ? `&bbox=${bbox.map((n) => n.toFixed(3)).join(',')}` : '';
  const res = await fetch(`${WORLD_POI_URL}?lat=${qLat}&lng=${qLng}&radius=${radiusKm}${bboxQ}`, {
    // The service may cold-start into a slow Overpass call server-side — never let it hang forever.
    signal: withTimeoutSignal(signal, 18_000),
    headers: { accept: 'application/json' },
  });
  if (!res.ok) return null;
  const json = (await res.json()) as { spots?: Array<Partial<LiveSpot>> };
  if (!Array.isArray(json?.spots)) return null;
  return normalizeServiceSpots(json.spots ?? []);
}

/** Shared: parse Overpass elements into deduped named spots. */
function parseNamedElements(elements: OverpassElement[]): Omit<LiveSpot, 'km'>[] {
  const seen = new Map<string, Omit<LiveSpot, 'km'>>();
  for (const el of elements) {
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
  return [...seen.values()];
}

/** Direct Overpass sweep — the broadest view of what OSM knows in the area. */
async function fetchFromOverpass(
  anchor: { lat: number; lng: number },
  radiusM: number,
  signal?: AbortSignal,
  bbox?: LiveBBox | null,
): Promise<Omit<LiveSpot, 'km'>[]> {
  const json = await postOverpass(buildQuery(radiusM, anchor.lat, anchor.lng, bbox), 20_000, signal);
  return parseNamedElements(json.elements ?? []);
}

const escapeOverpassRegex = (raw: string) => raw.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&').slice(0, 80);

const buildNameQuery = (radiusM: number, lat: number, lng: number, name: string, bbox?: LiveBBox | null): string => {
  const esc = escapeOverpassRegex(name);
  const where = whereClause(radiusM, lat, lng, bbox);
  return `[out:json][timeout:25];(
  nwr["tourism"]["name"~"${esc}",i]${where};
  nwr["historic"]["name"~"${esc}",i]${where};
  nwr["natural"]["name"~"${esc}",i]${where};
  nwr["leisure"]["name"~"${esc}",i]${where};
  nwr["landuse"="conservation"]["name"~"${esc}",i]${where};
);
out center 60;`;
};

/**
 * Live name search — asks OpenStreetMap (via our service when available) for
 * places anywhere near the anchor whose name matches the query. Used by Explore's
 * search box so a find that didn't survive the 30-item area mix is still one
 * tap away. Never cached silently into the area cache; distances recomputed.
 */
export async function searchLiveSpots(
  from: { lat: number; lng: number },
  query: string,
  opts: { radiusKm?: number; signal?: AbortSignal; bbox?: LiveBBox | null } = {},
): Promise<LiveSpot[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const radiusKm = Math.min(Math.max(opts.radiusKm ?? 120, 5), 150);
  const radiusM = Math.round(radiusKm * 1000);
  const qLat = from.lat.toFixed(2), qLng = from.lng.toFixed(2);
  const bbox = opts.bbox ?? null;
  const bboxQ = bbox && bboxSpansOk(bbox) ? `&bbox=${bbox.map((n) => n.toFixed(3)).join(',')}` : '';

  if (WORLD_POI_URL) {
    try {
      const res = await fetch(`${WORLD_POI_URL}?lat=${qLat}&lng=${qLng}&radius=${radiusKm}${bboxQ}&q=${encodeURIComponent(q)}`, {
        signal: withTimeoutSignal(opts.signal, 15_000),
        headers: { accept: 'application/json' },
      });
      if (res.ok) {
        const json = (await res.json()) as { spots?: Array<Partial<LiveSpot>> };
        if (Array.isArray(json?.spots)) {
          const wanted = q.toLowerCase();
          const filtered = normalizeServiceSpots(json.spots).filter((s) =>
            s.name.toLowerCase().includes(wanted));
          if (filtered.length) return withDistance(filtered, from).slice(0, MAX_RESULTS);
        }
      }
    } catch {
      // fall through to public Overpass
    }
  }

  const json = await postOverpass(buildNameQuery(radiusM, from.lat, from.lng, q, bbox), 20_000, opts.signal);
  return withDistance(parseNamedElements(json.elements ?? []), from).slice(0, MAX_RESULTS);
}

/** Merge two spot lists, deduped by OSM id then by name@position (notable wins). */
function mergeSpots(a: Omit<LiveSpot, 'km'>[], b: Omit<LiveSpot, 'km'>[]): Omit<LiveSpot, 'km'>[] {
  const out = new Map<string, Omit<LiveSpot, 'km'>>();
  for (const s of [...a, ...b]) {
    const key = `${s.name.toLowerCase()}@${s.lat.toFixed(3)},${s.lng.toFixed(3)}`;
    const prior = out.get(key);
    if (!prior || (s.notable && !prior.notable)) out.set(key, s);
  }
  return [...out.values()];
}

export async function fetchLiveSpots(
  anchor: { lat: number; lng: number },
  opts: { radiusKm?: number; signal?: AbortSignal; bbox?: LiveBBox | null } = {},
): Promise<LiveSpot[]> {
  const radiusKm = Math.min(Math.max(opts.radiusKm ?? 90, 5), 120);
  const radiusM = Math.round(radiusKm * 1000);
  const bbox = opts.bbox ?? null;
  const cell = cellKey(anchor, bbox);
  const cache = readCache();
  const hit = cache[cell];
  // A cached cell only counts if it covers at least the requested sweep —
  // a 25 km scan from before the whole-area upgrade must not masquerade as one.
  if (hit && hit.radiusM >= radiusM && Date.now() - hit.ts < CACHE_TTL_MS) {
    return withDistance(hit.spots, anchor);
  }
  try {
    let merged: Omit<LiveSpot, 'km'>[] | null = null;
    if (WORLD_POI_URL) {
      const fromService = await fetchFromWorldPoiService(anchor, radiusKm, opts.signal, bbox).catch(() => null);
      if (fromService && fromService.length) {
        merged = fromService;
        // Sparse service cache (under-mapped areas, previously narrow sweeps):
        // top up with the broader direct sweep so nothing findable is hidden.
        if (fromService.length < 12) {
          const topped = await fetchFromOverpass(anchor, radiusM, opts.signal, bbox).catch(() => null);
          if (topped?.length) merged = mergeSpots(merged, topped);
        }
      }
    }
    if (!merged) merged = await fetchFromOverpass(anchor, radiusM, opts.signal, bbox);

    // The whole anchored area, mixed: popular + quiet + unusual, round-robin
    // across kinds (notable first within each kind, then nearest).
    const spots = diversify(merged.map((s) => ({ ...s, km: haversineKm(anchor, s) })), MAX_RESULTS)
      .map(({ km: _km, ...rest }) => rest);

    // Never cache an empty sweep — a quiet day must not poison the radar for 6 h
    if (spots.length) {
      cache[cell] = { ts: Date.now(), radiusM, spots };
      writeCache(cache);
    }
    return withDistance(spots, anchor);
  } catch (err) {
    // Offline / endpoint down / rate-limited — fall back to whatever we cached.
    // With no cache there is NO honest fallback: surface the failure instead of
    // rendering a fictional "0 live places".
    if (hit) return withDistance(hit.spots, anchor);
    throw err instanceof Error ? err : new Error('live radar unreachable');
  }
}

/** Voice gate: live spots never get ★4+ certainty. Cards and (outside driving mode) a single cautious sentence — that's all. */
export function liveOfflineLine(spot: LiveSpot): string {
  const dist = spot.km < 1 ? 'just around the corner' : `about ${spot.km < 10 ? spot.km.toFixed(1) : Math.round(spot.km)} km away`;
  const notable = spot.notable ? ' — it’s on Wikipedia, which is usually a good sign' : '';
  return `Live find, not hand-checked: ${spot.name}, ${dist}${notable}. Could be a gem, could be nothing — judge when you’re parked.`;
}
