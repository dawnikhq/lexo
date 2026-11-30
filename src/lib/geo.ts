// Geography helpers — all distance math stays on-device. No location ever leaves the browser.

export interface LatLng {
  lat: number;
  lng: number;
}

const R = 6371; // Earth radius, km
const toRad = (d: number) => (d * Math.PI) / 180;

export function haversineKm(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return 2 * R * Math.asin(Math.sqrt(s));
}

export function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  if (km < 10) return `${km.toFixed(1)} km`;
  return `${Math.round(km)} km`;
}

/** Honest travel estimate. Deliberately generous rather than falsely precise — traffic beats the dotted line every time. */
export function estimateDrive(km: number): string {
  if (km < 3) return '≈ 12–25 min by car';
  if (km < 8) return '≈ 20–40 min by car';
  if (km < 15) return '≈ 30–60 min by car (traffic-dependent)';
  if (km < 40) return '≈ 1–1.5 h by car';
  return `≈ ${Math.round(km / 45)}–${Math.round(km / 28)} h by road`;
}

/** Straight-line-ish excess for an in-between scenic stop. */
export function detourMinutes(km: number): number {
  return Math.round((km / 22) * 60 + 8);
}

/** Rough bearing check: is point p within corridor of the a→b segment, and near it? */
export function corridorBonus(a: LatLng, b: LatLng, p: LatLng): boolean {
  const ab = haversineKm(a, b);
  if (ab < 0.1) return false;
  const ap = haversineKm(a, p);
  const pb = haversineKm(p, b);
  // Triangle inequality excess — if near the line, ap+pb ≈ ab.
  const excess = ap + pb - ab;
  return excess < Math.max(1.2, ab * 0.18) && ap > 0.8 && pb > 0.8;
}

/** Move from a point along a bearing for a given distance — used for the nav camera lead. */
export function destinationPoint(from: LatLng, bearingDeg: number, distanceM: number): LatLng {
  const φ1 = toRad(from.lat);
  const θ = toRad(bearingDeg);
  const δ = distanceM / 1000 / R;
  const φ2 = Math.asin(Math.sin(φ1) * Math.cos(δ) + Math.cos(φ1) * Math.sin(δ) * Math.cos(θ));
  const λ1 = toRad(from.lng);
  const λ2 = λ1 + Math.atan2(Math.sin(θ) * Math.sin(δ) * Math.cos(φ1), Math.cos(δ) - Math.sin(φ1) * Math.sin(φ2));
  return { lat: (φ2 * 180) / Math.PI, lng: (((λ2 * 180) / Math.PI + 540) % 360) - 180 };
}

/** Initial bearing (degrees, 0 = north, clockwise) from a to b. */
export function bearingBetween(a: LatLng, b: LatLng): number {
  const φ1 = toRad(a.lat);
  const φ2 = toRad(b.lat);
  const Δλ = toRad(b.lng - a.lng);
  const y = Math.sin(Δλ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(Δλ);
  return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
}
