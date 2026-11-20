// Trip co-pilot — the part that makes Lexo feel like someone riding shotgun.
// As you move, it notices curated places along your path and narrates them.
// Nothing is invented: mentions are grounded in the dataset (or clearly
// delegated to the AI with the same verified facts).

import { PLACES } from '../data/places';
import { haversineKm, corridorBonus } from './geo';
import { placeRating, placeTally } from './storage';
import type { Place } from '../types';

/** Voice gate: Lexo only *speaks* about places with real community signal.
 *  Cards/popups still appear for every curated place — voice is a privilege. */
export function isVoiceWorthy(p: Place): boolean {
  const rating = placeRating(p.id);
  if (rating.avg != null) {
    if (rating.avg >= 4.0) return true;
    if (rating.avg < 3.5) return false;
    return placeTally(p.id).helpful > placeTally(p.id).misleading;
  }
  const tally = placeTally(p.id);
  if (tally.total >= 1) return tally.helpful >= 1 && tally.misleading === 0;
  return !!p.gem; // no community data yet — only Lexo's curated gems earn the mic
}

export interface CoPilotCandidate {
  place: Place;
  /** Distance from the traveller's current position, km. */
  km: number;
  /** How relevant this is for a callout: higher is better. */
  weight: number;
}

export interface CoPilotScan {
  /** Places worth pointing out right now (not yet announced). */
  near: CoPilotCandidate[];
  /** True when the traveller has just passed the halfway mark. */
  halfway: boolean;
  /** True when ~90% of the start→destination distance has been covered. */
  almostThere: boolean;
}

const NOTICE_RADIUS_KM = 1.6;     // "this is right here"
const CORRIDOR_BOOST_KM = 2.5;    // "it's right by your road"
const HALFWAY = 0.5, ALMOST = 0.9;
export const WALK_RADIUS_KM = 1.5; // ~20 min stroll either way

export function scanCoPilot(
  pos: { lat: number; lng: number },
  dest: Place,
  start: { lat: number; lng: number } | null,
  announcedIds: ReadonlySet<string>,
): CoPilotScan {
  const totalKm = start ? haversineKm(start, dest) : null;
  const doneKm = start ? haversineKm(start, pos) : null;
  const progress = totalKm && totalKm > 0.3 && doneKm != null ? doneKm / totalKm : 0;

  const near: CoPilotCandidate[] = [];
  for (const p of PLACES) {
    if (p.id === dest.id || announcedIds.has(p.id)) continue;
    const km = haversineKm(pos, p);
    if (km > NOTICE_RADIUS_KM) continue;
    let weight = 100 - km * 30;
    if (p.gem) weight += 12;
    if (p.categories.includes('history') || p.categories.includes('culture')) weight += 6;
    if (corridorBonus(pos, dest, p)) weight += CORRIDOR_BOOST_KM;
    near.push({ place: p, km, weight });
  }
  near.sort((a, b) => b.weight - a.weight);

  return {
    near: near.slice(0, 2),
    halfway: progress >= HALFWAY && progress < ALMOST,
    almostThere: progress >= ALMOST,
  };
}

/** On foot: everything nearby is fair game — proximity dominates the weighting. */
export function scanWalkCallouts(
  pos: { lat: number; lng: number },
  radiusKm = WALK_RADIUS_KM,
  announcedIds: ReadonlySet<string> = new Set(),
): CoPilotCandidate[] {
  const near: CoPilotCandidate[] = [];
  for (const p of PLACES) {
    if (announcedIds.has(p.id)) continue;
    const km = haversineKm(pos, p);
    if (km > radiusKm) continue;
    let weight = 100 - km * 40;   // on foot, close things win
    if (p.gem) weight += 12;
    if (p.categories.includes('history') || p.categories.includes('culture')) weight += 4;
    near.push({ place: p, km, weight });
  }
  near.sort((a, b) => b.weight - a.weight);
  return near.slice(0, 2);
}

/** Offline line for walkers. Grounded, never invented. */
export function walkOfflineLine(place: Place, km: number): string {
  const dist = km < 0.15 ? 'right here' : km < 0.5 ? 'just down the road' : `about ${km.toFixed(1)} km along the way`;
  const rating = placeRating(place.id);
  const community = rating.avg != null ? `Visitors rate it ${rating.avg.toFixed(1)}. ` : '';
  return `While you're walking — ${place.name} is ${dist}. ${community}${place.shortIntro}`;
}

/** Offline line used when AI isn't reachable. Grounded, never invented. */
export function coPilotOfflineLine(candidate: CoPilotCandidate, _destName: string): string {
  const { place, km } = candidate;
  const side = 'right along the way';
  const rating = placeRating(place.id);
  const liked = placeTally(place.id);
  const community = rating.avg != null
    ? `Visitors rate it ${rating.avg.toFixed(1)}/5. `
    : liked.total > 0 ? `${liked.helpful} of ${liked.total} visitor notes call it worth it. ` : '';
  return `Hey — ${place.name} is ${km < 1 ? 'right here, just off your road' : `only ${km.toFixed(1)} kilometres away, ${side}`}. ${community}${place.story}`;
}

export function milestoneLine(kind: 'halfway' | 'almostThere', destName: string, etaMinutes: number): string {
  if (kind === 'halfway') {
    return `About halfway there — roughly ${etaMinutes} minutes to go to ${destName}. I'm keeping an eye out for anything worth pulling over for.`;
  }
  return `Almost there now — ${destName} is just ahead. I'll pipe down in a moment and let you enjoy the arrival.`;
}
