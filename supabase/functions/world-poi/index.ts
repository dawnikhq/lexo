// Lexo — world-poi edge function (option 3: self-hosted POI service)
//
// GET /functions/v1/world-poi?lat=51.5&lng=-0.12&radius=90
//   → { source: "cache" | "overpass", spots: [...] }
// Sweeps the WHOLE anchored area (default 90 km, cap 120 km) — popular
// finds, quiet ones, unusual ones — round-robined across kinds so the mix
// is never 30 of the same kind.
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

async function overpassFallback(lat: number, lng: number, radiusM: number) {
  const q = `[out:json][timeout:20];(
    nwr["tourism"~"^(attraction|museum|viewpoint|artwork)$"]["name"](around:${radiusM},${lat},${lng});
    nwr["historic"]["name"](around:${radiusM},${lat},${lng});
    nwr["natural"~"^(peak|waterfall|volcano|cave_entrance|beach)$"]["name"](around:${radiusM},${lat},${lng});
  );out center 240;`;
  const res = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', body: q });
  if (!res.ok) return [];
  const json = await res.json();
  return (json.elements ?? []).filter((el: any) => el.tags?.name).map((el: any) => ({
    id: `osm/${el.type}/${el.id}`,
    name: el.tags.name,
    kind: el.tags.tourism === 'museum' ? 'museum' : el.tags.tourism === 'viewpoint' || el.tags.natural === 'peak' ? 'viewpoint'
      : el.tags.historic ? 'historic' : el.tags.natural ? 'natural'
      : el.tags.tourism === 'artwork' ? 'artwork' : 'attraction',
    lat: el.lat ?? el.center?.lat, lng: el.lon ?? el.center?.lon,
    notable: Boolean(el.tags.wikipedia || el.tags.wikidata),
    wikipedia: el.tags.wikipedia?.replace(/^en:/, ''), wikidata: el.tags.wikidata,
  })).filter((s: any) => Number.isFinite(s.lat));
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get('lat')), lng = Number(url.searchParams.get('lng'));
  const radiusKm = Math.min(Math.max(Number(url.searchParams.get('radius') ?? '90'), 1), 120);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return Response.json({ error: 'lat & lng are required' }, { status: 400 });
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
    const fresh = (await overpassFallback(lat, lng, radiusKm * 1000))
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
