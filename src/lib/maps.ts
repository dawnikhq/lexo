// Maps for Lexo — keyless by design. No billing, no tokens, no credit cards.
//
// Two renderers, one switch:
//   • Google — Google's own embedded map/directions (key-less "output=embed"
//     links). Real Google Maps, turn-by-turn included inside the iframe.
//     Google's UI does the rendering; we place the camera by coordinates.
//   • Lexo (MapLibre GL) — a key-less vector basemap (OpenFreeMap, OSM data,
//     Liberty style) with Lexo's own pins, route line, live GPS puck and
//     directional camera. OSM then Esri raster remain as automatic fallbacks.
//
// The provider is persisted (lexo.mapProvider) and can switch automatically:
// if Google is unreachable the app drops to the Lexo map, and vice versa.
// The Lexo (MapLibre GL) map is the default; Google stays available from the
// retractable map-tools button and via the VITE_GOOGLE_MAPS_KEY full path.
// Attribution is rendered by both engines (Google's chrome / maplibregl
// AttributionControl + style).

export const LEXO_BASE_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
export const LEXO_BASE_STYLE_ATTRIBUTION = '© OpenFreeMap · © OpenMapTiles · © OpenStreetMap';

/** Key-less OSM raster — first degradation tier when vector tiles fail. */
export const OSM_FALLBACK_STYLE = {
  version: 8 as const,
  sources: {
    osm: {
      type: 'raster' as const,
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '© OpenStreetMap contributors',
      maxzoom: 19,
    },
  },
  layers: [{ id: 'osm', type: 'raster' as const, source: 'osm' }],
};

/** Esri World Street Map — last-resort key-less fallback. */
export const ESRI_FALLBACK_STYLE = {
  version: 8 as const,
  sources: {
    esri: {
      type: 'raster' as const,
      tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'],
      tileSize: 256,
      attribution: 'Tiles © Esri, DeLorme, HERE — OSM contributors',
      maxzoom: 19,
    },
  },
  layers: [{ id: 'esri', type: 'raster' as const, source: 'esri' }],
};

/* ── Google Maps (key-less embed links) ─────────────────────────────── */

const embed = (params: Record<string, string>): string => {
  const url = new URL('https://www.google.com/maps');
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  url.searchParams.set('output', 'embed');
  return url.toString();
};

export type GoogleTravelMode = 'd' | 'w' | 'b' | 'r'; // drive, walk, bike, transit

/** Plain embedded browse map centred on a coordinate. */
export function googleEmbedSearchUrl(lat: number, lng: number, zoom = 13): string {
  return embed({ q: `${lat.toFixed(6)},${lng.toFixed(6)}`, z: String(zoom) });
}

/** Embedded directions — saddr → daddr, mode of travel and all. */
export function googleEmbedDirectionsUrl(from: { lat: number; lng: number }, to: { lat: number; lng: number }, mode: GoogleTravelMode = 'd'): string {
  return embed({ saddr: `${from.lat.toFixed(6)},${from.lng.toFixed(6)}`, daddr: `${to.lat.toFixed(6)},${to.lng.toFixed(6)}`, dirflg: mode });
}

/** Full-screen handoff to Google Maps (works everywhere, key-less). */
export function googleMapsUrl(lat: number, lng: number, zoom = 15): string {
  return `https://www.google.com/maps/@${lat.toFixed(6)},${lng.toFixed(6)},${zoom}z`;
}

export function googleDirectionsUrl(from: { lat: number; lng: number }, to: { lat: number; lng: number }, mode: GoogleTravelMode = 'd'): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${from.lat.toFixed(6)},${from.lng.toFixed(6)}&destination=${to.lat.toFixed(6)},${to.lng.toFixed(6)}&travelmode=${{ d: 'driving', w: 'walking', b: 'bicycling', r: 'transit' }[mode]}`;
}

/** Google Maps JavaScript API key (public client key — referrer-restricted in Google Cloud Console).
    Optional: with a key, the Lexo-ranked map renders on a full Google basemap; without it (or on any
    failure — bad key, billing off, quota, referrer mismatch), Google mode falls back to the unlimited
    free Embed API. Set VITE_GOOGLE_MAPS_KEY to enable the full-featured path. */
export const GOOGLE_MAPS_KEY = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_GOOGLE_MAPS_KEY ?? '').trim();
export const googleMapsJsConfigured = Boolean(GOOGLE_MAPS_KEY);

/* ── Provider persistence ───────────────────────────────────────────── */

export type MapProvider = 'google' | 'maplibre';
export const MAP_PROVIDER_KEY = 'lexo.mapProvider';
/** Written only by an explicit tap on the Google/Lexo toggle — never by the automatic fallbacks. */
export const MAP_PROVIDER_MANUAL_KEY = 'lexo.mapProvider.manual';

export function loadMapProvider(): MapProvider {
  try {
    const store = typeof localStorage !== 'undefined' ? localStorage : null;
    const v = store?.getItem(MAP_PROVIDER_KEY);
    if (v === 'maplibre') return 'maplibre';
    // A stored 'google' may be yesterday's default — keep it only if the person
    // actually chose Google themselves; everything else moves to the Lexo map.
    if (v === 'google' && store?.getItem(MAP_PROVIDER_MANUAL_KEY) === 'google') return 'google';
    return 'maplibre';
  } catch {
    return 'maplibre';
  }
}

export function persistMapProvider(p: MapProvider, opts?: { manual?: boolean }): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(MAP_PROVIDER_KEY, p);
    if (opts?.manual) localStorage.setItem(MAP_PROVIDER_MANUAL_KEY, p);
  } catch { /* private mode — provider just won't persist */ }
}
