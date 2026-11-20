import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../state/AppContext';
import { CATEGORY_META } from '../data/places';
import { rankPlaces } from '../lib/discovery';
import { haversineKm, formatDistance } from '../lib/geo';
import type { PlaceCategory } from '../types';

export default function MapScreen() {
  const app = useApp();
  const { profile, prefs, refPoint, refLabel, usingDeviceLocation, isSaved } = app;
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const markersLayer = useRef<L.LayerGroup | null>(null);
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [savedOnly, setSavedOnly] = useState(false);

  const ranked = useMemo(
    () => rankPlaces(profile, prefs, refPoint, { limit: 60 }),
    [profile, prefs, refPoint],
  );
  const visible = useMemo(
    () => ranked.filter((p) => (category === 'all' || p.categories.includes(category)) && (!savedOnly || isSaved(p.id))),
    [ranked, category, savedOnly, isSaved],
  );

  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return;
    const map = L.map(mapRef.current, { zoomControl: false, attributionControl: true }).setView([refPoint.lat, refPoint.lng], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors',
    }).addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    leafletMap.current = map;
    markersLayer.current = L.layerGroup().addTo(map);
    window.setTimeout(() => map.invalidateSize(), 120);

    // Reference-point marker (you)
    L.circleMarker([refPoint.lat, refPoint.lng], {
      radius: 9, color: '#FFFDF6', weight: 3, fillColor: '#2E4030', fillOpacity: 1,
    }).addTo(map).bindTooltip(usingDeviceLocation ? 'You are here' : `Near ${refLabel}`, { direction: 'top' });

    return () => {
      map.remove();
      leafletMap.current = null;
      markersLayer.current = null;
    };
    // map is created once per mount — refPoint changes are handled by the markers effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = leafletMap.current;
    const layer = markersLayer.current;
    if (!map || !layer) return;
    layer.clearLayers();
    visible.forEach((p) => {
      const saved = isSaved(p.id);
      const icon = L.divIcon({
        className: `lexo-marker ${saved ? 'lexo-marker-saved' : ''}`,
        html: `<div class="lexo-marker-pin"><span>${CATEGORY_META[p.categories[0]].icon}</span></div>`,
        iconSize: [38, 38],
        iconAnchor: [10, 34],
        popupAnchor: [6, -30],
      });
      const km = haversineKm(refPoint, p);
      L.marker([p.lat, p.lng], { icon, title: p.name })
        .addTo(layer)
        .bindPopup(
          `<div style="min-width:180px">
             <p style="font-weight:800;font-size:13px;margin:0">${p.name}</p>
             <p style="font-size:10px;opacity:.65;margin:2px 0 6px;text-transform:uppercase;letter-spacing:.12em;font-weight:700">${formatDistance(km)} away · ${p.area}</p>
             <button data-place="${p.id}" class="lexo-open-place" style="background:#2E4030;color:#FBF3E4;border:none;border-radius:10px;padding:6px 12px;font-weight:800;font-size:11px;cursor:pointer">OPEN →</button>
           </div>`,
          { className: 'lexo-popup' },
        );
    });
  }, [visible, refPoint, isSaved]);

  // Delegate clicks on popup "OPEN →" buttons
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const handler = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.lexo-open-place');
      if (btn?.dataset.place) app.openOverlay({ kind: 'place', id: btn.dataset.place });
    };
    el.addEventListener('click', handler);
    return () => el.removeEventListener('click', handler);
  }, [app]);

  useEffect(() => {
    leafletMap.current?.flyTo([refPoint.lat, refPoint.lng], leafletMap.current.getZoom(), { duration: 0.8 });
  }, [refPoint]);

  const cats: Array<PlaceCategory | 'all'> = ['all', 'nature', 'beaches', 'culture', 'history', 'scenic', 'recreation'];

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="shrink-0 px-5 pb-2 pt-5">
        <h1 className="font-display text-[28px] font-bold leading-none text-sage-900">The lay of the land</h1>
        <p className="mt-1 text-[11.5px] font-semibold text-ink-soft">Every pin is pinned for a reason. Tap one.</p>
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar">
          {cats.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={`tap shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[11px] font-bold ${
                category === c ? 'bg-sage-800 text-honey' : 'border border-ink/10 bg-cream text-sage-900'
              }`}
            >
              {c === 'all' ? 'All' : `${CATEGORY_META[c].icon} ${CATEGORY_META[c].label}`}
            </button>
          ))}
          <button
            onClick={() => setSavedOnly((v) => !v)}
            aria-pressed={savedOnly}
            className={`tap shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[11px] font-bold ${
              savedOnly ? 'bg-tangerine text-sage-950' : 'border border-ink/10 bg-cream text-sage-900'
            }`}
          >
            🔖 Saved only
          </button>
        </div>
      </header>
      <div className="relative min-h-0 flex-1">
        <div ref={mapRef} className="absolute inset-0 z-0" role="application" aria-label="Map of places Lexo recommends" />
        <div className="pointer-events-none absolute left-4 top-3 z-[500] rounded-2xl border border-white/50 bg-cream/90 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-sage-900 shadow backdrop-blur">
          {visible.length} pin{visible.length === 1 ? '' : 's'}
        </div>
      </div>
    </div>
  );
}
