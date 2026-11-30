// Live navigation math — key-less, on-device, computed from the GPS stream.
// Everything here is deterministic geometry over the route polyline plus a
// smoothed speed — no network, no keys, no invented numbers.
import { haversineKm, type LatLng } from './geo';

export interface RouteProgress {
  /** Metres travelled along the route polyline from its start. */
  distAlongM: number;
  /** Metres remaining along the polyline to the destination. */
  distRemainingM: number;
  /** Perpendicular distance (m) from the fix to the nearest point on the route — the off-route signal. */
  offRouteM: number;
}

const R = 6371e3; // metres
const rad = (d: number) => (d * Math.PI) / 180;

/** Equirectangular projection around the fix latitude — accurate at navigation scale. */
function project(p: LatLng, lat0: number) {
  return { x: rad(p.lng) * Math.cos(rad(lat0)) * R, y: rad(p.lat) * R };
}

/**
 * Project a GPS fix onto the route polyline.
 * O(n) over the geometry — hundreds of points, called a few times per second.
 */
export function routeProgress(geometry: LatLng[], pos: LatLng): RouteProgress | null {
  if (geometry.length < 2) return null;
  const lat0 = pos.lat;
  const p = project(pos, lat0);
  let cum = 0;            // cumulative metres at the start of the current segment
  let bestOff = Infinity;
  let bestDistAlong = 0;

  for (let i = 0; i < geometry.length - 1; i++) {
    const a = project(geometry[i], lat0);
    const b = project(geometry[i + 1], lat0);
    const abx = b.x - a.x, aby = b.y - a.y;
    const len2 = abx * abx + aby * aby;
    const segLen = Math.sqrt(len2);
    let t = len2 > 0 ? ((p.x - a.x) * abx + (p.y - a.y) * aby) / len2 : 0;
    t = Math.max(0, Math.min(1, t));
    const dx = p.x - (a.x + t * abx);
    const dy = p.y - (a.y + t * aby);
    const off = Math.sqrt(dx * dx + dy * dy);
    if (off < bestOff) {
      bestOff = off;
      bestDistAlong = cum + t * segLen;
    }
    cum += segLen;
  }

  return {
    distAlongM: bestDistAlong,
    distRemainingM: Math.max(0, cum - bestDistAlong),
    offRouteM: bestOff,
  };
}

/** Exponential moving average for GPS speed — GPS speed jitters; ETA shouldn't. */
export function smoothSpeed(prevEma: number | null, nextKmh: number, alpha = 0.35): number {
  if (!Number.isFinite(nextKmh) || nextKmh < 0) return prevEma ?? 0;
  return prevEma == null ? nextKmh : prevEma * (1 - alpha) + nextKmh * alpha;
}

/**
 * Best estimate of current effective speed (km/h) for ETA purposes.
 * When the vehicle is standing still (or GPS speed is untrusted), fall back
 * to the route's own average pace rather than dividing by zero.
 */
export function effectiveSpeedKmh(emaKmh: number | null, routeAvgKmh: number): number {
  const avg = Number.isFinite(routeAvgKmh) && routeAvgKmh > 5 ? routeAvgKmh : 30;
  if (emaKmh != null && emaKmh > 4) return emaKmh;
  return Math.max(avg * 0.6, 10); // stationary: creeping traffic still moves
}

export const OFF_ROUTE_M = 55;

/** Total polyline length in km (used as a sanity cross-check on routes). */
export function geometryKm(geometry: LatLng[]): number {
  let km = 0;
  for (let i = 1; i < geometry.length; i++) km += haversineKm(geometry[i - 1], geometry[i]);
  return km;
}
