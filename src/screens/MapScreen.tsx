import { useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useApp } from '../state/AppContext';
import { CATEGORY_META, PLACE_MAP } from '../data/places';
import { nearestCuratedPlace } from '../lib/globalLocation';
import { getOsrmRoute } from '../lib/routing';
import { rankPlaces } from '../lib/discovery';
import { haversineKm, formatDistance, estimateDrive, destinationPoint, bearingBetween, type LatLng } from '../lib/geo';
import { EXPERIENCE_META } from '../data/places';
import WalkCompanion from '../components/WalkCompanion';
import { fetchLiveSpots, liveKindIcon, liveKindLabel, type LiveSpot } from '../lib/live';
import type { PlaceCategory } from '../types';
import { LEXO_MAP_STYLE, MAPBOX_TOKEN, OSM_FALLBACK_STYLE, ESRI_FALLBACK_STYLE } from '../lib/mapbox';

mapboxgl.accessToken = MAPBOX_TOKEN;

const el = (className: string, html = ''): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = className;
  d.innerHTML = html;
  return d;
};

export default function MapScreen() {
  const app = useApp();
  const { profile, prefs, refPoint, refLabel, usingDeviceLocation, isSaved, isLaunchCity, tripFix } = app;
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const rankMarkers = useRef<mapboxgl.Marker[]>([]);
  const liveMarkers = useRef<mapboxgl.Marker[]>([]);
  const tripMarkers = useRef<mapboxgl.Marker[]>([]);
  const youRef = useRef<mapboxgl.Marker | null>(null);
  const tileErrorRef = useRef(0);
  const esriRef = useRef(false);
  const prevFixRef = useRef<LatLng | null>(null);
  const directionalRef = useRef(false);
  const [showLive, setShowLive] = useState(false);
  const [liveSpots, setLiveSpots] = useState<LiveSpot[]>([]);
  const [liveState, setLiveState] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showMoreCats, setShowMoreCats] = useState(false);
  const [showGuide, setShowGuide] = useState(false);
  const [mapReady, setMapReady] = useState(false);
  const [mapFatal, setMapFatal] = useState(false);
  const [mapDegraded, setMapDegraded] = useState<'osm' | 'esri' | null>(null);
  const [styleGen, setStyleGen] = useState(0);
  const [follow, setFollow] = useState(true);
  const [heading, setHeading] = useState<number | null>(null);
  const [liveUpdatedAt, setLiveUpdatedAt] = useState<number | null>(null);
  const [hudTick, setHudTick] = useState(0);
  const retryStandardStyle = () => {
    const map = mapRef.current;
    if (!map) { window.location.reload(); return; }
    tileErrorRef.current = 0;
    esriRef.current = false;
    setMapDegraded(null);
    setMapReady(false);
    try { map.setStyle(LEXO_MAP_STYLE); } catch { window.location.reload(); }
  };

  const launchRef = useMemo(() => { const n = nearestCuratedPlace(refPoint); return { lat: n.place.lat, lng: n.place.lng }; }, [refPoint]);
  const guideRef = isLaunchCity || showGuide ? (isLaunchCity ? refPoint : launchRef) : refPoint;
  const showPins = isLaunchCity || showGuide;

  const { activeTrip, openNav, walkMode, walkFix, startWalk, endWalk } = app;
  const liveFix = walkFix ?? tripFix;
  const directional = Boolean(activeTrip || walkMode);
  const tripDest = activeTrip ? PLACE_MAP[activeTrip.destId] : null;

  const ranked = useMemo(
    () => rankPlaces(profile, prefs, guideRef, { limit: 60 }),
    [profile, prefs, guideRef],
  );
  const visible = useMemo(
    () => (showPins ? ranked.filter((p) => (category === 'all' || p.categories.includes(category)) && (!savedOnly || isSaved(p.id))) : []),
    [ranked, category, savedOnly, isSaved, showPins],
  );

  useEffect(() => {
    if (!mapDivRef.current || mapRef.current) return;
    // The dawnikhq Studio Standard style — needs WebGL (mapbox-gl); pitch lets the fog and 3D read.
    // If Mapbox refuses the style or its tiles for this origin (e.g. token URL restrictions),
    // degrade honestly: key-less OSM raster, then Esri — the map never silently stays blank.
    let map: mapboxgl.Map;
    try {
      map = new mapboxgl.Map({
        container: mapDivRef.current,
        style: LEXO_MAP_STYLE,
        center: [refPoint.lng, refPoint.lat],
        zoom: 11.5,
        pitch: 30,
        attributionControl: true,
      });
    } catch {
      // WebGL missing/disabled — the fatal card is shown instead of a void.
      setMapFatal(true);
      return () => { /* nothing to clean up */ };
    }
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');
    mapRef.current = map;
    map.on('load', () => { setMapReady(true); map.resize(); });
    map.on('dragstart', () => setFollow(false));
    map.on('style.load', () => { setStyleGen((g) => g + 1); setMapReady(true); });
    map.on('error', () => {
      // Never hang on a loader; escalate the fallback chain after repeated failures.
      setMapReady(true);
      tileErrorRef.current += 1;
      const t = tileErrorRef.current;
      if (t === 3) {
        try { map.setStyle(OSM_FALLBACK_STYLE); setMapDegraded('osm'); return; } catch { /* fall through */ }
      }
      if (t >= 6 && !esriRef.current) {
        esriRef.current = true;
        try { map.setStyle(ESRI_FALLBACK_STYLE); setMapDegraded('esri'); } catch { /* map stays limited but the app works */ }
      }
    });
    const resizeTimer = window.setTimeout(() => map.resize(), 120);
    // Safety net — nothing in this effect should be able to strand the loading veil
    const veilTimer = window.setTimeout(() => setMapReady(true), 9000);
    // Keep the canvas honest across breakpoint changes (mobile ⇄ desktop panes)
    const onResize = () => map.resize();
    window.addEventListener('resize', onResize);

    // "You" anchor — inner puck/dot is swapped by the directional-mode effect
    const youEl = el('lexo-you-anchor', '<div class="lexo-you-dot"></div>');
    youEl.setAttribute('role', 'img');
    youEl.setAttribute('aria-label', usingDeviceLocation ? 'You are here' : `Near ${refLabel}`);
    youEl.title = usingDeviceLocation ? 'You are here' : `Near ${refLabel}`;
    youRef.current = new mapboxgl.Marker({ element: youEl }).setLngLat([refPoint.lng, refPoint.lat]).addTo(map);

    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
      window.clearTimeout(veilTimer);
      rankMarkers.current.forEach((m) => m.remove());
      liveMarkers.current.forEach((m) => m.remove());
      tripMarkers.current.forEach((m) => m.remove());
      rankMarkers.current = [];
      liveMarkers.current = [];
      tripMarkers.current = [];
      youRef.current?.remove();
      map.remove();
      mapRef.current = null;
      youRef.current = null;
      tileErrorRef.current = 0;
      esriRef.current = false;
      prevFixRef.current = null;
      directionalRef.current = false;
      setMapReady(false);
      setMapFatal(false);
      setMapDegraded(null);
      setFollow(true);
      setHeading(null);
    };
    // map is created once per mount — refPoint changes are handled by the markers effect below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    rankMarkers.current.forEach((m) => m.remove());
    rankMarkers.current = [];
    visible.forEach((p, i) => {
      const rank = i + 1;
      const pin = el(`lexo-rank-pin${rank === 1 ? ' lexo-rank-pin-first' : ''}`, String(rank));
      pin.setAttribute('role', 'button');
      pin.setAttribute('aria-label', `${rank}. ${p.name}`);
      pin.title = p.name;
      pin.style.cursor = 'pointer';
      pin.addEventListener('click', () => setSelectedId(p.id));
      rankMarkers.current.push(new mapboxgl.Marker({ element: pin }).setLngLat([p.lng, p.lat]).addTo(map));
    });
  }, [visible, guideRef, isSaved]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || directional) return;
    map.flyTo({ center: [refPoint.lng, refPoint.lat], zoom: map.getZoom(), duration: 800 });
  }, [refPoint, directional]);

  // Live GPS fix → marker position + heading (bearings need real movement)
  useEffect(() => {
    if (!liveFix) return;
    const prev = prevFixRef.current;
    if (prev && haversineKm(prev, liveFix) > 0.015) setHeading(bearingBetween(prev, liveFix));
    prevFixRef.current = { lat: liveFix.lat, lng: liveFix.lng };
    youRef.current?.setLngLat([liveFix.lng, liveFix.lat]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveFix?.lat, liveFix?.lng]);

  // Trip without movement yet → aim the puck down the road, like turn-by-turn
  useEffect(() => {
    if (activeTrip && heading == null && tripDest) {
      setHeading(bearingBetween({ lat: activeTrip.startLat, lng: activeTrip.startLng }, tripDest));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrip?.destId]);

  // Entering/leaving directional mode flips the camera and the follow state
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (directional && !directionalRef.current) {
      directionalRef.current = true;
      setFollow(true);
    } else if (!directional && directionalRef.current) {
      directionalRef.current = false;
      setFollow(true);
      prevFixRef.current = null;
      setHeading(null);
      map.easeTo({ pitch: 30, bearing: 0, zoom: 11.5, duration: 700 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directional]);

  // Directional camera: tilt, zoom, rotate to the road — always the same Standard canvas
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!directional || !liveFix || !follow) return;
    const lead = heading != null ? destinationPoint(liveFix, heading, 90) : liveFix;
    map.easeTo({
      center: [lead.lng, lead.lat],
      zoom: walkMode ? 16.6 : 16,
      pitch: walkMode ? 52 : 58,
      bearing: heading ?? map.getBearing(),
      padding: { top: 0, bottom: 130, left: 0, right: 0 },
      duration: 600,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveFix?.lat, liveFix?.lng, heading, follow, directional]);

  // Swap the marker face: live puck (walk/trip) ⇄ quiet reference dot
  useEffect(() => {
    const marker = youRef.current;
    if (!marker) return;
    const node = marker.getElement();
    if (directional) {
      node.innerHTML = `<div class="lexo-puck">${heading != null ? `<div class="lexo-puck-cone" style="transform: rotate(${heading}deg)"></div>` : ''}<div class="lexo-puck-dot"></div></div>`;
      node.setAttribute('aria-label', 'Live position — heading of travel');
    } else {
      node.innerHTML = '<div class="lexo-you-dot"></div>';
      node.setAttribute('aria-label', usingDeviceLocation ? 'You are here' : `Near ${refLabel}`);
    }
  }, [directional, heading, usingDeviceLocation, refLabel]);

  // One-second HUD tick while directional mode is on (fix age, accuracy, speed)
  const fixAgeSec = (liveFix ? Math.max(0, Math.round((Date.now() - liveFix.ts) / 1000)) : null) ?? 0;
  void hudTick; // re-render driver only
  const liveAccuracyM = liveFix?.accuracyM != null ? Math.max(1, Math.round(liveFix.accuracyM)) : null;
  useEffect(() => {
    if (!directional) return;
    const t = window.setInterval(() => setHudTick((v) => v + 1), 1000);
    return () => window.clearInterval(t);
  }, [directional]);

  // Sync: if a trip is active, the map shows the road you're on
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // Clear previous trip rendering — getLayer/getSource throw before style.load,
    // so guard everything; after a style swap there is nothing to clear anyway.
    const clearTrip = () => {
      try {
        if (map.getLayer('trip-casing')) map.removeLayer('trip-casing');
        if (map.getLayer('trip-line')) map.removeLayer('trip-line');
        if (map.getSource('trip-route')) map.removeSource('trip-route');
      } catch { /* style not ready — nothing to clear */ }
    };
    clearTrip();
    tripMarkers.current.forEach((m) => m.remove());
    tripMarkers.current = [];
    if (!activeTrip || !tripDest) return;
    let cancelled = false;
    const paint = (coords: [number, number][], dashed: boolean) => {
      if (cancelled || mapRef.current !== map) return;
      const geojson = { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: coords }, properties: {} };
      try {
        if (map.getSource('trip-route')) {
          (map.getSource('trip-route') as mapboxgl.GeoJSONSource).setData(geojson as never);
          if (map.getLayer('trip-line')) map.setPaintProperty('trip-line', 'line-dasharray', dashed ? [0.2, 1.6] : [1, 0]);
          return;
        }
        map.addSource('trip-route', { type: 'geojson', data: geojson as never });
      map.addLayer({ id: 'trip-casing', type: 'line', source: 'trip-route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFDF6', 'line-width': 9, 'line-opacity': 0.9 } });
      map.addLayer({
        id: 'trip-line', type: 'line', source: 'trip-route',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
          paint: { 'line-color': '#1A73E8', 'line-width': 6, 'line-dasharray': dashed ? [0.2, 1.6] : [1, 0] },
        });
      } catch {
        // style mid-swap — retry once the new style lands
        map.once('style.load', () => paint(coords, dashed));
      }
    };
    const addRoute = () => {
      void getOsrmRoute({ lat: activeTrip.startLat, lng: activeTrip.startLng }, { lat: tripDest.lat, lng: tripDest.lng }, tripDest.name)
        .then((route) => paint(route.geometry.map((p) => [p.lng, p.lat] as [number, number]), false))
        .catch(() => paint([[activeTrip.startLng, activeTrip.startLat], [tripDest.lng, tripDest.lat]], true));
    };
    if (map.isStyleLoaded()) addRoute(); else map.once('style.load', addRoute);
    const destEl = el('lexo-mini-dest', '◉');
    destEl.style.fontSize = '26px';
    tripMarkers.current.push(new mapboxgl.Marker({ element: destEl }).setLngLat([tripDest.lng, tripDest.lat]).addTo(map));
    return () => { cancelled = true; };
  }, [activeTrip?.destId, styleGen]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Live radar layer: real OSM picks near the anchor, always optional ── */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    liveMarkers.current.forEach((m) => m.remove());
    liveMarkers.current = [];
    if (!showLive) { setLiveState(liveSpots.length ? 'ready' : 'idle'); return; }
    const ctl = new AbortController();
    setLiveState((st) => (st === 'ready' ? st : 'loading'));
    const load = () => {
      fetchLiveSpots(refPoint, { radiusKm: 25, signal: ctl.signal })
      .then((spots) => {
        setLiveSpots(spots);
        setLiveUpdatedAt(Date.now());
        setLiveState(spots.length ? 'ready' : 'empty');
        liveMarkers.current.forEach((m) => m.remove());
        liveMarkers.current = [];
        for (const spot of spots.slice(0, 30)) {
          const pin = el('lexo-live-pin', liveKindIcon(spot.kind));
          pin.setAttribute('aria-hidden', 'true');
          const popup = new mapboxgl.Popup({ offset: 16, maxWidth: '240px', className: 'lexo-popup' }).setHTML(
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
          const marker = new mapboxgl.Marker({ element: pin }).setLngLat([spot.lng, spot.lat]).setPopup(popup).addTo(map);
          marker.getElement().title = `${spot.name} (live · unverified)`;
          liveMarkers.current.push(marker);
        }
      })
      .catch(() => { if (!ctl.signal.aborted) setLiveState((st) => (st === 'ready' ? st : 'error')); });
    };
    load();
    // Real time means refreshing, not a one-shot snapshot — re-query OSM every 90 s while the radar is on
    const refresh = window.setInterval(load, 90_000);
    return () => { ctl.abort(); window.clearInterval(refresh); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showLive, refPoint.lat, refPoint.lng]);

  const MORE_CATS: PlaceCategory[] = ['beaches', 'culture', 'history', 'scenic', 'recreation'];
  const selected = (selectedId && PLACE_MAP[selectedId] && visible.some((p) => p.id === selectedId) ? PLACE_MAP[selectedId] : visible[0]) ?? null;
  const selectedKm = selected ? haversineKm(guideRef, selected) : 0;
  const cityShort = refLabel.split(',')[0];

  return (
    <div className="flex h-full w-full flex-col bg-paper lg:flex-row">
      {/* ── Desktop list pane — “Nearby discoveries” (Aspen desktop map frame) ── */}
      <aside className="hidden w-[400px] shrink-0 flex-col overflow-y-auto no-scrollbar border-r border-ink/8 bg-paper px-7 py-6 lg:flex xl:w-[440px]">
        <h1 className="font-display text-[40px] font-bold leading-[1.02] tracking-[-0.03em] text-ink">A world worth<br />noticing.</h1>
        <p className="mt-2 text-[12.5px] font-medium text-ink-soft">A geographical view of your next little discovery.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <button onClick={() => { setCategory('all'); setSavedOnly(false); }} className={`tap rounded-full px-4 py-2 text-[11.5px] font-semibold ${category === 'all' && !savedOnly ? 'bg-ink text-paper' : 'bg-figma-sage text-ink'}`}>For you</button>
          <button onClick={() => setCategory(category === 'nature' ? 'all' : 'nature')} className={`tap rounded-full px-4 py-2 text-[11.5px] font-semibold ${category === 'nature' ? 'bg-ink text-paper' : 'bg-figma-sage text-ink'}`}>Nature</button>
          <button onClick={() => setSavedOnly((v) => !v)} aria-pressed={savedOnly} className={`tap rounded-full px-4 py-2 text-[11.5px] font-semibold ${savedOnly ? 'bg-ink text-paper' : 'bg-figma-sage text-ink'}`}>Saved</button>
        </div>
        <h2 className="mt-6 font-display text-[20px] font-bold tracking-[-0.01em] text-ink">Nearby discoveries</h2>
        <p className="mt-0.5 text-[11px] font-medium text-ink-soft">Thoughtfully picked, not just the closest.</p>
        <ul className="mt-3 space-y-3 pb-6">
          {visible.slice(0, 6).map((p) => {
            const km = haversineKm(guideRef, p);
            const isSel = selected?.id === p.id;
            return (
              <li key={p.id}>
                <button onClick={() => setSelectedId(p.id)} aria-pressed={isSel} className={`tap block w-full rounded-3xl bg-figma-sage/70 p-3 text-left transition-all ${isSel ? 'ring-2 ring-ink' : 'hover:bg-figma-sage'}`}>
                  <span className="flex items-center gap-3">
                    <img src={p.image} alt={p.imageAlt} loading="lazy" className="h-20 w-20 shrink-0 rounded-2xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                    <span className="min-w-0">
                      <span className="block font-display text-[16px] font-bold leading-snug text-ink">{p.name}</span>
                      <span className="mt-0.5 block text-[10.5px] font-medium text-ink-soft">{formatDistance(km)} · {estimateDrive(km)} drive</span>
                    </span>
                  </span>
                  <span className="mt-2 block text-[11px] font-medium leading-snug text-ink-soft line-clamp-2">{p.shortIntro}</span>
                  <span className="mt-1.5 flex items-center justify-between text-[11px] font-bold text-ink">
                    Explore place
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
                  </span>
                </button>
              </li>
            );
          })}
          {visible.length === 0 && <li className="rounded-3xl border border-dashed border-ink/15 p-5 text-center text-[11.5px] font-semibold text-ink-soft">No pins for that filter yet.</li>}
        </ul>
        <p className="mt-auto flex items-start gap-2 border-t border-ink/8 pt-4 text-[9.5px] font-medium leading-snug text-ink-soft/80">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden className="mt-0.5 shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
          The best discovery is the one that feels right for you. Travel times are estimates.
        </p>
      </aside>

      <div className="relative min-h-0 flex-1 overflow-hidden bg-parchment">
      <div ref={mapDivRef} className="absolute inset-0 z-0 lexo-mapbox" role="application" aria-label="Map of places Lexo recommends" />

      {/* Loading veil — removed once the basemap paints (or fails forward) */}
      {!mapReady && !mapFatal && (
        <div className="pointer-events-none absolute inset-0 z-[490] grid place-items-center bg-parchment">
          <div className="flex flex-col items-center gap-2.5">
            <span className="h-8 w-8 animate-spin rounded-full border-[3px] border-ink/15 border-t-ink" aria-hidden />
            <p className="text-[9px] font-extrabold uppercase tracking-[0.26em] text-ink-soft">Setting the scene…</p>
          </div>
        </div>
      )}

      {/* WebGL fatally unavailable — honest card, everything else still works */}
      {mapFatal && (
        <div className="absolute inset-0 z-[495] grid place-items-center bg-parchment p-6">
          <div className="max-w-sm rounded-3xl border border-ink/12 bg-paper p-6 text-center shadow-xl">
            <p className="font-display text-[17px] font-bold text-ink">The map needs WebGL</p>
            <p className="mt-1.5 text-[12px] font-medium leading-snug text-ink-soft">This browser can&apos;t draw the Lexo basemap. The places list, Explore and journeys all still work.</p>
            <button onClick={() => window.location.reload()} className="tap mt-3 rounded-2xl bg-ink px-5 py-3 text-[11px] font-extrabold uppercase tracking-[0.18em] text-paper">Reload map</button>
          </div>
        </div>
      )}

      {/* Status stack — degraded style notice and the live directional HUD */}
      {(mapDegraded || directional) && (
        <div className="pointer-events-none absolute left-1/2 top-[112px] z-[515] flex w-full max-w-lg -translate-x-1/2 flex-col items-center gap-1.5 px-4 lg:top-3">
          {mapDegraded && (
            <div className="pointer-events-auto flex w-full items-center gap-2 rounded-2xl border border-amber-400/70 bg-amber-100/95 px-3 py-2 shadow-lg backdrop-blur">
              <span aria-hidden className="text-[13px]">⚠️</span>
              <span className="min-w-0 flex-1 text-[10px] font-semibold leading-snug text-amber-950">Studio style was refused for this browser — showing {mapDegraded === 'esri' ? 'Esri' : 'OpenStreetMap'} tiles. Add this site&apos;s domain to the Mapbox token URL allowlist to fix it.</span>
              <button onClick={retryStandardStyle} className="tap shrink-0 rounded-xl bg-amber-950 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.14em] text-amber-50">Retry</button>
            </div>
          )}
          {directional && (
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/10 bg-sage-950/90 px-3 py-1.5 text-honey shadow-lg backdrop-blur">
              <span className="relative grid h-2.5 w-2.5 place-items-center" aria-hidden>
                <span className="ping-ring absolute inline-flex h-full w-full rounded-full bg-azure" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-azure" />
              </span>
              {liveFix ? (
                <span className="text-[9px] font-extrabold uppercase tracking-[0.16em]">{walkMode ? 'Walking' : 'Navigating'} · Live GPS{liveAccuracyM != null ? ` ±${liveAccuracyM} m` : ''}{liveFix.speedKmh >= 6 ? ` · ${Math.round(liveFix.speedKmh)} km/h` : ''} · {fixAgeSec}s ago</span>
              ) : (
                <span className="text-[9px] font-extrabold uppercase tracking-[0.16em]">{walkMode ? 'Walking' : 'Navigating'} · waiting for GPS…</span>
              )}
            </div>
          )}
        </div>
      )}

      {/* Re-center FAB — appears only when you drag the directional map away */}
      {directional && !follow && (
        <button onClick={() => setFollow(true)} aria-label="Re-center on my position" className="tap absolute bottom-[23.5rem] right-3 z-[508] grid h-12 w-12 place-items-center rounded-2xl border border-ink/12 bg-cream/95 text-ink shadow-xl backdrop-blur lg:bottom-28 lg:right-5">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><circle cx="12" cy="12" r="3.4" /><path d="M12 2.5v4M12 17.5v4M2.5 12h4M17.5 12h4" /></svg>
        </button>
      )}

      {/* Floating search pill — mobile only (desktop has the list pane) */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] lg:hidden bg-gradient-to-b from-paper/95 via-paper/55 to-transparent px-4 pb-8 pt-4">
        <div className="mx-auto flex max-w-lg items-center gap-2.5 rounded-2xl border border-ink/8 bg-cream px-4 py-3.5 shadow-md pointer-events-auto">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="2" strokeLinecap="round" aria-hidden className="shrink-0"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
          <button onClick={() => app.goTab('explore')} className="min-w-0 flex-1 truncate text-left text-[14px] font-medium text-ink" aria-label="Search places — opens Explore">
            Around {cityShort}
          </button>
          <button onClick={() => setShowMoreCats((v) => !v)} aria-label="Filter pins" aria-expanded={showMoreCats} className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full text-ink">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 8h10M18 8h2M4 16h4M12 16h8" /><circle cx="16" cy="8" r="2" /><circle cx="10" cy="16" r="2" /></svg>
          </button>
        </div>
        {/* Filter chips — ink active, surface idle */}
        <div className="mx-auto mt-2 flex max-w-lg gap-2 overflow-x-auto no-scrollbar pointer-events-auto">
          <button onClick={() => { setCategory('all'); setSavedOnly(false); }} className={`tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11.5px] font-semibold shadow-sm ${category === 'all' && !savedOnly ? 'bg-ink text-paper' : 'bg-cream/95 text-ink'}`}>For you</button>
          <button onClick={() => setCategory(category === 'nature' ? 'all' : 'nature')} aria-pressed={category === 'nature'} className={`tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11.5px] font-semibold shadow-sm ${category === 'nature' ? 'bg-ink text-paper' : 'bg-cream/95 text-ink'}`}>Nature</button>
          <button onClick={() => setSavedOnly((v) => !v)} aria-pressed={savedOnly} className={`tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11.5px] font-semibold shadow-sm ${savedOnly ? 'bg-ink text-paper' : 'bg-cream/95 text-ink'}`}>Saved</button>
          <button onClick={() => setShowLive((v) => !v)} aria-pressed={showLive} className={`tap flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-2 text-[11.5px] font-semibold shadow-sm ${showLive ? 'bg-azure text-white' : 'bg-cream/95 text-azure'}`}>
            {liveState === 'loading' ? <span className="h-3 w-3 animate-spin rounded-full border border-current border-t-transparent" aria-hidden /> : <span aria-hidden>📡</span>}Live radar
          </button>
        </div>
        {showMoreCats && (
          <div className="mx-auto mt-1.5 flex max-w-lg gap-2 overflow-x-auto no-scrollbar pointer-events-auto">
            {MORE_CATS.map((c) => (
              <button key={c} onClick={() => setCategory(category === c ? 'all' : c)} aria-pressed={category === c} className={`tap shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[10.5px] font-semibold shadow-sm ${category === c ? 'bg-ink text-paper' : 'bg-cream/95 text-ink'}`}>{CATEGORY_META[c].label}</button>
            ))}
          </div>
        )}
        {showLive && liveState !== 'loading' && (
          <p className="mx-auto mt-1.5 w-fit rounded-xl border border-azure/25 bg-white/90 px-2.5 py-1 text-[7.5px] font-extrabold uppercase tracking-[0.14em] text-azure shadow">Live · OpenStreetMap · not hand-checked{liveState === 'empty' ? ' · none tagged nearby' : ''}{liveState === 'error' ? ' · unreachable' : ''}{liveUpdatedAt && liveState !== 'error' ? ` · updated ${new Date(liveUpdatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : ''}</p>
        )}
      </div>

      {!showPins && (
          <div className="absolute left-4 right-4 top-24 z-[520] rounded-3xl sm:right-auto sm:max-w-[320px] border border-apricot/50 bg-sage-950/95 p-4 text-honey shadow-xl backdrop-blur">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-apricot-soft">The world guide, one tap away</p>
            <p className="mt-1 text-[13px] font-extrabold leading-snug">The map still works around {refLabel}; the hand-checked pins are ten places on seven continents.</p>
            <button onClick={() => setShowGuide(true)} className="tap pointer-events-auto mt-2 rounded-xl bg-tangerine px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-honey">Show all hand-checked pins</button>
          </div>
        )}
        {activeTrip && tripDest && (
          <button onClick={openNav} className="tap absolute right-4 top-24 z-[500] flex items-center gap-2 rounded-2xl border border-blue-400/60 bg-azure px-3 py-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white shadow backdrop-blur">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" fill="currentColor" stroke="none" /></svg>
            Trip to {tripDest.name.split(' ')[0]} →
          </button>
        )}

        {/* Walking companion toggle — floats above the bottom sheet */}
        {!activeTrip && (
          <button
            onClick={walkMode ? endWalk : startWalk}
            aria-pressed={walkMode}
            aria-label={walkMode ? 'End walking mode' : 'Start walking mode'}
            className={`tap absolute bottom-[16rem] right-3 z-[505] flex flex-col items-center gap-1 rounded-2xl border px-3 py-2.5 shadow-xl backdrop-blur ${walkMode ? 'border-ink/20 bg-ink text-paper' : 'border-ink/12 bg-cream/95 text-ink'}`}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><circle cx="13" cy="4.5" r="1.5" fill="currentColor" stroke="none" /><path d="M13.5 8 10 20M10 11l-3 3M13.5 8l3 2.5 2.5.5M10 11l4.5-.5L17 14" /></svg>
            <span className="text-[8px] font-extrabold uppercase tracking-[0.18em]">{walkMode ? 'End walk' : 'Walk'}</span>
          </button>
        )}

        {/* Bottom sheet — picked place + handoff (mobile) */}
        {showPins && selected && (
          <div className="absolute inset-x-0 bottom-0 z-[502] lg:hidden rounded-t-[28px] bg-paper px-4 pb-4 pt-1.5 shadow-[0_-14px_44px_rgba(35,61,50,0.35)]">
            <div className="mx-auto mb-2.5 h-1.5 w-12 rounded-full bg-ink/15" />
            <div className="flex items-center gap-3">
              <img src={selected.image} alt={selected.imageAlt} onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} className="h-[74px] w-[74px] shrink-0 rounded-2xl object-cover" />
              <div className="min-w-0 flex-1">
                <button onClick={() => app.openOverlay({ kind: 'place', id: selected.id })} className="block text-left font-display text-[17px] font-bold leading-tight tracking-[-0.01em] text-ink">{selected.name}</button>
                <p className="mt-0.5 text-[12px] font-medium text-ink-soft">{EXPERIENCE_META[selected.experiences[0]].label}</p>
                <p className="text-[10.5px] font-medium text-ink-soft">{formatDistance(selectedKm)} · {estimateDrive(selectedKm)} drive</p>
              </div>
            </div>
            <div className="my-3 h-px bg-ink/10" />
            <h2 className="font-display text-[21px] font-bold leading-none tracking-[-0.01em] text-ink">Your journey, your way.</h2>
            <p className="mt-1 text-[12px] font-medium text-ink-soft">Open your preferred maps app for directions.</p>
            <button onClick={() => app.openOverlay({ kind: 'journey', destId: selected.id })} className="tap mt-2.5 flex h-14 w-full items-center justify-center gap-3 rounded-2xl bg-ink font-display text-[15.5px] font-bold text-paper">
              Open in Maps
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
            </button>
          </div>
        )}
        <WalkCompanion />
      </div>
    </div>
  );
}