import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../state/AppContext';
import { CATEGORY_META, PLACE_MAP } from '../data/places';
import { nearestCuratedPlace } from '../lib/globalLocation';
import { getOsrmRoute } from '../lib/route';
import { rankPlaces } from '../lib/discovery';
import { haversineKm, formatDistance } from '../lib/geo';
import WalkCompanion from '../components/WalkCompanion';
import { fetchLiveSpots, liveKindIcon, liveKindLabel, type LiveSpot } from '../lib/live';
import type { PlaceCategory } from '../types';

export default function MapScreen() {
  const app = useApp();
  const { profile, prefs, refPoint, refLabel, usingDeviceLocation, isSaved, isLaunchCity } = app;
  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const markersLayer = useRef<L.LayerGroup | null>(null);
  const liveLayer = useRef<L.LayerGroup | null>(null);
  const youRef = useRef<L.CircleMarker | null>(null);
  const [showLive, setShowLive] = useState(false);
  const [liveSpots, setLiveSpots] = useState<LiveSpot[]>([]);
  const [liveState, setLiveState] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const launchRef = useMemo(() => { const n = nearestCuratedPlace(refPoint); return { lat: n.place.lat, lng: n.place.lng }; }, [refPoint]);
  const guideRef = isLaunchCity || showGuide ? (isLaunchCity ? refPoint : launchRef) : refPoint;
  const showPins = isLaunchCity || showGuide;

  const { activeTrip, openNav, walkMode, walkFix, startWalk, endWalk } = app;
  const ranked = useMemo(
    () => rankPlaces(profile, prefs, guideRef, { limit: 60 }),
    [profile, prefs, guideRef],
  );
  const visible = useMemo(
    () => (showPins ? ranked.filter((p) => (category === 'all' || p.categories.includes(category)) && (!savedOnly || isSaved(p.id))) : []),
    [ranked, category, savedOnly, isSaved, showPins],
  );

  useEffect(() => {
    if (!mapRef.current || leafletMap.current) return;
    const map = L.map(mapRef.current, { zoomControl: false, attributionControl: true }).setView([refPoint.lat, refPoint.lng], 12);
    const osm = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© OpenStreetMap contributors',
    });
    let tileErrors = 0;
    osm.on('tileerror', () => {
      tileErrors += 1;
      if (tileErrors === 3) {
        osm.setUrl('https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}'); // Esri fallback — different host family
        osm.options.attribution = 'Tiles © Esri, DeLorme, HERE — OSM contributors';
      }
    });
    osm.addTo(map);
    L.control.zoom({ position: 'bottomright' }).addTo(map);
    leafletMap.current = map;
    markersLayer.current = L.layerGroup().addTo(map);
    liveLayer.current = L.layerGroup().addTo(map);
    window.setTimeout(() => map.invalidateSize(), 120);

    // Reference-point marker (you)
    youRef.current = L.circleMarker([refPoint.lat, refPoint.lng], {
      radius: 9, color: '#FFFDF6', weight: 3, fillColor: '#2E4030', fillOpacity: 1,
    }).addTo(map);
    youRef.current.bindTooltip(usingDeviceLocation ? 'You are here' : `Near ${refLabel}`, { direction: 'top' });

    return () => {
      map.remove();
      leafletMap.current = null;
      markersLayer.current = null;
      youRef.current = null;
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
      const km = haversineKm(guideRef, p);
      L.marker([p.lat, p.lng], { icon, title: p.name })
        .addTo(layer)
        .bindPopup(
          `<div style="min-width:180px">
             <p style="font-weight:800;font-size:13px;margin:0">${p.name}</p>
             <p style="font-size:10px;opacity:.65;margin:2px 0 6px;text-transform:uppercase;letter-spacing:.12em;font-weight:700">${formatDistance(km)} away · ${p.area}</p>
             <div style="display:flex;gap:6px">
               <button data-place="${p.id}" class="lexo-open-place" style="background:#2E4030;color:#FBF3E4;border:none;border-radius:10px;padding:6px 12px;font-weight:800;font-size:11px;cursor:pointer">OPEN →</button>
               <button data-place="${p.id}" class="lexo-open-route" style="background:#1A73E8;color:#FFFDF6;border:none;border-radius:10px;padding:6px 12px;font-weight:800;font-size:11px;cursor:pointer">ROUTE →</button>
             </div>
           </div>`,
          { className: 'lexo-popup' },
        );
    });
  }, [visible, guideRef, isSaved]);

  // Delegate clicks on popup "OPEN →" buttons
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const handler = (e: MouseEvent) => {
      const routeBtn = (e.target as HTMLElement).closest<HTMLElement>('.lexo-open-route');
      if (routeBtn?.dataset.place) app.openOverlay({ kind: 'journey', destId: routeBtn.dataset.place });
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.lexo-open-place');
      if (btn?.dataset.place) app.openOverlay({ kind: 'place', id: btn.dataset.place });
    };
    el.addEventListener('click', handler);
    return () => el.removeEventListener('click', handler);
  }, [app]);

  useEffect(() => {
    leafletMap.current?.flyTo([refPoint.lat, refPoint.lng], leafletMap.current.getZoom(), { duration: 0.8 });
  }, [refPoint]);

  useEffect(() => {
    if (!walkFix || !youRef.current) return;
    youRef.current.setLatLng([walkFix.lat, walkFix.lng]);
  }, [walkFix]);

  // Sync: if a trip is active, the map shows the road you're on
  const tripLayer = useRef<L.LayerGroup | null>(null);
  const tripDest = activeTrip ? PLACE_MAP[activeTrip.destId] : null;
  useEffect(() => {
    const map = leafletMap.current;
    if (!map) return;
    if (!tripLayer.current) tripLayer.current = L.layerGroup().addTo(map);
    const layer = tripLayer.current;
    layer.clearLayers();
    if (!activeTrip || !tripDest) return;
    let cancelled = false;
    void getOsrmRoute({ lat: activeTrip.startLat, lng: activeTrip.startLng }, { lat: tripDest.lat, lng: tripDest.lng }, tripDest.name).then((route) => {
      if (cancelled || !mapRef.current) return;
      const latlngs = route.geometry.map((p) => [p.lat, p.lng] as [number, number]);
      L.polyline(latlngs, { color: '#FFFDF6', weight: 9, opacity: 0.9 }).addTo(layer);
      L.polyline(latlngs, { color: '#1A73E8', weight: 6 }).addTo(layer);
    }).catch(() => {
      L.polyline([[activeTrip.startLat, activeTrip.startLng], [tripDest.lat, tripDest.lng]], { color: '#1A73E8', weight: 5, dashArray: '4 10' }).addTo(layer);
    });
    L.marker([tripDest.lat, tripDest.lng], {
      icon: L.divIcon({ className: 'lexo-marker', html: '<div class="lexo-mini-dest" style="font-size:26px">◉</div>', iconSize: [26, 26], iconAnchor: [13, 13] }),
      interactive: false,
    }).addTo(layer);
    return () => { cancelled = true; };
  }, [activeTrip?.destId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Live radar layer: real OSM picks near the anchor, always optional ── */
  useEffect(() => {
    const layer = liveLayer.current;
    if (!layer) return;
    layer.clearLayers();
    if (!showLive) { setLiveState(liveSpots.length ? 'ready' : 'idle'); return; }
    const ctl = new AbortController();
    setLiveState('loading');
    fetchLiveSpots(refPoint, { radiusKm: 25, signal: ctl.signal })
      .then((spots) => {
        setLiveSpots(spots);
        setLiveState(spots.length ? 'ready' : 'empty');
        for (const spot of spots.slice(0, 30)) {
          const icon = L.divIcon({
            className: 'lexo-live-marker',
            html: `<div class="lexo-live-pin" aria-hidden>${liveKindIcon(spot.kind)}</div>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          });
          L.marker([spot.lat, spot.lng], { icon, title: `${spot.name} (live · unverified)` })
            .addTo(layer)
            .bindPopup(
              `<div style="min-width:180px;max-width:240px">
                 <p style="font-weight:800;font-size:13px;margin:0">${spot.name}</p>
                 <p style="font-size:9px;margin:2px 0 2px;text-transform:uppercase;letter-spacing:.12em;font-weight:800;color:#1A73E8">Live · OSM · unverified · ${liveKindLabel(spot.kind)}</p>
                 <p style="font-size:10px;opacity:.75;margin:0 0 6px;font-weight:600">Not hand-checked — verify before you go.</p>
                 <div style="display:flex;gap:6px">
                   <a href="https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}" target="_blank" rel="noreferrer" style="font-size:10px;font-weight:800;text-decoration:none;color:#1A73E8">Google Maps ↗</a>
                   ${spot.wikipedia ? `<a href="https://en.wikipedia.org/wiki/${spot.wikipedia.trim().replace(/ /g, '_')}" target="_blank" rel="noreferrer" style="font-size:10px;font-weight:800;text-decoration:none;color:#1A73E8">Wikipedia ↗</a>` : ''}
                 </div>
               </div>`,
            );
        }
      })
      .catch(() => setLiveState('error'));
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLive, refPoint.lat, refPoint.lng]);

  const cats: Array<PlaceCategory | 'all'> = ['all', 'nature', 'beaches', 'culture', 'history', 'scenic', 'recreation'];

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="shrink-0 px-5 pb-2 pt-5">
        <h1 className="font-display text-[28px] font-bold leading-none text-sage-900">The lay of the land</h1>
        <p className="mt-1 text-[11.5px] font-semibold text-ink-soft">{isLaunchCity ? 'Every pin is pinned for a reason. Tap one.' : `Anchored around ${refLabel} — hand-checked pins, always real.`}</p>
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
        <div className="pointer-events-none absolute left-4 top-3 z-[500] flex flex-col items-start gap-2">
          <div className="rounded-2xl border border-white/50 bg-cream/90 px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-sage-900 shadow backdrop-blur">
            {showPins ? `${visible.length} pin${visible.length === 1 ? '' : 's'}` : 'Global map'}
          </div>
          <button
            onClick={() => setShowLive((v) => !v)}
            aria-pressed={showLive}
            className={`tap pointer-events-auto flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.16em] shadow backdrop-blur transition-colors ${showLive ? 'border-[#1A73E8]/50 bg-[#1A73E8] text-white' : 'border-white/50 bg-cream/90 text-[#1A73E8]'}`}
          >
            {liveState === 'loading' ? <span className="h-2.5 w-2.5 animate-spin rounded-full border border-current border-t-transparent" aria-hidden /> : <span aria-hidden>📡</span>}
            {showLive ? 'Live · on' : 'Live radar'}
          </button>
          {showLive && liveState !== 'loading' && (
            <p className="rounded-xl border border-[#1A73E8]/25 bg-white/90 px-2.5 py-1 text-[7.5px] font-extrabold uppercase tracking-[0.14em] text-[#1A73E8] shadow">Live · OpenStreetMap · not hand-checked{liveState === 'empty' ? ' · none tagged nearby' : ''}{liveState === 'error' ? ' · unreachable' : ''}</p>
          )}
        </div>
        {!showPins && (
          <div className="absolute left-4 top-14 z-[520] max-w-[320px] rounded-3xl border border-apricot/50 bg-sage-950/95 p-4 text-honey shadow-xl backdrop-blur">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-apricot-soft">The world guide, one tap away</p>
            <p className="mt-1 text-[13px] font-extrabold leading-snug">The map still works around {refLabel}; the hand-checked pins are ten places on seven continents.</p>
            <button onClick={() => setShowGuide(true)} className="tap pointer-events-auto mt-2 rounded-xl bg-tangerine px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-sage-950">Show all hand-checked pins</button>
          </div>
        )}
        {activeTrip && tripDest && (
          <button onClick={openNav} className="tap absolute right-4 top-3 z-[500] flex items-center gap-2 rounded-2xl border border-blue-400/60 bg-[#1A73E8] px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#FFFDF6] shadow backdrop-blur">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" fill="currentColor" stroke="none" /></svg>
            Trip to {tripDest.name.split(' ')[0]} →
          </button>
        )}

        {/* Walking companion toggle — foot travel, on the Map tab */}
        {!activeTrip && (
          <button
            onClick={walkMode ? endWalk : startWalk}
            aria-pressed={walkMode}
            aria-label={walkMode ? 'End walking mode' : 'Start walking mode'}
            className={`tap absolute bottom-24 right-3 z-[550] flex flex-col items-center gap-1 rounded-2xl border px-3 py-2.5 shadow-xl backdrop-blur ${walkMode ? 'border-tangerine/70 bg-tangerine text-sage-950' : 'border-ink/12 bg-cream/95 text-sage-900'}`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="13" cy="4.5" r="1.5" fill="currentColor" stroke="none" /><path d="M13.5 8 10 20M10 11l-3 3M13.5 8l3 2.5 2.5.5M10 11l4.5-.5L17 14" /></svg>
            <span className="text-[8px] font-extrabold uppercase tracking-[0.18em]">{walkMode ? 'End walk' : 'Walk'}</span>
          </button>
        )}
        <WalkCompanion />
      </div>
    </div>
  );
}
