import { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { getOsrmRoute } from '../lib/route';
import type { LatLng } from '../lib/geo';

/** Small live route preview shown on the Journey screen — same road line the trip uses. */
export default function MiniRouteMap({ from, to, destName, stopIds }: { from: LatLng; to: LatLng; destName: string; stopIds: LatLng[] }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    let cancelled = false;
    const map = L.map(containerRef.current, {
      zoomControl: false, attributionControl: false, dragging: false,
      scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false,
    }).setView([to.lat, to.lng], 12);
    const voyager = L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}.png', {
      maxZoom: 20, subdomains: 'abcd',
    });
    let tileErrors = 0;
    voyager.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors === 3) voyager.setUrl('https://tile.openstreetmap.org/{z}/{x}/{y}.png');
    });
    voyager.addTo(map);
    mapRef.current = map;

    const hereIcon = L.divIcon({ className: 'lexo-marker', html: '<div class="lexo-mini-here"></div>', iconSize: [16, 16], iconAnchor: [8, 8] });
    const destIcon = L.divIcon({ className: 'lexo-marker', html: '<div class="lexo-mini-dest">◉</div>', iconSize: [22, 22], iconAnchor: [11, 11] });
    L.marker([from.lat, from.lng], { icon: hereIcon, interactive: false }).addTo(map);
    L.marker([to.lat, to.lng], { icon: destIcon, interactive: false }).addTo(map);
    stopIds.forEach((s) => L.circleMarker([s.lat, s.lng], { radius: 6, color: '#E2703A', weight: 2.5, fillColor: '#FBF3E4', fillOpacity: 1 }).addTo(map));

    void getOsrmRoute(from, to, destName).then((route) => {
      if (cancelled || !mapRef.current) return;
      const latlngs = route.geometry.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(latlngs, { color: '#FFFDF6', weight: 9, opacity: 0.95 }).addTo(mapRef.current);
      L.polyline(latlngs, { color: '#1A73E8', weight: 6 }).addTo(mapRef.current);
      mapRef.current.fitBounds(L.latLngBounds(latlngs).pad(0.16), { animate: false });
      mapRef.current.invalidateSize();
    }).catch(() => setFailed(true));

    window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      cancelled = true;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [from.lat, from.lng, to.lat, to.lng]);

  return (
    <div className="relative mt-3 overflow-hidden rounded-2xl border border-ink/12 card-shadow">
      <div ref={containerRef} className="h-[150px] w-full bg-[#E8EDDF]" aria-label={`Route preview to ${destName}`} role="img" />
      <div className="pointer-events-none absolute bottom-1.5 left-2 rounded-full bg-sage-950/70 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.18em] text-honey/90 backdrop-blur">Route preview · © OpenStreetMap · CARTO</div>
      {failed && <div className="pointer-events-none absolute bottom-1.5 right-2 rounded-full bg-tangerine px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.18em] text-sage-950">Offline route</div>}
    </div>
  );
}
