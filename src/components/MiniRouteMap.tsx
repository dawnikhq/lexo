import { useEffect, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { getOsrmRoute } from '../lib/routing';
import type { LatLng } from '../lib/geo';
import { LEXO_MAP_STYLE, MAPBOX_TOKEN, OSM_FALLBACK_STYLE, ESRI_FALLBACK_STYLE } from '../lib/mapbox';

mapboxgl.accessToken = MAPBOX_TOKEN;

const makeEl = (className: string, html: string): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = className;
  d.innerHTML = html;
  return d;
};

/** Small live route preview shown on the Journey screen — same road line the trip uses. */
export default function MiniRouteMap({ from, to, destName, stopIds }: { from: LatLng; to: LatLng; destName: string; stopIds: LatLng[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const [failed, setFailed] = useState(false);
  const [basemap, setBasemap] = useState<'studio' | 'osm' | 'esri'>('studio');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;
    const tileErrors = { count: 0 };
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: containerRef.current,
        style: LEXO_MAP_STYLE,
        center: [to.lng, to.lat],
        zoom: 12,
        pitch: 0,
        interactive: false,
        attributionControl: false,
      });
    } catch {
      setFailed(true);
      return () => { /* nothing to clean up */ };
    }
    mapRef.current = map;
    // Same honest degradation chain as the main map: Studio → key-less OSM → Esri
    map.on('error', () => {
      tileErrors.count += 1;
      if (tileErrors.count === 3) { try { map.setStyle(OSM_FALLBACK_STYLE); setBasemap('osm'); } catch { /* stay */ } }
      else if (tileErrors.count >= 6) { try { map.setStyle(ESRI_FALLBACK_STYLE); setBasemap('esri'); } catch { /* stay */ } }
    });

    // Repaint helper that survives a mid-flight style swap
    let lastPaint: (() => void) | null = null;
    map.on('style.load', () => { lastPaint?.(); });

    new mapboxgl.Marker({ element: makeEl('lexo-mini-here', '') }).setLngLat([from.lng, from.lat]).addTo(map);
    new mapboxgl.Marker({ element: makeEl('lexo-mini-dest', '◉') }).setLngLat([to.lng, to.lat]).addTo(map);
    stopIds.forEach((s) => {
      new mapboxgl.Marker({ element: makeEl('lexo-stop-dot', '') }).setLngLat([s.lng, s.lat]).addTo(map);
    });

    void getOsrmRoute(from, to, destName)
      .then((route) => {
        if (cancelled || mapRef.current !== map || !route.geometry.length) { if (!route.geometry.length) setFailed(true); return; }
        const coords = route.geometry.map((p) => [p.lng, p.lat] as [number, number]);
        const geojson = { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: coords }, properties: {} };
        const paint = () => {
          if (cancelled || mapRef.current !== map) return;
          const bounds = coords.reduce((b, c) => b.extend(c), new mapboxgl.LngLatBounds(coords[0], coords[0]));
          try {
            if (map.getSource('route')) {
              (map.getSource('route') as mapboxgl.GeoJSONSource).setData(geojson as never);
            } else {
              map.addSource('route', { type: 'geojson', data: geojson as never });
              map.addLayer({ id: 'route-casing', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFDF6', 'line-width': 9, 'line-opacity': 0.95 } });
              map.addLayer({ id: 'route-core', type: 'line', source: 'route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1A73E8', 'line-width': 6 } });
            }
          } catch {
            map.once('style.load', paint);
            return;
          }
          map.fitBounds(bounds, { padding: { top: 24, bottom: 24, left: 24, right: 24 }, animate: false });
          map.resize();
        };
        lastPaint = paint;
        if (map.isStyleLoaded()) paint(); else map.once('style.load', paint);
      })
      .catch(() => setFailed(true));

    const timer = window.setTimeout(() => map.resize(), 150);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.lat, from.lng, to.lat, to.lng]);

  return (
    <div className="relative mt-3 overflow-hidden rounded-2xl border border-ink/12 card-shadow">
      <div ref={containerRef} className="h-[150px] w-full bg-[#E8EDDF]" aria-label={`Route preview to ${destName}`} role="img" />
      <div className="pointer-events-none absolute bottom-1.5 left-2 rounded-full bg-sage-950/70 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.18em] text-honey/90 backdrop-blur">Route preview · {basemap === 'studio' ? '© Mapbox · © OpenStreetMap' : basemap === 'osm' ? '© OpenStreetMap' : '© Esri · © OpenStreetMap'}</div>
      {failed && <div className="pointer-events-none absolute bottom-1.5 right-2 rounded-full bg-tangerine px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.18em] text-honey">Offline route</div>}
    </div>
  );
}
