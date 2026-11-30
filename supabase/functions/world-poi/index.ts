// Lexo — world-poi edge function (option 3: self-hosted POI service)
//
// GET /functions/v1/world-poi?lat=51.5&lng=-0.12&radius=90
//   → { source: "cache" | "overpass", spots: [...] }
// Sweeps the WHOLE anchored area (default 90 km, cap 120 km) — popular
// finds, quiet ones, unusual ones — round-robined across kinds so the mix
// is never 30 of the same kind. The sweep covers the same categories the
// client does, including leisure=nature_reserve (wildlife parks, reserves).
//
// 1) Serves rows from public.world_poi (bbox pre-filter + haversine, fast).
// 2) On a cache miss it queries Overpass server-side, upserts what it finds
//    into world_poi, and returns it — the service gets smarter with use.
// 3) Everything public-read, nothing personal: no user data ever enters this
//    table. Deployed with verify_jwt=false on purpose (same data Overpass serves).
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const KIND_ORDER = ['attraction', 'museum', 'viewpoint', 'natural', 'park', 'historic', 'artwork'];

/** Round-robin across kinds (notable first per kind, then nearest) — popular + quiet + unusual. */
function diversify(spots: any[], max: number) {
  const buckets = new Map<string, any[]>();
  for (const s of spots) {
    const bucket = buckets.get(s.kind);
    if (bucket) bucket.push(s); else buckets.set(s.kind, [s]);
  }
  for (const bucket of buckets.values()) {
    bucket.sort((a: any, b: any) => Number(b.notable) - Number(a.notable) || a.km - b.km);
  }
  const order = [...KIND_ORDER.filter((k) => buckets.has(k)), ...[...buckets.keys()].filter((k) => !KIND_ORDER.includes(k))];
  const out: any[] = [];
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

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

const haversine = (lat1: number, lng1: number, lat2: number, lng2: number) => {
  const R = 6371, rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLng = rad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
};

const OVERPASS_MIRRORS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.private.coffee/api/interpreter',
];

async function runOverpass(ql: string) {
  let json: any = null;
  for (const mirror of OVERPASS_MIRRORS) {
    try {
      const res = await fetch(mirror, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': 'LexoPOI/1.0 (+https://lexo-dawnik.vercel.app)',
          'Accept': 'application/json',
        },
        body: 'data=' + encodeURIComponent(ql),
      });
      if (!res.ok) { console.error('overpass upstream HTTP', res.status, 'from', mirror); continue; }
      json = await res.json();
      break;
    } catch (err) {
      console.error('overpass upstream error from', mirror, String(err));
    }
  }
  if (!json) return [];
  return (json.elements ?? []).filter((el: any) => el.tags?.name).map((el: any) => ({
    id: `osm/${el.type}/${el.id}`,
    name: el.tags.name,
    kind: el.tags.tourism === 'museum' || el.tags.tourism === 'gallery' ? 'museum'
      : el.tags.tourism === 'viewpoint' || el.tags.natural === 'peak' ? 'viewpoint'
      : el.tags.tourism === 'artwork' ? 'artwork'
      : el.tags.historic ? 'historic'
      : el.tags.natural ? 'natural'
      : el.tags.leisure ? 'park'
      : el.tags.landuse === 'conservation' ? 'natural'
      : 'attraction',
    lat: el.lat ?? el.center?.lat, lng: el.lon ?? el.center?.lon,
    notable: Boolean(el.tags.wikipedia || el.tags.wikidata),
    wikipedia: el.tags.wikipedia?.replace(/^en:/, ''), wikidata: el.tags.wikidata,
  })).filter((s: any) => Number.isFinite(s.lat));
}

type BBox = [number, number, number, number]; // south, west, north, east
const around = (radiusM: number, lat: number, lng: number, bbox: BBox | null) =>
  bbox ? `(${bbox[0]},${bbox[1]},${bbox[2]},${bbox[3]})` : `(around:${radiusM},${lat},${lng})`;

const SWEEP_QUERY = (where: string) => `[out:json][timeout:25];(
  nwr["tourism"~"^(attraction|museum|viewpoint|artwork|zoo|aquarium|theme_park|gallery)$"]["name"]${where};
  nwr["historic"~"^(castle|monument|ruins|archaeological_site|memorial|ruin|fort|palace|monastery|abbey)$"]["name"]${where};
  nwr["natural"~"^(peak|waterfall|volcano|cave_entrance|beach|cliff|reef|glacier|geyser)$"]["name"]${where};
  nwr["leisure"~"^(park|garden|nature_reserve|wildlife_park|wildlife_reserve)$"]["name"]${where};
  nwr["landuse"="conservation"]["name"]${where};
);out center 240;`;

const escapeOverpassRegex = (raw: string) => raw.replace(/[.*+?^${}()|[\]\\"]/g, '\\$&').slice(0, 80);

const NAME_QUERY = (where: string, name: string) => {
  const esc = escapeOverpassRegex(name);
  return `[out:json][timeout:25];(
  nwr["tourism"]["name"~"${esc}",i]${where};
  nwr["historic"]["name"~"${esc}",i]${where};
  nwr["natural"]["name"~"${esc}",i]${where};
  nwr["leisure"]["name"~"${esc}",i]${where};
  nwr["landuse"="conservation"]["name"~"${esc}",i]${where};
);out center 60;`;
}

async function overpassFallback(where: string) {
  return runOverpass(SWEEP_QUERY(where));
}

/** Optional bbox=s,w,n,e — sweep the feature's actual footprint (states, parks, regions). */
function parseBBox(url: URL): BBox | null {
  const parts = (url.searchParams.get('bbox') ?? '').split(',').map(Number);
  if (parts.length !== 4 || !parts.every(Number.isFinite)) return null;
  const [s, w, n, e] = parts;
  if (!(s < n && w < e)) return null;
  // Cap the footprint: beyond ~5° in either span the query gets heavy and the
  // anchor centroid is a more honest sweep anyway.
  if (n - s > 5 || e - w > 5) return null;
  return [s, w, n, e];
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get('lat')), lng = Number(url.searchParams.get('lng'));
  const radiusKm = Math.min(Math.max(Number(url.searchParams.get('radius') ?? '90'), 1), 120);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json({ error: 'lat & lng are required' }, { status: 400 });
  }
  const radiusM = Math.round(radiusKm * 1000);
  const bbox = parseBBox(url);
  const where = around(radiusM, lat, lng, bbox);

  // Name search — live answer for "can I actually find X?". Never served from
  // cache; straight to Overpass, deduped, notable-first, capped at 30.
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q.length >= 2) {
    const hits = (await runOverpass(NAME_QUERY(where, q)))
      .map((s: any) => ({ ...s, km: haversine(lat, lng, s.lat, s.lng) }))
      .sort((a: any, b: any) => Number(b.notable) - Number(a.notable) || a.km - b.km)
      .slice(0, 30);
    return Response.json(
      { source: 'search', attribution: '© OpenStreetMap contributors (ODbL)', spots: hits },
      { headers: { 'cache-control': 'public, max-age=60', 'access-control-allow-origin': '*' } },
    );
  }

  const dLat = radiusKm / 111, dLng = radiusKm / (111 * Math.max(Math.cos((lat * Math.PI) / 180), 0.01));

  // 1) cache lookup (bbox)
  const { data: cached, error } = await admin.from('world_poi')
    .select('id,name,kind,lat,lng,notable,wikipedia')
    .gte('lat', lat - dLat).lte('lat', lat + dLat)
    .gte('lng', lng - dLng).lte('lng', lng + dLng)
    .limit(400);
  if (error) console.error('cache read failed', error);

  let rows = diversify(
    (cached ?? [])
      .map((r: any) => ({ ...r, km: haversine(lat, lng, r.lat, r.lng) }))
      .filter((r: any) => r.km <= radiusKm),
    40,
  );

  let source = 'cache';
  if (rows.length === 0) {
    // 2) live fallback — server egress, then persist for next time
    source = 'overpass';
    const fresh = (await overpassFallback(where))
      .map((s: any) => ({ ...s, km: haversine(lat, lng, s.lat, s.lng) }));
    rows = diversify(fresh, 40);
    if (fresh.length) {
      const { error: upErr } = await admin.from('world_poi').upsert(
        fresh.map(({ km, ...s }: any) => ({ ...s, updated_at: new Date().toISOString() })),
        { onConflict: 'id' },
      );
      if (upErr) console.error('upsert failed', upErr);
    }
  }
  return Response.json(
    { source, attribution: '© OpenStreetMap contributors (ODbL)', spots: rows },
    { headers: { 'cache-control': 'public, max-age=300', 'access-control-allow-origin': '*' } },
  );
});
