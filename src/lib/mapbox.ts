// Mapbox — premium raster tiles, geocoding and directions for Lexo.
//
// The embedded token is a PUBLIC (pk) Mapbox token: pk tokens are designed
// to live inside client apps — this exact string ships in the JS bundle of
// every deployment. Keep it safe by URL-restricting it in the Mapbox
// dashboard (Project → Tokens → URL restrictions) to lexo-dawnik.vercel.app,
// lexo-five.vercel.app, the lexo-git-* preview domains and localhost.
// Rotate by setting VITE_MAPBOX_TOKEN — it takes precedence over the default.
//
// Everything here degrades gracefully: tiles fall back to OSM then Esri;
// geocoding falls back to Nominatim; directions fall back to OSRM then a
// straight line. Mapbox being unreachable never breaks the app.

export const MAPBOX_TOKEN = ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_MAPBOX_TOKEN ?? '').trim()
  || 'pk.eyJ1IjoiZGF3bmlraHEiLCJhIjoiY213ejE5aDdiMDJxejMwc2NwNzhpc3czeiJ9.4QY2FejldM1QyFWhCRHduA';

export const mapboxConfigured = Boolean(MAPBOX_TOKEN);

/** Outdoors — terrain, trails and parks. Used for the raster tile endpoints (WebGL Standard imports cannot be rasterized). */
export const MAPBOX_STYLE = 'outdoors-v12';

/** The dawnikhq Studio style — the Standard basemap Lexo ships everywhere it can render WebGL. */
export const LEXO_MAP_STYLE = 'mapbox://dawnikhq/cmwz1on8l010u01qt3rc80lfr';

export const MAPBOX_ATTRIBUTION = '© Mapbox · © OpenStreetMap contributors';

/** Style-raster tiles. Default endpoint serves 512px tiles (Leaflet recipe: tileSize 512 + zoomOffset −1). */
export const mapboxTileUrl = `https://api.mapbox.com/styles/v1/mapbox/${MAPBOX_STYLE}/tiles/{z}/{x}/{y}?access_token=${MAPBOX_TOKEN}`;

/** Geocoding v5 — POI-grade search, CORS-open. */
export function mapboxGeocodeUrl(query: string, limit = 6): string {
  const q = encodeURIComponent(query.trim());
  const url = new URL(`https://api.mapbox.com/geocoding/v5/mapbox.places/${q}.json`);
  url.searchParams.set('autocomplete', 'true');
  url.searchParams.set('limit', String(limit));
  url.searchParams.set('language', 'en');
  url.searchParams.set('types', 'place,locality,neighborhood,address,poi');
  url.searchParams.set('access_token', MAPBOX_TOKEN);
  return url.toString();
}

/** Directions v5 — API-compatible with the OSRM response shape Lexo already parses. */
export function mapboxDirectionsUrl(coords: string): string {
  const url = new URL(`https://api.mapbox.com/directions/v5/mapbox/driving/${coords}`);
  url.searchParams.set('geometries', 'geojson');
  url.searchParams.set('overview', 'full');
  url.searchParams.set('steps', 'true');
  url.searchParams.set('access_token', MAPBOX_TOKEN);
  return url.toString();
}

/** Key-less OSM raster — the honest degradation when the Studio token/style is refused for this origin. */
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
