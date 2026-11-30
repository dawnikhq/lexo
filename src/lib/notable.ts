// Notable near you — the *objective* notability layer. Live from Wikidata's
// SPARQL endpoint (key-less, CORS-open): items of tourist-adjacent classes
// with geographic coordinates, ranked by how many language Wikipedias
// cover them ("sitelinks").
//
// Honest contract: sitelinks mean "the world wrote about this", nothing more.
// Quality, access and hours are unverified — exactly like every live find.
// 24h cache per ~11 km cell; failures degrade to "no notable list" silently.

import { haversineKm } from './geo';
import type { LiveKind } from './live';

export interface NotableSpot {
  /** Wikidata QID, e.g. Q12345 */
  id: string;
  name: string;
  kind: LiveKind;
  lat: number;
  lng: number;
  km: number;
  /** How many language Wikipedias have an article — the notability signal. */
  sitelinks: number;
  wikiUrl: string;
}

const ENDPOINT = 'https://query.wikidata.org/sparql';
const CACHE_KEY = 'lexo.notable.v2';
const TTL_MS = 24 * 3600 * 1000;
const MAX_RESULTS = 30;

const KIND_BY_CLASS: Record<string, LiveKind> = {
  'wd:Q570116': 'attraction', // tourist attraction
  'wd:Q33506': 'museum',      // museum
  'wd:Q839954': 'historic',   // archaeological site
  'wd:Q23413': 'historic',    // castle
  'wd:Q11772': 'historic',    // palace
  'wd:Q500238': 'historic',   // monument
  'wd:Q838948': 'artwork',    // work of art (public)
  'wd:Q1107656': 'park',      // garden
  'wd:Q22698': 'park',        // park
  'wd:Q34038': 'natural',     // waterfall
  'wd:Q8502': 'natural',      // mountain
};

const VALUES = Object.keys(KIND_BY_CLASS).join(' ');

interface CacheShape { [cell: string]: { ts: number; spots: Omit<NotableSpot, 'km'>[] } }
const cellKey = (p: { lat: number; lng: number }) => `${p.lat.toFixed(1)},${p.lng.toFixed(1)}`;

const readCache = (): CacheShape => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as CacheShape; } catch { return {}; }
};
const writeCache = (c: CacheShape) => {
  try {
    const keep = Object.entries(c).sort((a, b) => b[1].ts - a[1].ts).slice(0, 8);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* optional */ }
};

const withDistance = (spots: Omit<NotableSpot, 'km'>[], from: { lat: number; lng: number }): NotableSpot[] =>
  spots.map((s) => ({ ...s, km: haversineKm(from, s) })).sort((a, b) => b.sitelinks - a.sitelinks || a.km - b.km);

/** Wikidata sitelinks near an anchor — the best free notability signal on Earth. */
export async function fetchNotableSpots(
  anchor: { lat: number; lng: number },
  opts: { radiusKm?: number; signal?: AbortSignal; minSitelinks?: number } = {},
): Promise<NotableSpot[]> {
  const radiusKm = Math.min(Math.max(opts.radiusKm ?? 90, 2), 150);
  const minSitelinks = Math.max(2, Math.floor(opts.minSitelinks ?? 4));
  const cell = cellKey(anchor);
  const cache = readCache();
  const hit = cache[cell];
  if (hit && Date.now() - hit.ts < TTL_MS) return withDistance(hit.spots, anchor);

  const center = `Point(${anchor.lng.toFixed(4)} ${anchor.lat.toFixed(4)})`;
  const q = `SELECT DISTINCT ?item ?itemLabel ?cls ?coord ?sitelinks WHERE {
    SERVICE wikibase:around {
      ?item wdt:P625 ?coord .
      bd:serviceParam wikibase:center "${center}"^^geo:wktLiteral .
      bd:serviceParam wikibase:radius "${Math.round(radiusKm)}" .
    }
    ?item wikibase:sitelinks ?sitelinks .
    FILTER(?sitelinks >= ${minSitelinks}) .
    VALUES ?cls { ${VALUES} }
    ?item wdt:P31/wdt:P279* ?cls .
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }
  ORDER BY DESC(?sitelinks)
  LIMIT ${MAX_RESULTS}`;

  const url = `${ENDPOINT}?query=${encodeURIComponent(q)}&format=json`;
  const res = await fetch(url, { signal: opts.signal, headers: { accept: 'application/sparql-results+json' } });
  if (!res.ok) throw new Error(`Wikidata ${res.status}`);
  const json = (await res.json()) as {
    results?: { bindings?: Array<{ item?: { value: string }; itemLabel?: { value: string }; cls?: { value: string }; coord?: { value: string }; sitelinks?: { value: string } }> };
  };

  const seen = new Set<string>();
  const spots: Omit<NotableSpot, 'km'>[] = [];
  for (const b of json.results?.bindings ?? []) {
    const uri = b.item?.value ?? '';
    const qid = uri.split('/').pop() ?? '';
    const name = (b.itemLabel?.value ?? '').trim();
    const cls = (b.cls?.value ?? '').split('/').pop() ?? '';
    const wkt = b.coord?.value ?? '';
    const m = /Point\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)/.exec(wkt);
    const sitelinks = Number(b.sitelinks?.value ?? 0);
    if (!qid || !name || /^Q\d+$/.test(name) || !m || !Number.isFinite(sitelinks)) continue;
    const lng = Number(m[1]), lat = Number(m[2]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (seen.has(qid)) continue;
    seen.add(qid);
    spots.push({
      id: qid,
      name: name.length > 120 ? name.slice(0, 120) : name,
      kind: KIND_BY_CLASS[`wd:${cls}`] ?? 'attraction',
      lat,
      lng,
      sitelinks,
      wikiUrl: `https://www.wikidata.org/wiki/${qid}`,
    });
  }
  cache[cell] = { ts: Date.now(), spots };
  writeCache(cache);
  return withDistance(spots, anchor);
}

/** Token-overlap name match — cheap dedup between OSM names and Wikidata labels. */
export function similarName(a: string, b: string): boolean {
  const tok = (s: string) => new Set(s.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 2));
  const A = tok(a), B = tok(b);
  if (!A.size || !B.size) return false;
  let inter = 0;
  for (const w of A) if (B.has(w)) inter += 1;
  return inter / Math.min(A.size, B.size) > 0.6;
}
