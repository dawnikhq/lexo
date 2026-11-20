import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { getOsrmRoute, maneuverRotation, type NavRoute } from '../lib/route';
import { haversineKm, formatDistance, type LatLng } from '../lib/geo';
import { speak, stopSpeaking } from '../lib/voice';
import Mascot from './Mascot';

const bearingBetween = (a: LatLng, b: LatLng): number => {
  const φ1 = (a.lat * Math.PI) / 180;
  const φ2 = (b.lat * Math.PI) / 180;
  const Δλ = ((b.lng - a.lng) * Math.PI) / 180;
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
};

/**
 * Full-screen turn-by-turn — the in-app Google-Maps-style ride.
 * Blue route, moving puck, maneuver banner, ETA card, spoken directions,
 * co-pilot callouts popped onto the road itself.
 */
export default function NavMode() {
  const app = useApp();
  const { activeTrip, tripFix, endTrip, openCopilot, voiceOn, setVoiceOn, tripFeed, openOverlay, navOpen, closeNav } = app;
  const dest = activeTrip ? PLACE_MAP[activeTrip.destId] : null;

  const mapRef = useRef<HTMLDivElement>(null);
  const leafletMap = useRef<L.Map | null>(null);
  const routeLayer = useRef<L.LayerGroup | null>(null);
  const puckRef = useRef<L.Marker | null>(null);
  const destRef = useRef<L.Marker | null>(null);
  const popupsRef = useRef<Set<string>>(new Set());
  const prevFixRef = useRef<{ lat: number; lng: number } | null>(null);
  const stepIndexRef = useRef(0);
  const spokenFarRef = useRef<Set<number>>(new Set());
  const spokenNowRef = useRef<Set<number>>(new Set());

  const [route, setRoute] = useState<NavRoute | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const [maneuver, setManeuver] = useState<{ text: string; rotation: number | null; distanceM: number; roundabout: boolean } | null>(null);

  const start = activeTrip ? { lat: activeTrip.startLat, lng: activeTrip.startLng } : null;
  const pos = tripFix
    ? { lat: tripFix.lat, lng: tripFix.lng }
    : start;

  // ── Route fetch (OSRM; straight-line fallback inside getOsrmRoute) ──────
  useEffect(() => {
    if (!activeTrip || !dest) return;
    let cancelled = false;
    void getOsrmRoute({ lat: activeTrip.startLat, lng: activeTrip.startLng }, { lat: dest.lat, lng: dest.lng }, dest.name).then((r) => {
      if (!cancelled) setRoute(r);
    });
    return () => { cancelled = true; };
  }, [activeTrip, dest]);

  // ── Map bootstrap ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!navOpen || !mapRef.current || leafletMap.current || !pos) return;
    const map = L.map(mapRef.current, { zoomControl: false, attributionControl: true, fadeAnimation: true }).setView([pos.lat, pos.lng], 14);
    L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
      maxZoom: 20,
      subdomains: 'abcd',
      attribution: '© OpenStreetMap contributors © CARTO',
    }).addTo(map);
    leafletMap.current = map;
    routeLayer.current = L.layerGroup().addTo(map);
    map.on('dragstart', () => setFollow(false));
    window.setTimeout(() => map.invalidateSize(), 150);
    return () => {
      map.remove();
      leafletMap.current = null;
      routeLayer.current = null;
      puckRef.current = null;
      destRef.current = null;
      popupsRef.current = new Set();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navOpen]);

  // ── Route line + destination flag ───────────────────────────────────────
  useEffect(() => {
    const layer = routeLayer.current;
    const map = leafletMap.current;
    if (!layer || !map || !route) return;
    layer.clearLayers();
    const latlngs = route.geometry.map((p) => [p.lat, p.lng] as [number, number]);
    L.polyline(latlngs, { color: '#FFFDF6', weight: 13, opacity: 0.9, lineJoin: 'round', lineCap: 'round' }).addTo(layer);
    L.polyline(latlngs, { color: '#1A73E8', weight: 8, opacity: 1, lineJoin: 'round', lineCap: 'round' }).addTo(layer);
    if (dest) {
      const flag = L.divIcon({
        className: 'lexo-nav-dest',
        html: `<div class="lexo-nav-dest-pin"><svg width="26" height="26" viewBox="0 0 24 24" fill="#E2703A" stroke="#2E4030" stroke-width="1.4" stroke-linejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.6" fill="#FBF3E4"/></svg></div>`,
        iconSize: [30, 30], iconAnchor: [15, 28],
      });
      destRef.current = L.marker([dest.lat, dest.lng], { icon: flag, title: dest.name, interactive: false }).addTo(map);
      map.fitBounds(L.latLngBounds(latlngs).pad(0.18), { paddingTopLeft: [40, 90], paddingBottomRight: [40, 150] });
    }
  }, [route, dest]);

  // ── Puck (with heading cone) ────────────────────────────────────────────
  useEffect(() => {
    const map = leafletMap.current;
    if (!map || !pos) return;
    const icon = L.divIcon({
      className: 'lexo-puck-wrap',
      html: `<div class="lexo-puck">${heading != null ? `<div class="lexo-puck-cone" style="transform: rotate(${heading}deg)"></div>` : ''}<div class="lexo-puck-dot"></div></div>`,
      iconSize: [52, 52],
      iconAnchor: [26, 26],
    });
    if (!puckRef.current) {
      puckRef.current = L.marker([pos.lat, pos.lng], { icon, zIndexOffset: 1000, interactive: false, keyboard: false }).addTo(map);
    } else {
      puckRef.current.setLatLng([pos.lat, pos.lng]);
      puckRef.current.setIcon(icon);
    }
    if (follow) map.panTo([pos.lat, pos.lng], { animate: true, duration: 0.4 });
  }, [pos?.lat, pos?.lng, heading, follow]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Heading from successive fixes ───────────────────────────────────────
  useEffect(() => {
    if (!tripFix) return;
    const prev = prevFixRef.current;
    if (prev && haversineKm(prev, tripFix) > 0.015) {
      setHeading(bearingBetween(prev, tripFix));
    }
    prevFixRef.current = { lat: tripFix.lat, lng: tripFix.lng };
  }, [tripFix]);

  // ── Maneuver engine + spoken directions ─────────────────────────────────
  const stepLoc = (s: { lat: number; lng: number }) => ({ lat: s.lat, lng: s.lng });
  useEffect(() => {
    if (!route || !pos) return;
    const steps = route.steps;
    let idx = stepIndexRef.current;
    // Advance past maneuvers we've reached (< 25 m)
    while (idx < steps.length - 1 && haversineKm(pos, stepLoc(steps[idx])) < 0.025) idx += 1;
    stepIndexRef.current = idx;
    const upcoming = steps[idx];
    if (!upcoming) return;
    const distM = haversineKm(pos, stepLoc(upcoming)) * 1000;
    const rotation = maneuverRotation(upcoming.type, upcoming.modifier);
    setManeuver({ text: upcoming.instruction, rotation, distanceM: distM, roundabout: rotation === 360 });

    if (voiceOn && upcoming.type !== 'arrive') {
      if (distM < 450 && distM > 60 && !spokenFarRef.current.has(idx)) {
        spokenFarRef.current.add(idx);
        speak(`In ${distM >= 950 ? `${(distM / 1000).toFixed(1)} kilometres` : `${Math.round(distM / 50) * 50} metres`}, ${upcoming.instruction.charAt(0).toLowerCase()}${upcoming.instruction.slice(1)}`);
      } else if (distM <= 60 && !spokenNowRef.current.has(idx)) {
        spokenNowRef.current.add(idx);
        speak(`Now — ${upcoming.instruction}`);
      }
    }
    if (voiceOn && upcoming.type === 'arrive' && distM < 120 && !spokenNowRef.current.has(idx)) {
      spokenNowRef.current.add(idx);
      speak(`You have arrived at ${dest?.name ?? 'your destination'}.`);
    }
  }, [route, pos?.lat, pos?.lng, voiceOn, dest]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Passing-place popups land on the road itself ────────────────────────
  useEffect(() => {
    const map = leafletMap.current;
    if (!map) return;
    tripFeed.forEach((a) => {
      if (a.kind !== 'passing' || !a.placeId || popupsRef.current.has(a.id)) return;
      const place = PLACE_MAP[a.placeId];
      if (!place) return;
      popupsRef.current.add(a.id);
      const html = `
        <div style="min-width:190px;max-width:230px">
          <img src="${place.image}" alt="${place.imageAlt.replace(/"/g, '&quot;')}" loading="lazy" style="width:100%;height:84px;object-fit:cover;border-radius:10px" onerror="this.style.opacity='0'"/>
          <p style="font-weight:800;font-size:12.5px;margin:6px 0 0;line-height:1.25">${place.name}</p>
          <p style="font-size:9px;opacity:.65;margin:2px 0 8px;text-transform:uppercase;letter-spacing:.12em;font-weight:700">${place.area}</p>
          <button data-place="${place.id}" class="lexo-open-place" style="background:#2E4030;color:#FBF3E4;border:none;border-radius:9px;padding:6px 12px;font-weight:800;font-size:10.5px;cursor:pointer;letter-spacing:.06em">VIEW PLACE →</button>
        </div>`;
      L.popup({ className: 'lexo-popup lexo-nav-popup', closeButton: true, autoClose: true, maxWidth: 260, offset: [0, -6] })
        .setLatLng([place.lat, place.lng])
        .setContent(html)
        .openOn(map);
    });
  }, [tripFeed]);

  // Delegate VIEW PLACE clicks from Leaflet popup HTML
  useEffect(() => {
    const el = mapRef.current;
    if (!el) return;
    const handler = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.lexo-open-place');
      if (btn?.dataset.place) openOverlay({ kind: 'place', id: btn.dataset.place });
    };
    el.addEventListener('click', handler);
    return () => el.removeEventListener('click', handler);
  }, [openOverlay]);

  // ── Cleanup voice when leaving nav ──────────────────────────────────────
  useEffect(() => () => stopSpeaking(), []);

  // ── Remaining stats ─────────────────────────────────────────────────────
  const stats = useMemo(() => {
    if (!route || !dest || !pos) return null;
    const straight = haversineKm({ lat: activeTrip!.startLat, lng: activeTrip!.startLng }, dest);
    const detour = Math.min(1.8, Math.max(1, straight > 0.2 ? route.distanceKm / straight : 1));
    const remainingKm = Math.max(0, Math.min(route.distanceKm, haversineKm(pos, dest) * detour));
    const frac = route.distanceKm > 0 ? remainingKm / route.distanceKm : 0;
    const remainingMin = Math.max(1, Math.round(route.durationMin * frac));
    const arrival = new Date(Date.now() + remainingMin * 60_000);
    const progress = route.distanceKm > 0 ? 1 - frac : 0;
    return { remainingKm, remainingMin, arrival, progress };
  }, [route, dest, pos?.lat, pos?.lng, activeTrip]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!navOpen || !activeTrip || !dest) return null;

  return (
    <div className="absolute inset-0 z-[45] flex flex-col overflow-hidden bg-sage-950" role="navigation" aria-label="Lexo navigation">
      <div ref={mapRef} className="absolute inset-0 h-full w-full" />

      {/* ── Maneuver banner ── */}
      <div className="pointer-events-none absolute inset-x-0 top-0 z-10 p-3">
        <div className="anim-slide-up mx-auto flex max-w-2xl items-center gap-3 rounded-2xl bg-sage-900/95 px-3 py-2.5 text-honey shadow-2xl backdrop-blur">
          <div className="grid h-14 w-14 shrink-0 place-items-center rounded-xl bg-sage-800">
            {maneuver?.roundabout ? (
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="12" cy="12" r="4.6" /><path d="M12 1.8v5.4M12 1.8l-2.6 2.4M12 1.8l2.6 2.4" /></svg>
            ) : (
              <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" style={{ transform: `rotate(${maneuver?.rotation ?? 0}deg)` }}>
                <path d="M12 20V6M6.5 11.5 12 5l5.5 6.5" />
              </svg>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="font-display text-[17px] font-bold leading-tight text-honey">{maneuver?.text ?? `Heading to ${dest.name}`}</p>
            <p className="mt-0.5 text-[11px] font-extrabold uppercase tracking-[0.18em] text-apricot-soft">{maneuver ? formatDistance(maneuver.distanceM / 1000) : '…'}</p>
          </div>
        </div>
        {!tripFix && (
          <p className="mx-auto mt-2 w-fit rounded-full bg-sage-950/80 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-honey/80 backdrop-blur">Waiting for GPS… route shown from trip start</p>
        )}
      </div>

      {/* ── Floating right-rail controls ── */}
      <div className="absolute right-3 top-24 z-10 flex flex-col gap-2.5">
        <button onClick={closeNav} aria-label="Minimise map" title="Back to app" className="tap grid h-12 w-12 place-items-center rounded-full bg-cream/95 text-sage-900 shadow-lg backdrop-blur">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
        </button>
        <button onClick={() => setVoiceOn(!voiceOn)} aria-pressed={voiceOn} aria-label={voiceOn ? 'Mute Lexo' : 'Unmute Lexo'} className={`tap grid h-12 w-12 place-items-center rounded-full shadow-lg backdrop-blur ${voiceOn ? 'bg-tangerine text-sage-950' : 'bg-cream/95 text-sage-900'}`}>
          {voiceOn
            ? <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
            : <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="m22 9-6 6M16 9l6 6" /></svg>}
        </button>
        {!follow && (
          <button onClick={() => setFollow(true)} aria-label="Re-centre on you" className="tap grid h-12 w-12 place-items-center rounded-full bg-cream/95 text-sage-900 shadow-lg backdrop-blur">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="6.5" /><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" /><circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" /></svg>
          </button>
        )}
      </div>

      {/* ── Speed chip ── */}
      {tripFix && (
        <div className="absolute left-3 top-24 z-10 rounded-2xl bg-sage-950/80 px-3 py-1.5 text-center backdrop-blur">
          <p className="font-display text-[20px] font-bold leading-none text-honey">{Math.round(tripFix.speedKmh)}</p>
          <p className="text-[8px] font-extrabold uppercase tracking-[0.2em] text-honey/60">km/h</p>
        </div>
      )}

      {/* ── Co-pilot FAB ── */}
      <button onClick={openCopilot} aria-label="Open Lexo co-pilot" className="tap absolute bottom-[132px] right-3 z-10 grid h-14 w-14 place-items-center rounded-full bg-sage-800 text-apricot-soft shadow-2xl ring-2 ring-apricot-soft/40 md:bottom-[124px]">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2.5 14.6 9l6.9.1-5.5 4.3 2 6.7-6-4-6 4 2-6.7-5.5-4.3 6.9-.1z" /></svg>
      </button>

      {/* ── ETA card (bottom sheet) ── */}
      <div className="absolute inset-x-0 bottom-0 z-10 mx-auto w-full max-w-3xl px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="rounded-3xl border border-ink/10 bg-cream/97 px-4 pb-3.5 pt-2 shadow-2xl backdrop-blur">
          <div className="mx-auto h-1 w-10 rounded-full bg-ink/15" />
          <div className="mt-2 flex items-end justify-between gap-3">
            <div>
              <p className="font-display text-[30px] font-bold leading-none text-sage-900">{stats ? stats.arrival.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' }) : '--:--'}</p>
              <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Arrival · est.</p>
            </div>
            <div className="text-center">
              <p className="font-display text-[22px] font-bold leading-none text-tangerine-deep">{stats ? `${stats.remainingMin}` : '–'}<span className="text-[12px]"> min</span></p>
              <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Left</p>
            </div>
            <div className="text-right">
              <p className="font-display text-[22px] font-bold leading-none text-sage-900">{stats ? (stats.remainingKm < 10 ? stats.remainingKm.toFixed(1) : Math.round(stats.remainingKm)) : '–'}<span className="text-[12px]"> km</span></p>
              <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">To go</p>
            </div>
          </div>
          <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-tangerine transition-[width] duration-500" style={{ width: `${Math.round((stats?.progress ?? 0) * 100)}%` }} />
          </div>
          <button onClick={endTrip} className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-tangerine py-3.5 font-display text-[15px] font-bold text-sage-950">
            <Mascot mood="happy" size={20} /> End trip
          </button>
        </div>
      </div>
    </div>
  );
}
