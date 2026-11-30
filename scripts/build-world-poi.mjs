#!/usr/bin/env node
/**
 * Build Lexo's static "world_poi" pack (or seed Supabase) from OpenStreetMap.
 *
 * Run on a machine/CI with OPEN internet (this sandbox cannot reach Overpass):
 *   node scripts/build-world-poi.mjs                  # write public/data/world-poi.json
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... \
 *     node scripts/build-world-poi.mjs --supabase     # upsert into world_poi table
 *
 * Data: © OpenStreetMap contributors, ODbL. We keep names/coords/tags only —
 * never a full OSM mirror (ODbL share-alike applies to redistribution of the
 * database). Attribution is mandatory: already in the app footer + CREDITS.md.
 *
 * "Interesting" = named + notable-ish: tourism/historic/natural/leisure
 * features tagged name, boosting those with wikipedia/wikidata. Roughly the
 * most-photographed places on Earth — the same notability model as the app's
 * live radar, just baked once.
 */
import { writeFileSync, mkdirSync } from 'node:fs';

const HUBS = [ // [name, lat, lng] — radar sweep points, one Overpass query each
  // Europe
  ['London', 51.5074, -0.1278], ['Paris', 48.8566, 2.3522], ['Rome', 41.9028, 12.4964], ['Barcelona', 41.3874, 2.1686],
  ['Madrid', 40.4168, -3.7038], ['Lisbon', 38.7223, -9.1393], ['Athens', 37.9838, 23.7275], ['Istanbul', 41.0082, 28.9784],
  ['Vienna', 48.2082, 16.3738], ['Amsterdam', 52.3676, 4.9041], ['Prague', 50.0755, 14.4378], ['Berlin', 52.52, 13.405],
  ['Budapest', 47.4979, 19.0402], ['Dublin', 53.3498, -6.2603], ['Reykjavik', 64.1466, -21.9426], ['Edinburgh', 55.9533, -3.1883],
  ['Venice', 45.4408, 12.3155], ['Florence', 43.7696, 11.2558], ['Dubrovnik', 42.6507, 18.0944], ['Santorini', 36.3932, 25.4615],
  ['Bruges', 51.2093, 3.2247], ['Salzburg', 47.8095, 13.055], ['Copenhagen', 55.6761, 12.5683], ['Stockholm', 59.3293, 18.0686],
  ['Oslo', 59.9139, 10.7522], ['Helsinki', 60.1699, 24.9384], ['Krakow', 50.0647, 19.945], ['Malta', 35.9375, 14.3754],
  // North America
  ['New York', 40.7128, -74.006], ['Los Angeles', 34.0522, -118.2437], ['San Francisco', 37.7749, -122.4194], ['Chicago', 41.8781, -87.6298],
  ['Washington', 38.9072, -77.0369], ['Boston', 42.3601, -71.0589], ['Miami', 25.7617, -80.1918], ['Las Vegas', 36.1699, -115.1398],
  ['New Orleans', 29.9511, -90.0715], ['Seattle', 47.6062, -122.3321], ['Vancouver', 49.2827, -123.1207], ['Toronto', 43.6532, -79.3832],
  ['Montreal', 45.5017, -73.5673], ['Mexico City', 19.4326, -99.1332], ['Cancun', 21.1619, -86.8515], ['Havana', 23.1136, -82.3666],
  ['Cusco', -13.5319, -71.9675], ['Lima', -12.0464, -77.0428], ['Galapagos', -0.9538, -90.9656], ['Quito', -0.1807, -78.4678],
  ['Rio de Janeiro', -22.9068, -43.1729], ['Sao Paulo', -23.5505, -46.6333], ['Machu Picchu', -13.1631, -72.545],
  // Africa & Middle East
  ['Lagos', 6.5244, 3.3792], ['Abuja', 9.0765, 7.3986], ['Port Harcourt', 4.8156, 7.0498], ['Kano', 12.0022, 8.5920],
  ['Cairo', 30.0444, 31.2357], ['Giza', 29.9773, 31.1325], ['Luxor', 25.6872, 32.6396], ['Marrakech', 31.6295, -7.9811],
  ['Fez', 34.0181, -5.0078], ['Cape Town', -33.9249, 18.4241], ['Victoria Falls', -17.9243, 25.8572], ['Nairobi', -1.2921, 36.8219],
  ['Zanzibar', -6.1659, 39.2026], ['Petra', 30.3285, 35.4444], ['Dubai', 25.2048, 55.2708], ['Jerusalem', 31.7683, 35.2137],
  ['Amman', 31.9454, 35.9284], ['Doha', 25.2854, 51.531], ['Abu Dhabi', 24.4539, 54.3773],
  // Asia & Oceania
  ['Tokyo', 35.6762, 139.6503], ['Kyoto', 35.0116, 135.7681], ['Osaka', 34.6937, 135.5023], ['Bangkok', 13.7563, 100.5018],
  ['Phuket', 7.8804, 98.3923], ['Singapore', 1.3521, 103.8198], ['Bali', -8.4095, 115.1889], ['Jakarta', -6.2088, 106.8456],
  ['Hong Kong', 22.3193, 114.1694], ['Beijing', 39.9042, 116.4074], ['Shanghai', 31.2304, 121.4737], ['Seoul', 37.5665, 126.978],
  ['Agra', 27.1767, 78.0081], ['Delhi', 28.7041, 77.1025], ['Jaipur', 26.9124, 75.7873], ['Kathmandu', 27.7172, 85.324],
  ['Siem Reap', 13.3633, 103.8564], ['Hanoi', 21.0285, 105.8542], ['Sydney', -33.8688, 151.2093], ['Melbourne', -37.8136, 144.9631],
  ['Auckland', -36.8485, 174.7633], ['Queenstown', -45.0312, 168.6626], ['Petra Wadi Rum', 29.5321, 35.4136], ['Pamukkale', 37.9139, 29.1187],
];

const OVERPASS = process.env.OVERPASS_URL ?? 'https://overpass-api.de/api/interpreter';
const PER_HUB = 60;         // keep the best 60 finds per hub
const PAYLOAD_CAP = 4000;   // hard cap on total rows
const RADIUS_M = 40_000;    // per-hub sweep radius

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const score = (tags) => (tags.wikipedia ? 3 : 0) + (tags.wikidata ? 2 : 0) + (tags.tourism === 'attraction' ? 1 : 0);
const kindOf = (tags) =>
  tags.tourism === 'museum' ? 'museum'
  : tags.tourism === 'viewpoint' || tags.tourism === 'peak' ? 'viewpoint'
  : tags.historic ? 'historic'
  : tags.natural ? 'natural'
  : tags.leisure === 'park' || tags.leisure === 'nature_reserve' ? 'park'
  : tags.artwork || tags.tourism === 'artwork' ? 'artwork'
  : 'attraction';

async function sweep(hub, attempt = 1) {
  const q = `[out:json][timeout:25];(
    nwr["tourism"~"^(attraction|museum|viewpoint|artwork|gallery|zoo)$"]["name"](around:${RADIUS_M},${hub.lat},${hub.lng});
    nwr["historic"]["name"](around:${RADIUS_M},${hub.lat},${hub.lng});
    nwr["natural"~"^(peak|waterfall|volcano|cave_entrance|beach|reef)$"]["name"](around:${RADIUS_M},${hub.lat},${hub.lng});
    nwr["leisure"~"^(park|nature_reserve|garden)$"]["name"](around:${RADIUS_M},${hub.lat},${hub.lng});
    nwr["landuse"="conservation"]["name"](around:${RADIUS_M},${hub.lat},${hub.lng});
  );out center 500;`;
  const res = await fetch(OVERPASS, { method: 'POST', body: q, headers: { 'content-type': 'text/plain' } });
  if (!res.ok) throw new Error(`${hub.name}: HTTP ${res.status} (attempt ${attempt})`);
  const json = await res.json();
  return (json.elements ?? [])
    .filter((el) => el.tags?.name)
    .map((el) => ({
      id: `osm/${el.type}/${el.id}`,
      name: el.tags.name,
      kind: kindOf(el.tags),
      lat: el.lat ?? el.center?.lat,
      lng: el.lon ?? el.center?.lon,
      notable: Boolean(el.tags.wikipedia || el.tags.wikidata),
      wikipedia: el.tags.wikipedia?.replace(/^en:/, ''),
      wikidata: el.tags.wikidata,
      _score: score(el.tags),
    }))
    .filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng))
    .sort((a, b) => b._score - a._score)
    .slice(0, PER_HUB);
}

const seen = new Map();
for (const [name, lat, lng] of HUBS) {
  try {
    const found = await sweep({ name, lat, lng });
    for (const spot of found) {
      const key = `${spot.name.toLowerCase()}@${spot.lat.toFixed(3)},${spot.lng.toFixed(3)}`;
      const prev = seen.get(key);
      if (!prev || spot._score > prev._score) seen.set(key, spot);
    }
    console.log(`${name.padEnd(18)} +${found.length} (kept ${seen.size})`);
  } catch (err) {
    console.error(`SKIP ${name}: ${err.message ?? err}`);
  }
  await sleep(1500); // be polite to overpass-api.de
}

const spots = [...seen.values()]
  .sort((a, b) => b._score - a._score)
  .slice(0, PAYLOAD_CAP)
  .map(({ _score, ...spot }) => spot);

if (process.argv.includes('--supabase')) {
  const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) { console.error('--supabase needs SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY env vars'); process.exit(1); }
  for (let i = 0; i < spots.length; i += 250) {
    const chunk = spots.slice(i, i + 250);
    const res = await fetch(`${url}/rest/v1/world_poi?on_conflict=id`, {
      method: 'POST',
      headers: { apikey: key, authorization: `Bearer ${key}`, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates' },
      body: JSON.stringify(chunk),
    });
    if (!res.ok) { console.error(`upsert chunk ${i} failed:`, res.status, await res.text()); process.exit(1); }
    console.log(`upserted ${Math.min(i + 250, spots.length)}/${spots.length}`);
  }
} else {
  mkdirSync('public/data', { recursive: true });
  writeFileSync('public/data/world-poi.json', JSON.stringify({
    generated: new Date().toISOString().slice(0, 10),
    source: '© OpenStreetMap contributors (ODbL) — openstreetmap.org/copyright',
    spots,
  }));
  console.log(`wrote public/data/world-poi.json — ${spots.length} notable places`);
}
