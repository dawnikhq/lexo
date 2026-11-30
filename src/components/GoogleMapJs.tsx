import { useEffect, useRef, useState } from 'react';
import { destinationPoint, type LatLng } from '../lib/geo';
import { loadGoogleMapsJs } from '../lib/googleMapsLoader';
import { getOsrmRoute } from '../lib/routing';
import { GOOGLE_MAPS_KEY } from '../lib/maps';
import type { ActiveTrip, TripFix } from '../types';

export interface GoogleRankPlace {
  id: string;
  name: string;
  rank: number;
  lat: number;
  lng: number;
}

/**
 * Full-featured Google mode — the Maps JavaScript API on a real Google basemap.
 * Activated only when VITE_GOOGLE_MAPS_KEY is set. Any failure (bad key, billing
 * disabled, referrer mismatch, quota exhausted, script blocked, WebGL) calls
 * onUnavailable() exactly once and the caller falls back to the unlimited
 * free Embed API — never a broken map.
 *
 * Legacy Marker is used deliberately: it needs no Map ID, so the path works
 * with nothing but an enabled key. Google maxes tilt at 45° — directional
 * mode still rotates to the road and leans in, just less deep than Lexo GL.
 */
export default function GoogleMapJs({
  center,
  places,
  onSelectPlace,
  activeTrip,
  tripDest,
  walkMode,
  directional,
  liveFix,
  heading,
  onUnavailable,
}: {
  center: LatLng;
  places: GoogleRankPlace[];
  onSelectPlace: (id: string) => void;
  activeTrip: ActiveTrip | null;
  tripDest: { lat: number; lng: number; name: string } | null;
  walkMode: boolean;
  directional: boolean;
  liveFix: TripFix | null;
  heading: number | null;
  onUnavailable: () => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const rankMarkersRef = useRef<google.maps.Marker[]>([]);
  const youMarkerRef = useRef<google.maps.Marker | null>(null);
  const destMarkerRef = useRef<google.maps.Marker | null>(null);
  const routeLineRef = useRef<google.maps.Polyline[]>([]);
  const unavailableRef = useRef(false);
  const wasDirectionalRef = useRef(false);
  const [booted, setBooted] = useState(false);
  const [trafficOn, setTrafficOn] = useState(false);
  const trafficLayerRef = useRef<google.maps.TrafficLayer | null>(null);

  const fail = () => {
    if (unavailableRef.current) return;
    unavailableRef.current = true;
    onUnavailable();
  };

  // ── Boot the JS API ─────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;
    // Google calls this on auth failure (bad key, billing off, bad referrer, quota)
    (window as unknown as { gm_authFailure?: () => void }).gm_authFailure = () => { if (!cancelled) fail(); };

    loadGoogleMapsJs(GOOGLE_MAPS_KEY)
      .then(() => {
        if (cancelled || !containerRef.current || mapRef.current) return;
        try {
          const map = new google.maps.Map(containerRef.current, {
            center: { lat: center.lat, lng: center.lng },
            zoom: 11,
            mapTypeControl: true,
            streetViewControl: false,
            fullscreenControl: false,
            gestureHandling: 'greedy',
            disableDefaultUI: false,
          });
          mapRef.current = map;
          setBooted(true);
        } catch {
          if (!cancelled) fail();
        }
      })
      .catch(() => { if (!cancelled) fail(); });

    return () => {
      cancelled = true;
      rankMarkersRef.current.forEach((m) => m.setMap(null));
      rankMarkersRef.current = [];
      youMarkerRef.current?.setMap(null);
      youMarkerRef.current = null;
      destMarkerRef.current?.setMap(null);
      destMarkerRef.current = null;
      routeLineRef.current.forEach((l) => l.setMap(null));
      routeLineRef.current = [];
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Rank pins (numbered, ink first) ─────────────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      rankMarkersRef.current.forEach((m) => m.setMap(null));
      rankMarkersRef.current = places.map((p) => {
        const m = new google.maps.Marker({
          position: { lat: p.lat, lng: p.lng },
          map,
          title: `${p.rank}. ${p.name}`,
          label: {
            text: String(p.rank),
            color: '#F9F9F2',
            fontWeight: '800',
            fontSize: '12px',
          },
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 16,
            fillColor: '#233D32',
            fillOpacity: 1,
            strokeColor: '#FFFDF6',
            strokeWeight: 2,
          },
          zIndex: p.rank === 1 ? 1000 : 100,
        });
        m.addListener('click', () => onSelectPlace(p.id));
        return m;
      });
    } catch {
      fail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, booted]);

  // ── Trip route polyline + destination flag ───────────────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    routeLineRef.current.forEach((l) => l.setMap(null));
    routeLineRef.current = [];
    destMarkerRef.current?.setMap(null);
    destMarkerRef.current = null;
    if (!activeTrip || !tripDest) return;

    const start = { lat: activeTrip.startLat, lng: activeTrip.startLng };
    const dest = { lat: tripDest.lat, lng: tripDest.lng };
    const draw = (coords: LatLng[]) => {
      const m = mapRef.current;
      if (!m) return;
      try {
        const path = coords.map((c) => ({ lat: c.lat, lng: c.lng }));
        const casing = new google.maps.Polyline({ path, strokeColor: '#FFFDF6', strokeOpacity: 0.95, strokeWeight: 9, map: m });
        const core = new google.maps.Polyline({ path, strokeColor: '#1A73E8', strokeOpacity: 0.95, strokeWeight: 5, map: m });
        routeLineRef.current = [casing, core];
      } catch { fail(); }
    };
    destMarkerRef.current = (() => {
      try {
        return new google.maps.Marker({
          position: dest,
          map,
          title: tripDest.name,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: '#EE874C',
            fillOpacity: 1,
            strokeColor: '#FFFDF6',
            strokeWeight: 2.5,
          },
        });
      } catch { return null; }
    })();

    let cancelled = false;
    void getOsrmRoute(start, dest, tripDest.name)
      .then((route) => { if (!cancelled) draw(route.geometry); })
      .catch(() => { if (!cancelled) draw([start, dest]); });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrip?.destId, activeTrip?.startLat, activeTrip?.startLng, tripDest?.lat, tripDest?.lng, booted]);

  // ── You — position dot (rotates to heading of travel) ────────────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      if (!liveFix) {
        if (youMarkerRef.current) { youMarkerRef.current.setMap(null); youMarkerRef.current = null; }
        return;
      }
      if (!youMarkerRef.current) {
        youMarkerRef.current = new google.maps.Marker({
          position: { lat: liveFix.lat, lng: liveFix.lng },
          map,
          zIndex: 2000,
          icon: {
            path: google.maps.SymbolPath.CIRCLE,
            scale: directional ? 9 : 8,
            fillColor: '#1A73E8',
            fillOpacity: 1,
            strokeColor: '#FFFDF6',
            strokeWeight: 3,
            rotation: heading ?? 0,
          },
        });
      } else {
        youMarkerRef.current.setPosition({ lat: liveFix.lat, lng: liveFix.lng });
        youMarkerRef.current.setIcon({
          path: google.maps.SymbolPath.CIRCLE,
          scale: directional ? 9 : 8,
          fillColor: '#1A73E8',
          fillOpacity: 1,
          strokeColor: '#FFFDF6',
          strokeWeight: 3,
          rotation: heading ?? 0,
        });
      }
    } catch { fail(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveFix?.lat, liveFix?.lng, heading, directional, booted]);

  // ── Directional camera (Google tilts to 45°, never past it) ───────────
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      if (directional && liveFix) {
        const anchor = heading != null ? destinationPoint(liveFix, heading, 90) : liveFix;
        map.setZoom(walkMode ? 17 : 16.5);
        map.setTilt(45);
        if (heading != null) map.setHeading(heading);
        map.panTo({ lat: anchor.lat, lng: anchor.lng });
        wasDirectionalRef.current = true;
      } else if (wasDirectionalRef.current) {
        wasDirectionalRef.current = false;
        map.setTilt(0);
        map.setHeading(0);
        map.setZoom(11);
        map.panTo({ lat: center.lat, lng: center.lng });
      }
    } catch { fail(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [directional, liveFix?.lat, liveFix?.lng, heading, walkMode, booted]);

  // ── Live traffic overlay (Google) — toggled from the corner button ─────
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !booted) return;
    if (!trafficLayerRef.current) trafficLayerRef.current = new google.maps.TrafficLayer();
    trafficLayerRef.current.setMap(trafficOn ? map : null);
    return () => { /* layer detached on toggle/unmount below */ };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trafficOn, booted]);

  useEffect(() => () => { trafficLayerRef.current?.setMap(null); }, []);

  return (
    <div className="absolute inset-0 z-0">
      <div ref={containerRef} className="absolute inset-0" role="application" aria-label="Google map — Lexo ranked places" />
      {booted && (
        <button
          onClick={() => setTrafficOn((v) => !v)}
          aria-pressed={trafficOn}
          title="Toggle live traffic"
          className={`tap absolute right-3 top-3 z-10 rounded-full px-3.5 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.16em] shadow-lg backdrop-blur ${trafficOn ? 'bg-[#1A73E8] text-white' : 'bg-cream/95 text-ink'}`}
        >
          Traffic
        </button>
      )}
    </div>
  );
}
