// The discovery engine — transparent, inspectable, on-device.
// Combines the person (onboarding), the environment (curated launch dataset)
// and the moment (distance, preferences, dismissals, saves) into a ranking.
// No network calls happen here. Ever.

import { PLACES, EXPERIENCE_META } from '../data/places';
import { haversineKm } from './geo';
import type { DiscoveryProfile, Place, Prefs, ExperienceTag } from '../types';
import { loadSaved } from './storage';

export interface RankedPlace extends Place {
  km: number;
  score: number;
  reasons: string[];
}

type Cat = 'nature' | 'beaches' | 'culture' | 'history' | 'scenic' | 'recreation';
type Exp = ExperienceTag;

// Each signal contributes category points + experience points + gem/adventure boosts.
const SIGNALS: Record<string, Partial<Record<`cat:${Cat}` | `exp:${Exp}` | 'gem' | 'adv', number>>> = {
  // Part A — what catches your attention
  landscapes: { 'cat:nature': 3, 'cat:scenic': 2, 'exp:scenic': 1 },
  buildings: { 'cat:culture': 2, 'cat:history': 1, 'exp:learn': 1 },
  history: { 'cat:history': 3, 'exp:learn': 1 },
  geography: { 'cat:scenic': 2, 'exp:adventure': 2, 'exp:learn': 1 },
  wildlife: { 'cat:nature': 3, 'exp:learn': 1, 'exp:family': 1 },
  hidden: { gem: 2.5, 'exp:different': 1.5 },
  photography: { 'exp:photo': 3, 'cat:scenic': 1 },
  culture: { 'cat:culture': 3 },
  relax: { 'exp:peaceful': 3, 'cat:recreation': 1 },
  unusual: { 'exp:different': 2.5, 'exp:adventure': 1.5 },
  // Part B — what you'd actually enjoy doing
  'beautiful-view': { 'exp:scenic': 3, 'cat:scenic': 2 },
  'explore-new': { 'exp:adventure': 2.5, gem: 1, 'exp:different': 1 },
  learn: { 'exp:learn': 3.5 },
  'peaceful-time': { 'exp:peaceful': 3.5 },
  'friends-fun': { 'exp:friends': 3.5 },
  'family-fun': { 'exp:family': 3.5 },
  'photography-b': { 'exp:photo': 3.5 },
  'adventure-no-plan': { 'exp:adventure': 4 },
  // Part C — where you gravitate toward
  forests: { 'cat:nature': 3 },
  lakes: { 'cat:nature': 1.5, 'cat:beaches': 1.5, 'cat:recreation': 1 },
  mountains: { 'cat:scenic': 2.5, 'exp:adventure': 1.5, 'cat:nature': 1 },
  beaches: { 'cat:beaches': 4 },
  'historic-towns': { 'cat:history': 3, 'cat:culture': 1 },
  neighbourhoods: { 'cat:culture': 2, 'exp:different': 1 },
  caves: { 'exp:adventure': 3, 'cat:nature': 1.5 },
  parks: { 'cat:recreation': 3, 'cat:nature': 1.5 },
  museums: { 'cat:culture': 1.5, 'cat:history': 1.5, 'exp:learn': 2 },
  everything: { 'cat:nature': 1, 'cat:beaches': 1, 'cat:culture': 1, 'cat:history': 1, 'cat:scenic': 1, 'cat:recreation': 1 },
  // Part D — what makes an experience worthwhile
  beauty: { 'exp:scenic': 2 },
  learning: { 'exp:learn': 2.5 },
  peace: { 'exp:peaceful': 2.5 },
  excitement: { 'exp:adventure': 2 },
  people: { 'exp:friends': 1.5, 'exp:family': 1.5 },
  stories: { 'exp:learn': 1.5, 'cat:history': 1.5 },
  photographs: { 'exp:photo': 2.5 },
  'different-feeling': { 'exp:different': 2.5 },
  // Part E — how adventurous
  spontaneous: { 'exp:adventure': 1.5 },
  'enjoy-expect': { 'exp:learn': 0.5 },
  'prefer-familiar': { 'exp:peaceful': 1 },
  'open-when-catches': { 'exp:different': 0.75 },
  // Part G — who with
  'with-friends': { 'exp:friends': 1.5 },
  'with-partner': { 'exp:friends': 1 },
  'with-family': { 'exp:family': 1.5 },
  'with-children': { 'exp:family': 2 },
  mostly_own: { 'exp:peaceful': 1 },
  // Part H — needs that matter
  children: { 'exp:family': 1 },
};

function collectSignals(p: DiscoveryProfile): string[] {
  const s = new Set<string>();
  p.attention.forEach((id) => s.add(id));
  p.experiencesWanted.forEach((id) => s.add(id));
  p.placeTypes.forEach((id) => s.add(id));
  p.values.forEach((id) => s.add(id));
  p.company.forEach((id) => s.add(id));
  p.needs.forEach((id) => s.add(id));
  if (p.adventurousness) s.add(p.adventurousness);
  return [...s];
}

function maxDistanceKm(p: DiscoveryProfile): number {
  switch (p.distancePref) {
    case 'walking': return 4;
    case '15-30': return 25;
    case '30-60': return 60;
    case 'depends': return Number.POSITIVE_INFINITY;
    case 'further': return Number.POSITIVE_INFINITY;
    default: return Number.POSITIVE_INFINITY;
  }
}

interface Ref {
  lat: number;
  lng: number;
}

export function rankPlaces(
  profile: DiscoveryProfile,
  prefs: Prefs,
  ref: Ref,
  opts: { limit?: number; includeAdventure?: boolean; pool?: Place[] } = {},
): RankedPlace[] {
  const pool = opts.pool ?? PLACES;
  const savedList = loadSaved();
  const savedSet = new Set(savedList.map((s) => s.id));
  const signals = collectSignals(profile);
  const maxKm = maxDistanceKm(profile);
  const wantsAdventure = profile.distancePref === 'further';

  const scored = pool.map((place) => {
    const km = haversineKm(ref, place);
    let score = 50;

    for (const sig of signals) {
      const table = SIGNALS[sig];
      if (!table) continue;
      for (const [key, weight] of Object.entries(table)) {
        if (key.startsWith('cat:')) {
          if (place.categories.includes(key.slice(4) as Cat)) score += weight! * 2;
        } else if (key.startsWith('exp:')) {
          if (place.experiences.includes(key.slice(4) as Exp)) score += weight! * 2;
        } else if (key === 'gem' && place.gem) {
          score += weight! * 2;
        } else if (key === 'adv' && place.adventure) {
          score += weight! * 2;
        }
      }
    }

    // Behavioural learning: saves nudge their categories upward; dismissals sink a place.
    if (savedSet.has(place.id)) score += 8;
    if (prefs.dismissedIds.includes(place.id)) score -= 30;

    // Distance handling: prefer what fits the stated travel appetite.
    if (km > maxKm) score -= 45;
    if (wantsAdventure && place.adventure) score += 8;
    if (km < 2) score += 4;
    if (km < 0.5) score += 2;

    // Needs: accessibility matters when stated.
    if (profile.needs.includes('accessible') && /flat|paved|wheelchair|ground level|ground-level/i.test(place.accessibility)) {
      score += 5;
    }

    const reasons = reasonsFor(place, profile, km, savedSet.has(place.id));
    return { ...place, km, score, reasons };
  });

  scored.sort((a, b) => b.score - a.score);

  let out = opts.includeAdventure === false ? scored.filter((p) => !p.adventure) : scored;
  if (opts.limit) out = out.slice(0, opts.limit);
  return out;
}

function reasonsFor(place: Place, profile: DiscoveryProfile, km: number, saved: boolean): string[] {
  const r: string[] = [];
  const allWants = [...profile.attention, ...profile.experiencesWanted, ...profile.placeTypes, ...profile.values];

  if (saved) r.push('You saved this one — it’s in your world now');
  if ((place.categories.includes('nature') || place.categories.includes('beaches')) &&
      allWants.some((w) => ['landscapes', 'wildlife', 'forests', 'lakes', 'beaches', 'relax', 'peace', 'beauty'].includes(w))) {
    r.push('On the green, blue side of your map — where your interests keep pointing');
  }
  if (place.categories.includes('history') && allWants.some((w) => ['history', 'historic-towns', 'museums', 'stories', 'learning'].includes(w))) {
    r.push('You told me you like the stories behind places — this one has some');
  }
  if (place.categories.includes('culture') && allWants.some((w) => ['culture', 'buildings', 'museums', 'neighbourhoods'].includes(w))) {
    r.push('Buildings, people, expression — squarely your taste');
  }
  if (place.experiences.includes('photo') && allWants.some((w) => ['photography', 'photographs', 'beautiful-view'].includes(w))) {
    r.push('Bring the camera — this one photographs like a dream');
  }
  if (place.experiences.includes('peaceful') && allWants.some((w) => ['quiet', 'peace', 'relax', 'peaceful-time', 'parks'].includes(w))) {
    r.push('Properly calm — somewhere to actually hear yourself think');
  }
  if (place.gem) r.push('A hidden gem — not the obvious stop');
  if (place.adventure) r.push('Worth the drive — this is a day-trip kind of place');
  if (km < 2 && r.length < 3) r.push('Practically on your doorstep');
  if (r.length === 0) r.push('Picked because of the mix of what you told me and what’s actually open nearby');
  return r.slice(0, 3);
}

/** Sections for the "Around your world" rails on Home. */
export interface ExperienceSection {
  key: string;
  title: string;
  placeIds: string[];
}

export function experienceSections(
  profile: DiscoveryProfile,
  prefs: Prefs,
  ref: Ref,
): ExperienceSection[] {
  const ranked = rankPlaces(profile, prefs, ref, { limit: 60 });
  const candidates: { key: ExperienceTag; title: string }[] = [
    { key: 'peaceful', title: 'A little peace nearby' },
    { key: 'scenic', title: 'Beautiful places worth seeing' },
    { key: 'learn', title: 'Something interesting to learn' },
    { key: 'photo', title: 'Worth a photograph' },
    { key: 'family', title: 'Good for the family' },
    { key: 'friends', title: 'Fun with the crew' },
    { key: 'different', title: 'Something you’ve never tried' },
  ];

  const wanted = new Set<string>([
    ...profile.experiencesWanted,
    ...profile.attention,
    ...profile.values,
  ]);
  const wantedTags = new Set<ExperienceTag>();
  if ([...wanted].some((w) => ['peaceful-time', 'relax', 'peace', 'quiet', 'parks'].includes(w))) wantedTags.add('peaceful');
  if ([...wanted].some((w) => ['beautiful-view', 'landscapes', 'mountains', 'beauty', 'lakes', 'scenic'].includes(w))) wantedTags.add('scenic');
  if ([...wanted].some((w) => ['learn', 'learning', 'museums', 'history', 'stories', 'historic-towns'].includes(w))) wantedTags.add('learn');
  if ([...wanted].some((w) => ['photography', 'photographs', 'photography-b'].includes(w))) wantedTags.add('photo');
  if ([...wanted].some((w) => ['family-fun', 'people', 'children', 'with-family', 'with-children'].includes(w))) wantedTags.add('family');
  if ([...wanted].some((w) => ['friends-fun', 'people', 'with-friends', 'with-partner'].includes(w))) wantedTags.add('friends');
  if ([...wanted].some((w) => ['explore-new', 'unusual', 'adventure-no-plan', 'different-feeling', 'caves'].includes(w))) wantedTags.add('different');
  if (wantedTags.size === 0) {
    wantedTags.add('scenic'); wantedTags.add('peaceful'); wantedTags.add('learn');
  }

  const chosen = candidates.filter((c) => wantedTags.has(c.key)).slice(0, 3);
  return chosen
    .map((c) => ({
      key: c.key,
      title: c.title,
      placeIds: ranked.filter((p) => p.experiences.includes(c.key) && p.km <= 120).slice(0, 6).map((p) => p.id),
    }))
    .filter((s) => s.placeIds.length >= 2);
}

/** Experience-led discovery intents used on Explore. */
export const EXPLORE_INTENTS = [
  { id: 'peaceful', label: 'Somewhere peaceful', sub: 'Calm air, soft scenery, no agenda', icon: EXPERIENCE_META.peaceful.icon, tag: 'peaceful' as Exp },
  { id: 'beautiful', label: 'Somewhere beautiful', sub: 'Views and atmosphere worth the trip', icon: '🌅', tag: 'scenic' as Exp },
  { id: 'learn', label: 'Somewhere I’ll learn things', sub: 'History, geology, weird and wonderful facts', icon: '📖', tag: 'learn' as Exp },
  { id: 'different', label: 'Somewhere I’ve never been', sub: 'Left-field picks, low on clichés', icon: '✨', tag: 'different' as Exp },
  { id: 'family', label: 'Somewhere for the family', sub: 'Space for kids and grown-ups that talk', icon: '👨‍👧', tag: 'family' as Exp },
  { id: 'photo', label: 'Somewhere photogenic', sub: 'Light, texture and composition', icon: '📷', tag: 'photo' as Exp },
] as const;

export type ExploreIntent = (typeof EXPLORE_INTENTS)[number];

/** Contextual nudge copy, Blueprint-approved in tone. */
export function nudgeCopy(placeName: string, km: number, variant: number): string {
  const dist = km < 1 ? 'just around the corner' : `about ${km < 10 ? km.toFixed(1) : Math.round(km)} km away`;
  const lines = [
    `Hey, I think you'd like this place. ${placeName} is ${dist}, and I thought of you.`,
    `Okay, there's something interesting around here. ${placeName} — ${dist}. Worth knowing about.`,
    `I came across ${placeName} while looking around. ${dist[0].toUpperCase() + dist.slice(1)}. Thought it deserved your attention.`,
    `We might want to consider a small detour. ${placeName} is ${dist}, and I have a feeling about it.`,
  ];
  return lines[((variant % lines.length) + lines.length) % lines.length];
}
