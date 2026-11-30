// Live traffic — real-time congestion for the drive, from Google Directions
// (duration_in_traffic) when a VITE_GOOGLE_MAPS_KEY is configured. Key-less
// builds simply get no traffic chip and keep the honest on-device ETA.
import { GOOGLE_MAPS_KEY, googleMapsJsConfigured } from './maps';
import { loadGoogleMapsJs } from './googleMapsLoader';
import type { LatLng } from './geo';

export interface TrafficEstimate {
  /** Whole-trip time in current traffic (seconds). */
  durationSec: number;
  /** Free-flow trip time from Google (seconds), when reported. */
  baseDurationSec: number | null;
  /** Seconds lost to traffic right now (durationSec − baseDurationSec). */
  delaySec: number | null;
  /** Route distance in metres, when reported. */
  distanceM: number | null;
  fetchedAt: number;
}

export type TrafficLevel = 'clear' | 'normal' | 'busy' | 'heavy';

export const trafficLevel = (est: TrafficEstimate): TrafficLevel => {
  const delay = est.delaySec ?? 0;
  if (delay <= 60) return 'clear';
  if (delay <= 240) return 'normal';
  if (delay <= 600) return 'busy';
  return 'heavy';
};

/**
 * Fetch a traffic-aware estimate for the current drive. Resolves to null —
 * never throws — when Google isn't configured, the key/Directions API is off,
 * the network is down, or it takes too long.
 */
export async function fetchTrafficEstimate(origin: LatLng, dest: LatLng): Promise<TrafficEstimate | null> {
  if (!googleMapsJsConfigured) return null;
  try {
    await loadGoogleMapsJs(GOOGLE_MAPS_KEY);
  } catch {
    return null;
  }
  return new Promise<TrafficEstimate | null>((resolve) => {
    const timer = window.setTimeout(() => resolve(null), 12_000);
    try {
      const ds = new google.maps.DirectionsService();
      ds.route(
        {
          origin: { lat: origin.lat, lng: origin.lng },
          destination: { lat: dest.lat, lng: dest.lng },
          travelMode: google.maps.TravelMode.DRIVING,
          drivingOptions: { departureTime: new Date(), trafficModel: google.maps.TrafficModel.BEST_GUESS },
        },
        (result) => {
          window.clearTimeout(timer);
          const leg = result?.routes?.[0]?.legs?.[0];
          const inTraffic = leg?.duration_in_traffic?.value;
          const base = leg?.duration?.value;
          const durationSec = typeof inTraffic === 'number' ? inTraffic : typeof base === 'number' ? base : null;
          if (durationSec == null) return resolve(null);
          resolve({
            durationSec,
            baseDurationSec: typeof base === 'number' ? base : null,
            delaySec: typeof base === 'number' ? durationSec - base : null,
            distanceM: typeof leg?.distance?.value === 'number' ? leg.distance.value : null,
            fetchedAt: Date.now(),
          });
        },
      );
    } catch {
      window.clearTimeout(timer);
      resolve(null);
    }
  });
}
