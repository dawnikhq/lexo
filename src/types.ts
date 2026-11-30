export type PlaceCategory =
  | 'nature'
  | 'beaches'
  | 'culture'
  | 'history'
  | 'scenic'
  | 'recreation';

export type ExperienceTag =
  | 'peaceful'
  | 'learn'
  | 'scenic'
  | 'photo'
  | 'family'
  | 'friends'
  | 'adventure'
  | 'different';

export type Confidence = 'verified' | 'estimated';

export interface Place {
  id: string;
  name: string;
  area: string;
  lat: number;
  lng: number;
  categories: PlaceCategory[];
  experiences: ExperienceTag[];
  /** Lexo-voice, two sentences max. Safe to say out loud. */
  shortIntro: string;
  /** Third-person, what makes it worth the trip. */
  why: string;
  /** Lexo-voice long-form story used as the offline fallback (and cloud seed). */
  story: string;
  whatYouMightFind: string[];
  bestFor: string[];
  suggestedDuration: string;
  hours: string;
  hoursConfidence: Confidence;
  accessibility: string;
  safety: string;
  goodToKnow: string;
  /** Facts that are well documented (history, geology) vs things that change (hours, prices). */
  historicalConfidence: Confidence;
  image: string;
  imageAlt: string;
  imageCredit: string;
  gem?: boolean;
  /** Far enough that it belongs in "Your next adventure". */
  adventure?: boolean;
}

export type AiSource = 'on_device' | 'cloud' | 'offline';
export type AiMode = 'auto' | 'on_device' | 'cloud';

export type ChatRole = 'user' | 'lexo';

export interface AnswerSource {
  title: string;
  uri: string;
}

export interface ChatMessage {
  id: string;
  role: ChatRole;
  text: string;
  /** Present on Lexo messages — how the answer was produced. */
  source?: AiSource;
  /** Optional interactive recommendation payload rendered as cards. */
  placeIds?: string[];
  /** Web sources backing a grounded answer (Google Search grounding). */
  sources?: AnswerSource[];
  /** Why the cloud path failed, when it did — shown under the offline badge. */
  debugReason?: string;
  ts: number;
}

export interface SavedPlace {
  id: string;
  savedAt: number;
  collectionIds: string[];
}

export interface Collection {
  id: string;
  name: string;
  createdAt: number;
}

export interface DiscoveryProfile {
  name: string;
  onboardingCompleted: boolean;
  attention: string[];
  experiencesWanted: string[];
  placeTypes: string[];
  values: string[];
  adventurousness: string;
  distancePref: string;
  company: string[];
  needs: string[];
  note: string;
  createdAt: number;
  updatedAt: number;
}

export interface GlobalLocation {
  id: string;
  label: string;
  country?: string;
  lat: number;
  lng: number;
  /** Where Lexo got the anchor — search is an online OSM lookup; device never leaves the phone. */
  source: 'search' | 'device' | 'world-guide' | 'launch-guide';
  /** [south, west, north, east] from Nominatim — lets Lexo sweep the feature's real footprint (a state, a national park) instead of a fixed-radius circle. Absent for small points of interest. */
  bbox?: [number, number, number, number];
}

export interface NotificationPrefs {
  enabled: boolean;
  nudgesToday: string; // 'YYYY-MM-DD:count'
  frequency: 'good-stuff' | 'sparingly';
  quietStart: string; // '21:00'
  quietEnd: string; // '07:30'
  drivingMode: boolean;
}

export interface Prefs {
  areaId: string;
  /** Any place on Earth Lexo should anchor around — country, city, neighbourhood. */
  location: GlobalLocation | null;
  /** Speak Lexo's answers and co-pilot callouts out loud. */
  voiceCompanion?: boolean;
  aiMode: AiMode;
  locationUsed: 'none' | 'device' | 'area' | 'search';
  deviceCoords: { lat: number; lng: number } | null;
  dismissedIds: string[];
  notifications: NotificationPrefs;
}

/* ── Field notes (creator program) ────────────────────────────────────── */

export type FieldNoteVerdict = 'helpful' | 'unverified' | 'misleading';

export interface FieldNote {
  id: string;
  placeId: string;
  text: string;
  /** Quick structured signals, e.g. 'quiet', 'well-kept', 'open', 'great-value'. */
  tags: string[];
  /** Downscaled JPEG data URL (local) or Storage URL (synced). Never uploaded silently. */
  photo?: string;
  /** AI verdict once graded; undefined until grading happens. */
  aiVerdict?: FieldNoteVerdict;
  /** Q1 — overall experience, 1 (dreadful) → 5 (superb). */
  rating?: number;
  /** Q2 — would you send a friend? */
  recommend?: 'yes' | 'maybe' | 'no';
  points: number;
  createdAt: number;
}

/* ── Active trip (in-app navigation) ──────────────────────────────────── */

export type TripStyle = 'fastest' | 'scenic' | 'explore';

export interface ActiveTrip {
  destId: string;
  startedAt: number;
  startLat: number;
  startLng: number;
  style: TripStyle;
  stopIds: string[];
  etaMinutes: number;
}

export interface TripFix {
  lat: number;
  lng: number;
  /** km/h, from the browser or computed between successive fixes. */
  speedKmh: number;
  /** Horizontal accuracy of this fix in metres, when the browser reports it. */
  accuracyM?: number;
  ts: number;
}

/* ── Trip co-pilot (proactive narration while driving) ─────────────────── */

export type TripAnnouncementKind = 'passing' | 'milestone' | 'arrival' | 'tip' | 'live';

export interface TripAnnouncement {
  id: string;
  kind: TripAnnouncementKind;
  /** Set for 'passing' announcements — the place that caught Lexo's eye. */
  placeId?: string;
  text: string;
  source: AiSource;
  ts: number;
  read: boolean;
  /** Set for 'live' announcements — an OpenStreetMap find, never hand-checked. */
  live?: { name: string; kind: string; lat: number; lng: number; wikipedia?: string };
}

export interface WalkCard {
  id: string;
  placeId: string;
  text: string;
  source: AiSource;
  ts: number;
}

export interface ScheduledVisit {
  id: string;
  placeId: string;
  /** Epoch ms of the planned visit. */
  at: number;
  note?: string;
  createdAt: number;
}
