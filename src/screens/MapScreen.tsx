import { useEffect, useMemo, useRef, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useApp } from '../state/AppContext';
import { CATEGORY_META, PLACE_MAP } from '../data/places';
import { nearestCuratedPlace } from '../lib/globalLocation';
import { getOsrmRoute } from '../lib/routing';
import { rankPlaces } from '../lib/discovery';
import { haversineKm, formatDistance, estimateDrive } from '../lib/geo';
import { EXPERIENCE_META } from '../data/places';
import WalkCompanion from '../components/WalkCompanion';
import { fetchLiveSpots, liveKindIcon, liveKindLabel, type LiveSpot } from '../lib/live';
import type { PlaceCategory } from '../types';
import { LEXO_MAP_STYLE, MAPBOX_TOKEN } from '../lib/mapbox';

mapboxgl.accessToken = MAPBOX_TOKEN;

const el = (className: string, html = ''): HTMLDivElement => {
  const d = document.createElement('div');
  d.className = className;
  d.innerHTML = html;
  return d;
};

export default function MapScreen() {
  const app = useApp();
  const { profile, prefs, refPoint, refLabel, usingDeviceLocation, isSaved, isLaunchCity } = app;
  const mapDivRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const rankMarkers = useRef<mapboxgl.Marker[]>([]);
  const liveMarkers = useRef<mapboxgl.Marker[]>([]);
  const tripMarkers = useRef<mapboxgl.Marker[]>([]);
  const youRef = useRef<mapboxgl.Marker | null>(null);
  const [showLive, setShowLive] = useState(false);
  const [liveSpots, setLiveSpots] = useState<LiveSpot[]>([]);
  const [liveState, setLiveState] = useState<'idle' | 'loading' | 'ready' | 'empty' | 'error'>('idle');
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [savedOnly, setSavedOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showMoreCats, setShowMoreCats] = useState(false);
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
    if (!mapDivRef.current || mapRef.current) return;
    // The dawnikhq Studio Standard style — needs WebGL (mapbox-gl); pitch lets the fog and 3D read.
    const map = new mapboxgl.Map({
      container: mapDivRef.current,
      style: LEXO_MAP_STYLE,
      center: [refPoint.lng, refPoint.lat],
      zoom: 11.5,
      pitch: 30,
      attributionControl: true,
    });
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), 'bottom-right');
    mapRef.current = map;
    map.once('load', () => map.resize());
    const resizeTimer = window.setTimeout(() => map.resize(), 120);
    // Keep the canvas honest across breakpoint changes (mobile ⇄ desktop panes)
    const onResize = () => map.resize();
    window.addEventListener('resize', onResize);

    // Reference-point marker (you)
    const youEl = el('lexo-you-dot');
    youEl.setAttribute('role', 'img');
    youEl.setAttribute('aria-label', usingDeviceLocation ? 'You are here' : `Near ${refLabel}`);
    youEl.title = usingDeviceLocation ? 'You are here' : `Near ${refLabel}`;
    youRef.current = new mapboxgl.Marker({ element: youEl }).setLngLat([refPoint.lng, refPoint.lat]).addTo(map);

    return () => {
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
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
    if (!map) return;
    map.flyTo({ center: [refPoint.lng, refPoint.lat], zoom: map.getZoom(), duration: 800 });
  }, [refPoint]);

  useEffect(() => {
    if (!walkFix || !youRef.current) return;
    youRef.current.setLngLat([walkFix.lng, walkFix.lat]);
  }, [walkFix]);

  // Sync: if a trip is active, the map shows the road you're on
  const tripDest = activeTrip ? PLACE_MAP[activeTrip.destId] : null;
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    // Clear previous trip rendering
    if (map.getLayer('trip-casing')) map.removeLayer('trip-casing');
    if (map.getLayer('trip-line')) map.removeLayer('trip-line');
    if (map.getSource('trip-route')) map.removeSource('trip-route');
    tripMarkers.current.forEach((m) => m.remove());
    tripMarkers.current = [];
    if (!activeTrip || !tripDest) return;
    let cancelled = false;
    const paint = (coords: [number, number][], dashed: boolean) => {
      if (cancelled || mapRef.current !== map) return;
      const geojson = { type: 'Feature' as const, geometry: { type: 'LineString' as const, coordinates: coords }, properties: {} };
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
    };
    const addRoute = () => {
      void getOsrmRoute({ lat: activeTrip.startLat, lng: activeTrip.startLng }, { lat: tripDest.lat, lng: tripDest.lng }, tripDest.name)
        .then((route) => paint(route.geometry.map((p) => [p.lng, p.lat] as [number, number]), false))
        .catch(() => paint([[activeTrip.startLng, activeTrip.startLat], [tripDest.lng, tripDest.lat]], true));
    };
    if (map.isStyleLoaded()) addRoute(); else map.once('load', addRoute);
    const destEl = el('lexo-mini-dest', '◉');
    destEl.style.fontSize = '26px';
    tripMarkers.current.push(new mapboxgl.Marker({ element: destEl }).setLngLat([tripDest.lng, tripDest.lat]).addTo(map));
    return () => { cancelled = true; };
  }, [activeTrip?.destId]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Live radar layer: real OSM picks near the anchor, always optional ── */
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    liveMarkers.current.forEach((m) => m.remove());
    liveMarkers.current = [];
    if (!showLive) { setLiveState(liveSpots.length ? 'ready' : 'idle'); return; }
    const ctl = new AbortController();
    setLiveState('loading');
    fetchLiveSpots(refPoint, { radiusKm: 25, signal: ctl.signal })
      .then((spots) => {
        setLiveSpots(spots);
        setLiveState(spots.length ? 'ready' : 'empty');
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
      .catch(() => setLiveState('error'));
    return () => ctl.abort();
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
      <div ref={mapDivRef} className="absolute inset-0 z-0" role="application" aria-label="Map of places Lexo recommends" />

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
          <p className="mx-auto mt-1.5 w-fit rounded-xl border border-azure/25 bg-white/90 px-2.5 py-1 text-[7.5px] font-extrabold uppercase tracking-[0.14em] text-azure shadow">Live · OpenStreetMap · not hand-checked{liveState === 'empty' ? ' · none tagged nearby' : ''}{liveState === 'error' ? ' · unreachable' : ''}</p>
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