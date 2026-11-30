import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { getOsrmRoute, straightRoute, maneuverRotation, type NavRoute } from '../lib/routing';
import { haversineKm, formatDistance, destinationPoint, type LatLng } from '../lib/geo';
import { routeProgress, smoothSpeed, effectiveSpeedKmh, OFF_ROUTE_M } from '../lib/liveNav';
import { fetchTrafficEstimate, trafficLevel, type TrafficEstimate } from '../lib/traffic';
import { speak, stopSpeaking } from '../lib/voice';
import { placeRating } from '../lib/storage';
import Mascot from './Mascot';

import { LEXO_BASE_STYLE, OSM_FALLBACK_STYLE, ESRI_FALLBACK_STYLE } from '../lib/maps';

/* Base map: OpenFreeMap's Liberty style — key-less OSM vector tiles, 3D
   buildings and fog included, rendered by MapLibre GL. No tokens, no card.
   OSM then Esri raster remain as automatic fallbacks, also key-less. */
const STYLE_GL = LEXO_BASE_STYLE;
const NAV_ZOOM = 17;                       // navigation needs to feel close, not aerial
const CLOSE_PADDING = { top: 0, bottom: 150, left: 0, right: 0 } as const; // puck rides lower-third, road ahead visible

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
 * Vector map, tilted camera that rotates with the road, blue route,
 * spoken maneuvers, ETA card, and co-pilot callouts popped onto the map.
 */
export default function NavMode() {
  const app = useApp();
  const { activeTrip, tripFix, endTrip, openCopilot, voiceOn, setVoiceOn, tripFeed, openOverlay, navOpen, closeNav, toast } = app;
  const dest = activeTrip ? PLACE_MAP[activeTrip.destId] : null;

  const mapContainer = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const styleReadyRef = useRef(false);
  const fallbackRef = useRef(false);
  const tileErrorRef = useRef(0);
  const puckRef = useRef<maplibregl.Marker | null>(null);
  const destRef = useRef<maplibregl.Marker | null>(null);
  const routeRef = useRef<NavRoute | null>(null);
  const popupsRef = useRef<Set<string>>(new Set());
  const prevFixRef = useRef<{ lat: number; lng: number } | null>(null);
  const stepIndexRef = useRef(0);
  const spokenFarRef = useRef<Set<number>>(new Set());
  const spokenNowRef = useRef<Set<number>>(new Set());
  const cameraInitiatedRef = useRef(false);

  const [route, setRoute] = useState<NavRoute | null>(null);
  const [heading, setHeading] = useState<number | null>(null);
  const [follow, setFollow] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [mapFatal, setMapFatal] = useState(false);
  const [maneuver, setManeuver] = useState<{ text: string; rotation: number | null; distanceM: number; roundabout: boolean } | null>(null);
  const [traffic, setTraffic] = useState<TrafficEstimate | null>(null);
  const [rerouting, setRerouting] = useState(false);
  const speedEmaRef = useRef<number | null>(null);
  const offRouteCountRef = useRef(0);
  const lastRerouteAtRef = useRef(0);

  const start = activeTrip ? { lat: activeTrip.startLat, lng: activeTrip.startLng } : null;
  const pos = tripFix ? { lat: tripFix.lat, lng: tripFix.lng } : start;

  // ── New trip: reset heading, maneuver engine, camera ─────────────────────
  useEffect(() => {
    setHeading(null);
    cameraInitiatedRef.current = false;
    stepIndexRef.current = 0;
    spokenFarRef.current = new Set();
    spokenNowRef.current = new Set();
    speedEmaRef.current = null;
    offRouteCountRef.current = 0;
    lastRerouteAtRef.current = 0;
    setTraffic(null);
    setRerouting(false);
  }, [activeTrip?.startedAt]);

  // ── Route: paint the straight shot instantly, upgrade to real road geometry when OSRM answers ──
  useEffect(() => {
    if (!activeTrip || !dest) return;
    const startPt = { lat: activeTrip.startLat, lng: activeTrip.startLng };
    const endPt = { lat: dest.lat, lng: dest.lng };
    const instant = straightRoute(startPt, endPt, dest.name);
    routeRef.current = instant;
    setRoute(instant);
    let cancelled = false;
    void getOsrmRoute(startPt, endPt, dest.name).then((r) => {
      routeRef.current = r;
      if (!cancelled) setRoute(r);
    });
    return () => { cancelled = true; };
  }, [activeTrip, dest]);

  // ── Route layers + destination flag, safe to call on both styles ────────
  const paintRoute = (map: maplibregl.Map, r: NavRoute) => {
    const coords = r.geometry.map((p) => [p.lng, p.lat]);
    const data: GeoJSON.Feature<GeoJSON.LineString> = { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: coords } };
    const existing = map.getSource('lexo-route') as maplibregl.GeoJSONSource | undefined;
    if (existing) { existing.setData(data); return; }
    map.addSource('lexo-route', { type: 'geojson', data });
    map.addLayer({ id: 'lexo-route-casing', type: 'line', source: 'lexo-route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#FFFDF6', 'line-width': 11, 'line-opacity': 0.9 } });
    map.addLayer({ id: 'lexo-route-line', type: 'line', source: 'lexo-route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1A73E8', 'line-width': 6.5 } });
  };

  // ── Map bootstrap ───────────────────────────────────────────────────────
  useEffect(() => {
    if (!navOpen || !mapContainer.current || mapRef.current || !pos) return;
    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: mapContainer.current,
        style: STYLE_GL,
        center: [pos.lng, pos.lat],
        zoom: NAV_ZOOM,
        pitch: 60,
        maxPitch: 60,
        attributionControl: { compact: true },
      });
    } catch {
      // WebGL unavailable — show the fatal state instead of a white void
      setMapFatal(true);
      return () => { /* nothing to clean up */ };
    }
    map.on('load', () => setMapReady(true));
    map.on('dragstart', () => setFollow(false));
    map.on('style.load', () => {
      styleReadyRef.current = true;
      if (routeRef.current) paintRoute(map, routeRef.current);
    });
    map.on('error', () => {
      setMapReady(true); // never hang on a loader
      tileErrorRef.current += 1;
      if (tileErrorRef.current === 3) {
        try {
          map.setStyle(OSM_FALLBACK_STYLE); // basemap unreachable → key-less OSM raster
          map.once('style.load', () => {
            styleReadyRef.current = true;
            if (routeRef.current) paintRoute(map, routeRef.current);
          });
          return;
        } catch { /* fall through to Esri */ }
      }
      if (fallbackRef.current || tileErrorRef.current < 6) return;
      fallbackRef.current = true;
      try {
        map.setStyle(ESRI_FALLBACK_STYLE);
        map.once('style.load', () => {
          styleReadyRef.current = true;
          if (routeRef.current) paintRoute(map, routeRef.current);
        });
      } catch { /* map stays blank but the app remains intact */ }
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      styleReadyRef.current = false;
      fallbackRef.current = false;
      tileErrorRef.current = 0;
      puckRef.current = null;
      destRef.current = null;
      popupsRef.current = new Set();
      cameraInitiatedRef.current = false;
      setMapReady(false);
      setMapFatal(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navOpen]);

  // ── Route line, destination flag, auto-heading + close-up nav camera ────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !route || !dest) return;
    // Until the phone reports a real heading (GPS bearings need movement),
    // show the direction of the road itself — an arrow from second zero.
    const g = route.geometry;
    const auto = g.length > 1 ? bearingBetween(g[0], g[Math.min(3, g.length - 1)]) : null;
    setHeading((h) => h ?? auto);
    const apply = () => {
      paintRoute(map, route);
      if (!destRef.current) {
        const el = document.createElement('div');
        el.innerHTML = `<div class="lexo-nav-dest-pin"><svg width="36" height="36" viewBox="0 0 24 24" fill="#233D32" stroke="#233D32" stroke-width="1.4" stroke-linejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.6" fill="#F9F9F2"/></svg></div>`;
        destRef.current = new maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat([dest.lng, dest.lat]).addTo(map);
      }
      if (!cameraInitiatedRef.current) {
        cameraInitiatedRef.current = true;
        const anchor = pos ?? { lat: activeTrip!.startLat, lng: activeTrip!.startLng };
        const ahead = auto != null ? destinationPoint(anchor, auto, 110) : anchor;
        map.easeTo({
          center: [ahead.lng, ahead.lat],
          zoom: NAV_ZOOM,
          pitch: 60,
          bearing: auto ?? map.getBearing(),
          padding: CLOSE_PADDING,
          duration: 900,
        });
      }
    };
    if (styleReadyRef.current) apply();
    else map.once('style.load', apply);
  }, [route, dest]);

  // ── Puck (blue dot + heading cone) and camera follow ────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !pos) return;
    const makeEl = () => {
      const el = document.createElement('div');
      el.innerHTML = `<div class="lexo-puck">${heading != null ? `<div class="lexo-puck-cone" style="transform: rotate(${heading}deg)"></div>` : ''}<div class="lexo-puck-dot"></div></div>`;
      return el;
    };
    if (!puckRef.current) {
      puckRef.current = new maplibregl.Marker({ element: makeEl(), anchor: 'center' }).setLngLat([pos.lng, pos.lat]).addTo(map);
    } else {
      puckRef.current.setLngLat([pos.lng, pos.lat]);
      const el = puckRef.current.getElement();
      const cone = el.querySelector<HTMLElement>('.lexo-puck-cone');
      if (heading != null) {
        if (cone) cone.style.transform = `rotate(${heading}deg)`;
        else makeEl() && (el.innerHTML = makeEl().innerHTML);
      }
    }
    if (follow) {
      const lead = heading != null ? destinationPoint(pos, heading, 115) : pos;
      map.easeTo({ center: [lead.lng, lead.lat], bearing: heading ?? map.getBearing(), pitch: 60, padding: CLOSE_PADDING, duration: 450 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos?.lat, pos?.lng, heading, follow]);

  // ── Smoothed speed for the live ETA ─────────────────────────────────────
  useEffect(() => {
    if (!tripFix) return;
    speedEmaRef.current = smoothSpeed(speedEmaRef.current, tripFix.speedKmh);
  }, [tripFix]);

  // ── Live traffic estimate — Google duration_in_traffic when configured ──
  useEffect(() => {
    if (!activeTrip || !dest) return;
    const startPt = { lat: activeTrip.startLat, lng: activeTrip.startLng };
    const endPt = { lat: dest.lat, lng: dest.lng };
    let cancelled = false;
    const pull = () => {
      void fetchTrafficEstimate(tripFix ?? startPt, endPt).then((est) => { if (!cancelled && est) setTraffic(est); });
    };
    pull();
    const id = window.setInterval(pull, 3 * 60_000);
    return () => { cancelled = true; window.clearInterval(id); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrip?.startedAt, dest?.id]);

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
  useEffect(() => {
    if (!route || !pos) return;
    const steps = route.steps;
    const loc = (s: { lat: number; lng: number }) => ({ lat: s.lat, lng: s.lng });
    let idx = stepIndexRef.current;
    while (idx < steps.length - 1 && haversineKm(pos, loc(steps[idx])) < 0.025) idx += 1;
    stepIndexRef.current = idx;
    const upcoming = steps[idx];
    if (!upcoming) return;
    const distM = haversineKm(pos, loc(upcoming)) * 1000;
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

  // ── Manual/auto re-route when the driver leaves the road ───────────────
  const reroute = useCallback(async () => {
    if (rerouting || !dest) return;
    const from = tripFix ? { lat: tripFix.lat, lng: tripFix.lng }
      : activeTrip ? { lat: activeTrip.startLat, lng: activeTrip.startLng } : null;
    if (!from) return;
    setRerouting(true);
    try {
      const r = await getOsrmRoute(from, { lat: dest.lat, lng: dest.lng }, dest.name);
      routeRef.current = r;
      setRoute(r);
      stepIndexRef.current = 0;
      spokenFarRef.current = new Set();
      spokenNowRef.current = new Set();
      offRouteCountRef.current = 0;
      lastRerouteAtRef.current = Date.now();
      toast('Rerouted — new road painted', '🧭');
    } catch {
      toast('Couldn’t reach the routing service — staying on the current route', '📡');
    } finally {
      setRerouting(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rerouting, dest?.id, tripFix?.lat, tripFix?.lng, activeTrip?.startLat, activeTrip?.startLng]);

  // sustained off-route (4 consecutive fixes ≈ 8–12 s) → auto re-route, max once per 45 s
  useEffect(() => {
    if (!route || !pos) return;
    const prog = routeProgress(route.geometry, pos);
    const off = prog?.offRouteM ?? 0;
    if (off > OFF_ROUTE_M && prog && prog.distAlongM > 60) {
      offRouteCountRef.current += 1;
      if (offRouteCountRef.current >= 4 && Date.now() - lastRerouteAtRef.current > 45_000) {
        offRouteCountRef.current = 0;
        void reroute();
      }
    } else {
      offRouteCountRef.current = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pos?.lat, pos?.lng, route]);

  // ── Passing-place popups land on the road itself ────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady) return;
    tripFeed.forEach((a) => {
      if (a.kind !== 'passing' || !a.placeId || popupsRef.current.has(a.id)) return;
      const place = PLACE_MAP[a.placeId];
      if (!place) return;
      popupsRef.current.add(a.id);
      const rating = placeRating(place.id);
      const stars = rating.avg != null ? `<span style="color:#B4530A">★ ${rating.avg.toFixed(1)} <span style="opacity:.6">(${rating.count})</span></span>` : '';
      const html = `
        <div style="min-width:190px;max-width:230px">
          <img src="${place.image}" alt="${place.imageAlt.replace(/"/g, '&quot;')}" loading="lazy" style="width:100%;height:84px;object-fit:cover;border-radius:10px" onerror="this.style.opacity='0'"/>
          <p style="font-weight:800;font-size:12.5px;margin:6px 0 0;line-height:1.25">${place.name}</p>
          <p style="font-size:9px;opacity:.65;margin:2px 0 4px;text-transform:uppercase;letter-spacing:.12em;font-weight:700">${place.area}</p>
          ${stars ? `<p style="margin:0 0 8px;font-size:10.5px;font-weight:800">${stars}</p>` : ''}
          <button data-place="${place.id}" class="lexo-open-place" style="background:#233D32;color:#F9F9F2;border:none;border-radius:9px;padding:6px 12px;font-weight:800;font-size:10.5px;cursor:pointer;letter-spacing:.06em">VIEW PLACE →</button>
        </div>`;
      new maplibregl.Popup({ offset: 30, closeButton: true, maxWidth: '250px', className: 'lexo-popup lexo-nav-popup' })
        .setLngLat([place.lng, place.lat])
        .setHTML(html)
        .addTo(map);
    });
  }, [tripFeed, mapReady]);

  // Delegate VIEW PLACE clicks from popup HTML
  useEffect(() => {
    const el = mapContainer.current;
    if (!el) return;
    const handler = (e: MouseEvent) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('.lexo-open-place');
      if (btn?.dataset.place) openOverlay({ kind: 'place', id: btn.dataset.place });
    };
    el.addEventListener('click', handler);
    return () => el.removeEventListener('click', handler);
  }, [openOverlay]);

  useEffect(() => () => stopSpeaking(), []);

  // ── Remaining stats — live: polyline progress + smoothed GPS speed ──────
  const stats = useMemo(() => {
    if (!route || !dest || !pos) return null;
    const prog = routeProgress(route.geometry, pos);
    const totalM = Math.max(1, route.distanceKm * 1000);
    const remainingM = prog ? Math.min(prog.distRemainingM, totalM) : haversineKm(pos, dest) * 1000;
    const routeAvgKmh = route.durationMin > 0 ? route.distanceKm / (route.durationMin / 60) : 30;
    const effKmh = effectiveSpeedKmh(speedEmaRef.current, routeAvgKmh);
    // Google's duration_in_traffic vs free-flow scales the live estimate
    const trafficScale = traffic?.baseDurationSec && traffic.baseDurationSec > 0
      ? Math.min(2.5, Math.max(1, traffic.durationSec / traffic.baseDurationSec))
      : 1;
    const remainingMin = Math.max(1, Math.round(((remainingM / (effKmh / 3.6)) / 60) * trafficScale));
    const arrival = new Date(Date.now() + remainingMin * 60_000);
    const progress = Math.min(1, Math.max(0, 1 - remainingM / totalM));
    return { remainingKm: remainingM / 1000, remainingMin, arrival, progress, offRouteM: prog?.offRouteM ?? 0 };
  }, [route, dest, pos?.lat, pos?.lng, activeTrip, traffic]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!navOpen || !activeTrip || !dest) return null;

  return (
    <div className="absolute inset-0 z-[45] flex flex-col overflow-hidden bg-sage-950" role="navigation" aria-label="Lexo navigation">
      <div ref={mapContainer} className="absolute inset-0 h-full w-full" />
      {!mapReady && !mapFatal && (
        <div className="nav-map-loading" aria-hidden>
          <div className="flex flex-col items-center gap-3">
            <div className="h-10 w-10 animate-spin rounded-full border-4 border-sage-800/25 border-t-sage-800" />
            <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-sage-900">Loading the road…</p>
          </div>
        </div>
      )}
      {mapFatal && (
        <div className="absolute inset-0 z-20 grid place-items-center bg-sage-950 px-6 text-center">
          <div>
            <p className="font-display text-[19px] font-bold text-honey">Your browser won’t render the map (WebGL off).</p>
            <p className="mx-auto mt-2 max-w-[44ch] text-[12px] font-semibold text-honey/75">Lexo needs WebGL for the navigation view. Everything else still works — you can hand off to Google Maps instead.</p>
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}&travelmode=driving`} target="_blank" rel="noopener noreferrer" className="tap mt-4 inline-block rounded-2xl bg-tangerine px-6 py-3.5 font-display text-[14px] font-bold text-honey">Open in Google Maps →</a>
          </div>
        </div>
      )}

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
        <button onClick={() => setVoiceOn(!voiceOn)} aria-pressed={voiceOn} aria-label={voiceOn ? 'Mute Lexo' : 'Unmute Lexo'} className={`tap grid h-12 w-12 place-items-center rounded-full shadow-lg backdrop-blur ${voiceOn ? 'bg-tangerine text-honey' : 'bg-cream/95 text-honey'}`}>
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
              <p className="mt-1 flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft"><span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-500/70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-600" /></span>Arrival · live</p>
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
          <div className="mt-2 flex min-h-[22px] flex-wrap items-center gap-1.5">
            <span className="rounded-full border border-ink/10 bg-paper px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">ETA updates as you drive</span>
            {traffic && (() => {
              const lvl = trafficLevel(traffic);
              const delayMin = Math.round((traffic.delaySec ?? 0) / 60);
              const tone = lvl === 'clear' ? 'text-emerald-700 border-emerald-600/30 bg-emerald-50'
                : lvl === 'normal' ? 'text-emerald-700 border-emerald-600/30 bg-emerald-50'
                : lvl === 'busy' ? 'text-amber-800 border-amber-500/40 bg-amber-50'
                : 'text-red-800 border-red-500/40 bg-red-50';
              const label = lvl === 'clear' ? 'Live traffic · clear run'
                : lvl === 'normal' ? `Live traffic · +${delayMin} min`
                : `Live traffic · +${delayMin} min delay`;
              return <span className={`rounded-full border px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.16em] ${tone}`}>{label}</span>;
            })()}
            {stats && stats.offRouteM > OFF_ROUTE_M && (
              <button onClick={() => void reroute()} disabled={rerouting} className="tap rounded-full border border-tangerine/50 bg-tangerine px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.16em] text-honey disabled:opacity-60">
                {rerouting ? 'Rerouting…' : 'Off route · Reroute →'}
              </button>
            )}
          </div>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-ink/10">
            <div className="h-full rounded-full bg-tangerine transition-[width] duration-500" style={{ width: `${Math.round((stats?.progress ?? 0) * 100)}%` }} />
          </div>
          <button onClick={endTrip} className="tap mt-3 flex w-full items-center justify-center gap-2 rounded-2xl bg-tangerine py-3.5 font-display text-[15px] font-bold text-honey">
            <Mascot mood="happy" size={20} /> End trip
          </button>
        </div>
      </div>
    </div>
  );
}
