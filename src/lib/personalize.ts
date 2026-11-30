// Personal relevance — score a live (OSM) find against the onboarding
// discovery profile. Deterministic, on-device, honest: it reorders what
// OpenStreetMap already knows; it never invents a place or a claim.

import type { DiscoveryProfile } from '../types';
import type { LiveKind, LiveSpot } from './live';

/** Map onboarding attention choices to the live kinds they plausibly care about. */
const ATTENTION_KINDS: Record<string, LiveKind[]> = {
  nature: ['natural', 'park'],
  outdoors: ['natural', 'park', 'viewpoint'],
  food: ['attraction'],
  history: ['historic'],
  culture: ['museum', 'historic', 'artwork'],
  architecture: ['historic', 'museum', 'artwork'],
  art: ['artwork', 'museum'],
  beaches: ['natural'],
  cities: ['attraction', 'artwork', 'museum'],
  quiet: ['park', 'viewpoint', 'natural'],
  adrenaline: ['natural', 'viewpoint'],
  music: ['attraction'],
};

/** Map experience tags to live kinds. */
const EXPERIENCE_KINDS: Record<string, LiveKind[]> = {
  peaceful: ['park', 'viewpoint', 'natural'],
  learn: ['museum', 'historic'],
  scenic: ['viewpoint', 'natural'],
  photo: ['viewpoint', 'artwork', 'historic'],
  family: ['park', 'attraction'],
  friends: ['attraction', 'park', 'museum'],
  adventure: ['natural', 'viewpoint'],
  different: ['artwork', 'historic', 'museum'],
};

export interface LiveScore {
  /** Higher is better. */
  score: number;
  /** Why this surfaced — short phrase for "Picked because" microcopy. */
  reason: string | null;
}

const reasonFor = (profile: DiscoveryProfile, kind: LiveKind): string | null => {
  const labels: { match: boolean; label: string }[] = [];
  const att = profile.attention ?? [];
  if (att.includes('history') && kind === 'historic') labels.push({ match: true, label: 'your history radar' });
  else if (att.includes('nature') && (kind === 'natural' || kind === 'park')) labels.push({ match: true, label: 'your nature streak' });
  else if (att.includes('culture') && (kind === 'museum' || kind === 'artwork')) labels.push({ match: true, label: 'your culture streak' });
  else if (att.includes('architecture') && (kind === 'historic' || kind === 'artwork')) labels.push({ match: true, label: 'your architecture streak' });
  else if (att.includes('art') && (kind === 'artwork' || kind === 'museum')) labels.push({ match: true, label: 'your art streak' });
  else if (att.includes('quiet') && (kind === 'park' || kind === 'viewpoint')) labels.push({ match: true, label: 'your quiet streak' });
  if ((profile.experiencesWanted ?? []).includes('scenic') && kind === 'viewpoint') labels.push({ match: true, label: 'your views quota' });
  if ((profile.experiencesWanted ?? []).includes('photo') && (kind === 'viewpoint' || kind === 'artwork')) labels.push({ match: true, label: 'your photo habit' });
  if ((profile.experiencesWanted ?? []).includes('learn') && (kind === 'museum' || kind === 'historic')) labels.push({ match: true, label: 'your learn craving' });
  const hit = labels.find((l) => l.match);
  return hit ? hit.label : null;
};

/** Score a live spot: profile-kind affinity + notable boost − distance drag. */
export function scoreLiveSpot(spot: LiveSpot, profile: DiscoveryProfile): LiveScore {
  const attn = profile.attention ?? [];
  const exps = profile.experiencesWanted ?? [];
  const kinds = new Set<LiveKind>();
  for (const a of attn) for (const k of ATTENTION_KINDS[a] ?? []) kinds.add(k);
  for (const e of exps) for (const k of EXPERIENCE_KINDS[e] ?? []) kinds.add(k);
  // The hand-checked categories feed the map, not the live radar; only used if present on profile extras.
  const kindHit = kinds.has(spot.kind) ? 3 : 0;
  const notable = spot.notable ? 1.5 : 0;
  const distanceDrag = Math.min(spot.km / 30, 2); // whole-area sweep — far finds still surface, just gently
  return { score: kindHit + notable - distanceDrag, reason: reasonFor(profile, spot.kind) };
}

/** Rank live spots for this user; stable tie-break keeps nearest first. */
export function rankLiveSpots(spots: LiveSpot[], profile: DiscoveryProfile): (LiveSpot & LiveScore)[] {
  return spots
    .map((spot) => ({ ...spot, ...scoreLiveSpot(spot, profile) }))
    .sort((a, b) => b.score - a.score || Number(b.notable) - Number(a.notable) || a.km - b.km);
}
