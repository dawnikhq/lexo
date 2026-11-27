// Routing for in-app navigation. Provider chain: Mapbox Directions (real
// traffic-aware roads, 99.9% SLA) → public OSRM demo server (key-less mirror)
// → straight line, so the experience never dead-ends offline.
import { haversineKm, type LatLng } from './geo';
import { mapboxDirectionsUrl } from './mapbox';

export interface NavStep {
  instruction: string;
  name: string;
  type: string;
  modifier: string | null;
  distanceM: number;
  durationSec: number;
  lat: number;
  lng: number;
}

export interface NavRoute {
  geometry: LatLng[];
  steps: NavStep[];
  distanceKm: number;
  durationMin: number;
}

// Mapbox's response is API-compatible with OSRM's (same geometry/steps shape),
// so one parser serves the whole chain. Mapbox answers first; OSRM is the net.
const PROVIDERS: Array<{ url: (coords: string) => string; label: string }> = [
  { url: (coords) => mapboxDirectionsUrl(coords), label: 'Mapbox' },
  { url: (coords) => `https://router.project-osrm.org/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`, label: 'OSRM' },
  { url: (coords) => `https://routing.openstreetmap.de/routed-car/route/v1/driving/${coords}?overview=full&geometries=geojson&steps=true`, label: 'OSRM-de' },
];
const FETCH_TIMEOUT_MS = 9000;

const MODIFIER_TEXT: Record<string, string> = {
  uturn: 'Make a U-turn',
  'sharp right': 'Sharp right',
  right: 'Turn right',
  'slight right': 'Slight right',
  straight: 'Continue straight',
  'slight left': 'Slight left',
  left: 'Turn left',
  'sharp left': 'Sharp left',
};

function instructionFor(type: string, modifier: string | null, name: string): string {
  const road = name ? ` onto ${name}` : '';
  const nameTail = name ? ` on ${name}` : '';
  switch (type) {
    case 'depart':
      return `Head out${nameTail}`;
    case 'arrive':
      return 'You have arrived';
    case 'roundabout':
    case 'rotary':
      return 'Enter the roundabout';
    case 'roundabout turn':
    case 'rotary turn':
      return `${MODIFIER_TEXT[modifier ?? ''] ?? 'Roundabout'}${name ? ` toward ${name}` : ''}`;
    case 'exit roundabout':
    case 'exit rotary':
      return `Take the roundabout exit${name ? ` onto ${name}` : ''}`;
    case 'merge':
      return `Merge${road}`;
    case 'on ramp':
      return `Take the ramp${road}`;
    case 'off ramp':
      return `Take the exit${road}`;
    case 'fork':
      return `${MODIFIER_TEXT[modifier ?? ''] ?? 'Keep going'} at the fork${road}`;
    case 'end of road':
      return `${MODIFIER_TEXT[modifier ?? ''] ?? 'Turn'} at the end of the road${road}`;
    case 'new name':
    case 'continue':
      return `Continue${nameTail}`;
    case 'turn':
    default:
      return `${MODIFIER_TEXT[modifier ?? ''] ?? 'Continue straight'}${road}`;
  }
}

/** Rotation (deg) applied to the up-arrow glyph; null → custom glyph used. */
export function maneuverRotation(type: string, modifier: string | null): number | null {
  if (type === 'arrive') return null;
  if (type === 'roundabout' || type === 'rotary' || type === 'roundabout turn' || type === 'exit roundabout') return 360; // rendered as ring glyph
  switch (modifier) {
    case 'uturn': return 180;
    case 'sharp right': return 135;
    case 'right': return 90;
    case 'slight right': return 45;
    case 'straight': return 0;
    case 'slight left': return 315;
    case 'left': return 270;
    case 'sharp left': return 225;
    default:
      return type === 'depart' ? 0 : 0;
  }
}

function fallbackRoute(from: LatLng, to: LatLng, destName: string): NavRoute {
  return {
    geometry: [from, to],
    steps: [
      { instruction: `Head towards ${destName}`, name: '', type: 'depart', modifier: null, distanceM: haversineKm(from, to) * 1000, durationSec: 0, lat: from.lat, lng: from.lng },
      { instruction: 'You have arrived', name: '', type: 'arrive', modifier: null, distanceM: 0, durationSec: 0, lat: to.lat, lng: to.lng },
    ],
    distanceKm: haversineKm(from, to),
    durationMin: Math.max(1, Math.round((haversineKm(from, to) / 30) * 60)),
  };
}

/** Straight-line route painted immediately so the road line + banner never wait on the network.
 *  getOsrmRoute upgrades it to real road geometry when the server answers. */
export function straightRoute(from: LatLng, to: LatLng, destName: string): NavRoute {
  return fallbackRoute(from, to, destName);
}

/** Fetch driving geometry + steps: Mapbox Directions first, OSRM (public) as fallback. Falls back to a straight leg. */
export async function getOsrmRoute(from: LatLng, to: LatLng, destName: string): Promise<NavRoute> {
  const coords = `${from.lng},${from.lat};${to.lng},${to.lat}`;
  for (const provider of PROVIDERS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
    try {
      const url = provider.url(coords);
      const res = await fetch(url, { signal: controller.signal });
      if (!res.ok) throw new Error(`${provider.label} ${res.status}`);
    const data = await res.json();
    const route = data?.routes?.[0];
    if (!route?.geometry?.coordinates?.length) throw new Error('OSRM returned no route');

    const geometry: LatLng[] = route.geometry.coordinates.map(([lng, lat]: [number, number]) => ({ lat, lng }));
    const steps: NavStep[] = (route.legs?.[0]?.steps ?? []).map((s: any) => ({
      instruction: instructionFor(s?.maneuver?.type ?? 'turn', s?.maneuver?.modifier ?? null, s?.name ?? ''),
      name: s?.name ?? '',
      type: s?.maneuver?.type ?? 'turn',
      modifier: s?.maneuver?.modifier ?? null,
      distanceM: s?.distance ?? 0,
      durationSec: s?.duration ?? 0,
      lat: s?.maneuver?.location?.[1] ?? to.lat,
      lng: s?.maneuver?.location?.[0] ?? to.lng,
    }));
    if (steps.length === 0) steps.push(...fallbackRoute(from, to, destName).steps);

    return {
      geometry,
      steps,
      distanceKm: (route.distance ?? haversineKm(from, to) * 1000) / 1000,
      durationMin: Math.max(1, Math.round((route.duration ?? 0) / 60)),
    };
    } catch {
      window.clearTimeout(timer);
      // try the mirror
      continue;
    }
  }
  // Both hosts failed — straight line, straight answers
  return fallbackRoute(from, to, destName);
}
