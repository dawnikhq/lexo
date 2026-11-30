import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type {
  ActiveTrip,
  Collection,
  DiscoveryProfile,
  Prefs,
  SavedPlace,
  TripAnnouncement,
  TripFix,
  TripStyle,
  ScheduledVisit,
  Place,
  WalkCard,
} from '../types';
import {
  loadProfile,
  saveProfile as persistProfile,
  loadPrefs,
  savePrefs as persistPrefs,
  loadSaved,
  saveSaved as persistSaved,
  toggleSavedPlace,
  loadCollections,
  saveCollections,
  clearHistory,
  nukeAll,
  loadTrip,
  saveTrip,
  clearTrip,
  recordVisit,
  placeRating,
  bestVisitQuote,
} from '../lib/storage';
import { haversineKm } from '../lib/geo';
import { onAuthUser, signOutUser as firebaseSignOut, type AuthUser } from '../lib/auth';
import { syncOnSignIn, pushAll, pushAllNotes } from '../lib/sync';
import { scanCoPilot, scanWalkCallouts, walkOfflineLine, milestoneLine, isVoiceWorthy, coPilotOfflineLine, type CoPilotCandidate } from '../lib/tripCompanion';
import { peekCachedLiveSpots, fetchLiveSpots, liveOfflineLine, type LiveSpot } from '../lib/live';
import { getCoPilotLine } from '../lib/ai';
import { PLACE_MAP } from '../data/places';
import { speak, stopSpeaking } from '../lib/voice';
import {
  loadTripFeed,
  saveTripFeed,
  clearTripFeed,
  addScheduled as persistAddScheduled,
  loadScheduled,
  removeScheduled,
} from '../lib/storage';
import { AREAS } from '../data/places';
import { hasCuratedCoverage } from '../lib/globalLocation';
import type { LatLng } from '../lib/geo';

export type Tab = 'home' | 'explore' | 'map' | 'saved' | 'profile';

export type Overlay =
  | { kind: 'place'; id: string }
  | { kind: 'journey'; destId: string }
  | { kind: 'notifications' }
  | { kind: 'fieldnote'; placeId: string };

interface Toast {
  id: number;
  message: string;
  emoji?: string;
}

interface AppContextValue {
  // onboarding
  onboarded: boolean;
  completeOnboarding: () => void;
  // profile
  profile: DiscoveryProfile;
  setProfile: (p: DiscoveryProfile) => void;
  // prefs
  prefs: Prefs;
  setPrefs: (p: Prefs | ((prev: Prefs) => Prefs)) => void;
  // saved & collections
  saved: SavedPlace[];
  toggleSave: (placeId: string) => boolean;
  isSaved: (placeId: string) => boolean;
  collections: Collection[];
  createCollection: (name: string) => Collection;
  deleteCollection: (id: string) => void;
  toggleInCollection: (placeId: string, collectionId: string) => void;
  // navigation
  tab: Tab;
  goTab: (t: Tab) => void;
  overlays: Overlay[];
  openOverlay: (o: Overlay) => void;
  closeOverlay: () => void;
  closeAllOverlays: () => void;
  // trip (in-app navigation)
  activeTrip: ActiveTrip | null;
  tripFix: TripFix | null;
  startTrip: (destId: string, style: TripStyle, stopIds: string[], etaMinutes: number, start: { lat: number; lng: number }) => void;
  endTrip: () => void;
  // full-screen navigation map
  navOpen: boolean;
  openNav: () => void;
  closeNav: () => void;
  // trip co-pilot (proactive narration + place callouts)
  tripFeed: TripAnnouncement[];
  copilotOpen: boolean;
  openCopilot: () => void;
  closeCopilot: () => void;
  unreadCopilot: number;
  voiceOn: boolean;
  setVoiceOn: (v: boolean) => void;
  // walking mode (on-foot companion, lives on the Map tab)
  walkMode: boolean;
  walkFix: TripFix | null;
  walkCards: WalkCard[];
  startWalk: () => void;
  endWalk: () => void;
  dismissWalkCard: (id: string) => void;
  // scheduled visits
  scheduled: ScheduledVisit[];
  scheduleVisit: (placeId: string, at: number, note?: string) => ScheduledVisit;
  unscheduleVisit: (id: string) => void;
  // auth (Firebase, when configured)
  authUser: AuthUser | null;
  authBusy: boolean;
  /** True once the first auth-state callback has fired (session restored or known-absent). */
  authResolved: boolean;
  signOut: () => Promise<void>;
  syncNow: () => Promise<'synced' | 'pulled' | 'pushed' | 'skipped' | 'failed'>;
  refreshFromCloud: () => void;
  // chat
  chatOpen: boolean;
  chatPlaceId: string | null;
  openChat: (placeId?: string | null) => void;
  closeChat: () => void;
  chatSeed: string | null; // pre-filled prompt, e.g. from a deep link
  setChatSeed: (s: string | null) => void;
  // toasts
  toast: (message: string, emoji?: string) => void;
  // reference point for distances
  refPoint: LatLng;
  refLabel: string;
  areaId: string;
  usingDeviceLocation: boolean;
  /** True when a hand-checked place sits near the anchor. False anywhere else on Earth. */
  isLaunchCity: boolean;
  // destructive
  resetPersonalization: () => void;
  deleteAllData: () => void;
}

const Ctx = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [profile, setProfileState] = useState<DiscoveryProfile>(() => loadProfile());
  const [prefs, setPrefsState] = useState<Prefs>(() => loadPrefs());
  const [saved, setSaved] = useState<SavedPlace[]>(() => loadSaved());
  const [collections, setCollections] = useState<Collection[]>(() => loadCollections());

  const [tab, setTab] = useState<Tab>('home');
  const [overlays, setOverlays] = useState<Overlay[]>([]);
  const [activeTrip, setActiveTrip] = useState<ActiveTrip | null>(() => loadTrip());
  const [tripFix, setTripFix] = useState<TripFix | null>(null);
  const [tripFeed, setTripFeed] = useState<TripAnnouncement[]>(() => loadTripFeed());
  const [copilotOpen, setCopilotOpen] = useState(false);
  const [navOpen, setNavOpen] = useState(false);
  const [walkMode, setWalkMode] = useState(false);
  const [walkFix, setWalkFix] = useState<TripFix | null>(null);
  const [walkCards, setWalkCards] = useState<WalkCard[]>([]);
  const announcedWalkRef = useRef<Set<string>>(new Set());
  const walkScanRef = useRef<{ lat: number; lng: number } | null>(null);
  const [scheduled, setScheduled] = useState<ScheduledVisit[]>(() => loadScheduled());
  const announcedRef = useRef<Set<string>>(new Set());
  const announcedLiveRef = useRef<Set<string>>(new Set());
  const livePrefetchedRef = useRef(false);
  const milestoneRef = useRef<{ halfway: boolean; almost: boolean }>({ halfway: false, almost: false });
  const lastScanRef = useRef<{ lat: number; lng: number } | null>(null);
  const arrivalAnnouncedRef = useRef(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authResolved, setAuthResolved] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatPlaceId, setChatPlaceId] = useState<string | null>(null);
  const [chatSeed, setChatSeed] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const setProfile = useCallback((p: DiscoveryProfile) => {
    persistProfile(p);
    setProfileState({ ...p, updatedAt: Date.now() });
    setAuthUser((u) => {
      if (u) void pushAll(u.uid);
      return u;
    });
  }, []);

  const setPrefs = useCallback((p: Prefs | ((prev: Prefs) => Prefs)) => {
    setPrefsState((prev) => {
      const next = typeof p === 'function' ? (p as (prev: Prefs) => Prefs)(prev) : p;
      persistPrefs(next);
      setAuthUser((u) => {
        if (u) void pushAll(u.uid);
        return u;
      });
      return next;
    });
  }, []);

  const completeOnboarding = useCallback(() => {
    setProfileState((p) => {
      const next = { ...p, onboardingCompleted: true, updatedAt: Date.now() };
      persistProfile(next);
      return next;
    });
  }, []);

  const toast = useCallback((message: string, emoji?: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-1), { id, message, emoji }]);
    window.setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), 3400);
  }, []);

  const authPush = useCallback(() => {
    setAuthUser((u) => {
      if (u) void pushAll(u.uid);
      return u;
    });
  }, []);

  const toggleSave = useCallback(
    (placeId: string) => {
      const next = toggleSavedPlace(placeId);
      setSaved(next);
      authPush();
      const nowSaved = next.some((s) => s.id === placeId);
      toast(nowSaved ? 'Saved — I’ll keep it somewhere safe' : 'Removed from your saved places', nowSaved ? '🔖' : '🗑️');
      return nowSaved;
    },
    [toast],
  );

  const isSaved = useCallback((placeId: string) => saved.some((s) => s.id === placeId), [saved]);

  const createCollection = useCallback((name: string) => {
    const col: Collection = { id: `col-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`, name: name.trim(), createdAt: Date.now() };
    setCollections((prev) => {
      const next = [...prev, col];
      saveCollections(next);
      return next;
    });
    return col;
  }, []);

  const deleteCollection = useCallback((id: string) => {
    setCollections((prev) => {
      const next = prev.filter((c) => c.id !== id);
      saveCollections(next);
      return next;
    });
    setSaved((prev) => {
      const next = prev.map((s) => ({ ...s, collectionIds: s.collectionIds.filter((c) => c !== id) }));
      persistSaved(next);
      return next;
    });
  }, []);

  const toggleInCollection = useCallback((placeId: string, collectionId: string) => {
    setSaved((prev) => {
      const next = prev.map((s) => {
        if (s.id !== placeId) return s;
        const has = s.collectionIds.includes(collectionId);
        return { ...s, collectionIds: has ? s.collectionIds.filter((c) => c !== collectionId) : [...s.collectionIds, collectionId] };
      });
      persistSaved(next);
      return next;
    });
  }, []);

  /**
   * Switching tabs must ALWAYS work — no matter what is on screen (place
   * detail, journey sheet, notifications, chat, co-pilot). The tap clears
   * the overlay stack and transient sheets so the chosen tab is visible.
   */
  const goTab = useCallback((t: Tab) => {
    setTab(t);
    setOverlays([]);
    setChatOpen(false);
    setCopilotOpen(false);
  }, []);
  const openOverlay = useCallback((o: Overlay) => setOverlays((prev) => [...prev, o]), []);
  const closeOverlay = useCallback(() => setOverlays((prev) => prev.slice(0, -1)), []);
  const closeAllOverlays = useCallback(() => setOverlays([]), []);

  const openChat = useCallback((placeId: string | null = null) => {
    setChatPlaceId(placeId);
    setChatOpen(true);
  }, []);
  const closeChat = useCallback(() => setChatOpen(false), []);

  const voiceOn = prefs.voiceCompanion !== false;
  const setVoiceOn = useCallback((v: boolean) => {
    setPrefsState((prev) => {
      const next = { ...prev, voiceCompanion: v };
      persistPrefs(next);
      if (!v) stopSpeaking();
      return next;
    });
  }, []);

  const pushAnnouncement = useCallback((a: Omit<TripAnnouncement, 'id' | 'ts' | 'read'> & { id?: string; speak?: boolean }) => {
    setTripFeed((prev) => {
      const entry: TripAnnouncement = {
        id: a.id ?? (crypto.randomUUID?.() ?? `ann-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`),
        ts: Date.now(),
        read: false,
        kind: a.kind,
        text: a.text,
        placeId: a.placeId,
        source: a.source,
      };
      const speakIt = a.speak ?? true;
      const next = [...prev, entry].slice(-60);
      saveTripFeed(next);
      if (voiceOn && speakIt) speak(entry.text);
      return next;
    });
  }, [voiceOn]);


  /** Passing-place callout: the card shows for every curated place on the road;
   *  Lexo only *speaks* for high-rated ones (see isVoiceWorthy). */
  const announcePassingPlace = useCallback((candidate: CoPilotCandidate, destination: Place) => {
    announcedRef.current.add(candidate.place.id);
    const place = candidate.place;
    const spoken = isVoiceWorthy(place);
    const rating = placeRating(place.id);
    const quote = bestVisitQuote(place.id);
    const offline = coPilotOfflineLine(candidate, destination.name);
    void Promise.race([
      getCoPilotLine(place, destination.name, loadProfile(), loadPrefs().aiMode, { ratingAvg: rating.avg, ratingCount: rating.count, visitorQuote: quote }),
      new Promise<{ text: string; source: 'offline' }>((resolve) => setTimeout(() => resolve({ text: offline, source: 'offline' }), 6000)),
    ]).then((line) => {
      pushAnnouncement({ kind: 'passing', placeId: place.id, text: line.text, source: line.source, speak: spoken });
    });
  }, [pushAnnouncement]);


  /** Live callout — a real OSM find on the road. Never speaks while driving; always tagged unverified. */
  const announceLiveSpot = useCallback((spot: LiveSpot, allowVoice: boolean) => {
    announcedLiveRef.current.add(spot.id);
    const safeToSpeak = allowVoice && !loadPrefs().notifications.drivingMode;
    pushAnnouncement({
      kind: 'live',
      text: liveOfflineLine(spot),
      source: 'offline',
      speak: safeToSpeak,
      live: { name: spot.name, kind: spot.kind, lat: spot.lat, lng: spot.lng, wikipedia: spot.wikipedia },
    });
  }, [pushAnnouncement]);

  /** Walking callout: card for every curated place nearby; voice only for high-rated ones. */
  const announceWalkCallout = useCallback((candidate: CoPilotCandidate) => {
    announcedWalkRef.current.add(candidate.place.id);
    const place = candidate.place;
    const spoken = isVoiceWorthy(place);
    const rating = placeRating(place.id);
    const quote = bestVisitQuote(place.id);
    const offline = walkOfflineLine(place, candidate.km);
    void Promise.race([
      getCoPilotLine(place, 'your walk', loadProfile(), loadPrefs().aiMode, { ratingAvg: rating.avg, ratingCount: rating.count, visitorQuote: quote, activity: 'walk' }),
      new Promise<{ text: string; source: 'offline' }>((resolve) => setTimeout(() => resolve({ text: offline, source: 'offline' }), 6000)),
    ]).then((line) => {
      setWalkCards((prev) => [...prev.slice(-5), {
        id: crypto.randomUUID?.() ?? `walk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        placeId: place.id,
        text: line.text,
        source: line.source,
        ts: Date.now(),
      }]);
      if (voiceOn && spoken) speak(line.text);
    });
  }, [voiceOn]);

  /* ── Active trip: geolocation watch ── */
  useEffect(() => {
    if (!activeTrip) { setTripFix(null); return; }
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        if (!livePrefetchedRef.current) {
          livePrefetchedRef.current = true;
          void fetchLiveSpots({ lat, lng }).catch(() => { /* radar is optional */ });
        }
        let speedKmh = 0;
        if (pos.coords.speed != null && !Number.isNaN(pos.coords.speed)) {
          speedKmh = pos.coords.speed * 3.6;
        }
        const accuracyM = typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : undefined;
        setTripFix((prev) => {
          if (speedKmh === 0 && prev) {
            const dt = (Date.now() - prev.ts) / 1000;
            if (dt > 2) {
              const dLat = (lat - prev.lat) * 111;
              const dLng = (lng - prev.lng) * 111 * Math.cos((lat * Math.PI) / 180);
              speedKmh = (Math.sqrt(dLat * dLat + dLng * dLng) / dt) * 3600;
            } else {
              speedKmh = prev.speedKmh;
            }
          }
          const fix = { lat, lng, speedKmh, accuracyM, ts: Date.now() };
          // Co-pilot scan at most every 150 m of movement
          const last = lastScanRef.current;
          const moved = last ? Math.sqrt((lat - last.lat) ** 2 + (lng - last.lng) ** 2) * 111 : Infinity;
          if (moved >= 0.15) {
            lastScanRef.current = { lat, lng };
            const dest = PLACE_MAP[activeTrip.destId];
            if (dest) {
              const scan = scanCoPilot(
                { lat, lng },
                dest,
                activeTrip.startLat !== 0 || activeTrip.startLng !== 0 ? { lat: activeTrip.startLat, lng: activeTrip.startLng } : null,
                announcedRef.current,
              );
              for (const candidate of scan.near) announcePassingPlace(candidate, dest);
              const liveNear = peekCachedLiveSpots({ lat, lng }, 1.6).filter((spot) => !announcedLiveRef.current.has(spot.id));
              if (liveNear.length > 0) announceLiveSpot(liveNear[0], true);
              if (scan.almostThere && !milestoneRef.current.almost) {
                milestoneRef.current.almost = true;
                const remaining = haversineKm({ lat, lng }, dest);
                const eta = Math.max(1, Math.round(remaining * 2.4 + 4));
                pushAnnouncement({ kind: 'milestone', text: milestoneLine('almostThere', dest.name, eta), source: 'offline' });
              } else if (scan.halfway && !milestoneRef.current.halfway) {
                milestoneRef.current.halfway = true;
                const remaining = haversineKm({ lat, lng }, dest);
                const eta = Math.max(1, Math.round(remaining * 2.4 + 4));
                pushAnnouncement({ kind: 'milestone', text: milestoneLine('halfway', dest.name, eta), source: 'offline' });
              }
              // Arrival announcement (once)
              if (!arrivalAnnouncedRef.current && haversineKm({ lat, lng }, dest) < 0.2) {
                arrivalAnnouncedRef.current = true;
                pushAnnouncement({ kind: 'arrival', placeId: dest.id, text: `You've arrived — ${dest.name}. Hope it's everything the road promised. Leave a field note while it's fresh?`, source: 'offline' });
              }
            }
          }
          return fix;
        });
      },
      () => { /* position denied mid-trip — banner still shows last fix */ },
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeTrip]);


  /* ── Walking mode: live on-foot discovery ── */
  useEffect(() => {
    if (!walkMode) { setWalkFix(null); return; }
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const fix: TripFix = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          speedKmh: pos.coords.speed != null && !Number.isNaN(pos.coords.speed) ? pos.coords.speed * 3.6 : 0,
          accuracyM: typeof pos.coords.accuracy === 'number' && Number.isFinite(pos.coords.accuracy) ? pos.coords.accuracy : undefined,
          ts: Date.now(),
        };
        setWalkFix(fix);
        const last = walkScanRef.current;
        const moved = last ? haversineKm(last, fix) : Infinity;
        if (moved >= 0.12) {
          walkScanRef.current = { lat: fix.lat, lng: fix.lng };
          for (const candidate of scanWalkCallouts({ lat: fix.lat, lng: fix.lng }, 1.5, announcedWalkRef.current)) {
            announceWalkCallout(candidate);
          }
          if (!livePrefetchedRef.current) {
            livePrefetchedRef.current = true;
            void fetchLiveSpots({ lat: fix.lat, lng: fix.lng }).catch(() => {});
          }
          const liveNear = peekCachedLiveSpots({ lat: fix.lat, lng: fix.lng }, 1.5).filter((spot) => !announcedLiveRef.current.has(spot.id));
          if (liveNear.length > 0) announceLiveSpot(liveNear[0], true);
        }
      },
      () => { /* location denied — the near-me list falls back to the area anchor */ },
      { enableHighAccuracy: true, maximumAge: 3000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [walkMode, announceWalkCallout]);

  // Best-effort screen wake lock while a trip is active.
  useEffect(() => {
    let sentinel: { release: () => Promise<void> } | null = null;
    if (activeTrip && 'wakeLock' in navigator) {
      (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } })
        .wakeLock?.request('screen')
        .then((s) => { sentinel = s; })
        .catch(() => {});
    }
    return () => { void sentinel?.release().catch(() => {}); };
  }, [activeTrip]);

  /* ── Auth bootstrap: Firebase when configured, demo mode otherwise ── */
  useEffect(() => {
    const unsub = onAuthUser((user) => {
      setAuthResolved(true);
      setAuthUser(user);
      if (user) {
        setAuthBusy(true);
        void syncOnSignIn(user.uid).finally(() => {
          // Sync may have written to localStorage — reload the pieces we mirror.
          setProfileState(loadProfile());
          setPrefsState(loadPrefs());
          setSaved(loadSaved());
          setCollections(loadCollections());
          setAuthBusy(false);
        });
        void pushAllNotes(user.uid);
      }
    });
    return unsub;
  }, []);

  const startTrip = useCallback((destId: string, style: TripStyle, stopIds: string[], etaMinutes: number, start: { lat: number; lng: number }) => {
    announcedRef.current = new Set();
    milestoneRef.current = { halfway: false, almost: false };
    lastScanRef.current = null;
    arrivalAnnouncedRef.current = false;
    clearTripFeed();
    setTripFeed([]);
    const trip: ActiveTrip = {
      destId,
      style,
      stopIds,
      etaMinutes,
      startedAt: Date.now(),
      startLat: start.lat,
      startLng: start.lng,
    };
    saveTrip(trip);
    setActiveTrip(trip);
    setNavOpen(true);
    setWalkMode(false);
    setWalkFix(null);
    setWalkCards([]);
    const destination = PLACE_MAP[destId];
    // Immediate corridor callouts — the first GPS fix is often slow or absent on phones,
    // so riders would otherwise see no cards at the start of a trip. Only when the trip
    // origin is the user's actual location (not the fallback area anchor).
    if (destination) {
      const prefsNow = loadPrefs();
      if (prefsNow.locationUsed === 'device' && prefsNow.deviceCoords) {
        const immediate = scanCoPilot({ lat: start.lat, lng: start.lng }, destination, null, announcedRef.current);
        for (const candidate of immediate.near) announcePassingPlace(candidate, destination);
      }
    }
    const destName = destination?.name ?? 'your destination';
    pushAnnouncement({
      kind: 'tip',
      text: `Starting towards ${destName} — about ${etaMinutes} minutes by road. I'll keep an eye out and point out anything worth noticing. Just talk to me.`,
      source: 'offline',
    });
  }, [pushAnnouncement, announcePassingPlace]);

  const endTrip = useCallback(() => {
    setActiveTrip((prev) => {
      if (prev) recordVisit(prev.destId);
      return null;
    });
    clearTrip();
    clearTripFeed();          // journey over → the map goes quiet again
    setTripFeed([]);
    setTripFix(null);
    stopSpeaking();
    setCopilotOpen(false);
    setNavOpen(false);
  }, []);


  const startWalk = useCallback(() => {
    if (activeTrip) {
      toast('End your trip first — walk mode is for on foot', '🚗');
      return;
    }
    announcedWalkRef.current = new Set();
    walkScanRef.current = null;
    setWalkCards([]);
    setWalkFix(null);
    // Immediate callouts when we actually know where the feet are
    const prefsNow = loadPrefs();
    if (prefsNow.locationUsed === 'device' && prefsNow.deviceCoords) {
      const origin = { lat: prefsNow.deviceCoords.lat, lng: prefsNow.deviceCoords.lng };
      walkScanRef.current = { ...origin };
      for (const candidate of scanWalkCallouts(origin, 1.5, announcedWalkRef.current)) {
        announceWalkCallout(candidate);
      }
    }
    setWalkMode(true);
    toast("Walking mode on — I'll point out anything worth a look", '🚶');
  }, [activeTrip, toast, announceWalkCallout]);

  const endWalk = useCallback(() => {
    setWalkMode(false);
    setWalkFix(null);
    setWalkCards([]);
    announcedWalkRef.current = new Set();
    walkScanRef.current = null;
    stopSpeaking();
    toast('Walk ended — enjoy the stroll', '👋');
  }, [toast]);

  const dismissWalkCard = useCallback((id: string) => {
    setWalkCards((prev) => prev.filter((c) => c.id !== id));
  }, []);

  const signOut = useCallback(async () => {
    try {
      await pushAll(authUser?.uid ?? '');
    } catch { /* best effort */ }
    await firebaseSignOut();
    setAuthUser(null);
  }, [authUser]);

  const syncNow = useCallback(async () => {
    if (!authUser) return 'skipped' as const;
    return pushAll(authUser.uid).then((r) => r.status);
  }, [authUser]);

  const refreshFromCloud = useCallback(() => {
    if (!authUser) return;
    setProfileState(loadProfile());
    setPrefsState(loadPrefs());
    setSaved(loadSaved());
    setCollections(loadCollections());
  }, [authUser]);

  const openNav = useCallback(() => setNavOpen(true), []);
  const closeNav = useCallback(() => setNavOpen(false), []);
  const openCopilot = useCallback(() => {
    setCopilotOpen(true);
    setTripFeed((prev) => {
      const next = prev.map((a) => ({ ...a, read: true }));
      saveTripFeed(next);
      return next;
    });
  }, []);
  const closeCopilot = useCallback(() => setCopilotOpen(false), []);
  const unreadCopilot = useMemo(() => tripFeed.filter((a) => !a.read).length, [tripFeed]);

  const scheduleVisit = useCallback((placeId: string, at: number, note?: string): ScheduledVisit => {
    const visit: ScheduledVisit = { id: crypto.randomUUID?.() ?? `visit-${Date.now()}`, placeId, at, note, createdAt: Date.now() };
    setScheduled(persistAddScheduled(visit));
    return visit;
  }, []);
  const unscheduleVisit = useCallback((id: string) => {
    setScheduled(removeScheduled(id));
  }, []);

  const usingDeviceLocation = prefs.locationUsed === 'device' && !!prefs.deviceCoords;
  const area = AREAS.find((a) => a.id === prefs.areaId) ?? AREAS[0];
  const anchored = prefs.location;
  const refPoint = useMemo<LatLng>(
    () => (usingDeviceLocation && prefs.deviceCoords
      ? prefs.deviceCoords
      : anchored
        ? { lat: anchored.lat, lng: anchored.lng }
        : { lat: area.lat, lng: area.lng }),
    [usingDeviceLocation, prefs.deviceCoords, anchored, area],
  );
  const refLabel = usingDeviceLocation ? 'Your location' : anchored?.label ?? area.label;
  const isLaunchCity = useMemo(() => hasCuratedCoverage(refPoint), [refPoint]);

  const resetPersonalization = useCallback(() => {
    const next: DiscoveryProfile = { ...EMPTY_PROFILE_VALUE(), name: profile.name, onboardingCompleted: false };
    persistProfile(next);
    setProfileState(next);
    clearHistory();
    setOverlays([]);
    setTab('home');
  }, [profile.name]);

  const deleteAllData = useCallback(() => {
    nukeAll();
    setProfileState(loadProfile());
    setPrefsState(loadPrefs());
    setSaved([]);
    setCollections([]);
    setOverlays([]);
    setChatOpen(false);
    setTab('home');
  }, []);

  const value: AppContextValue = {
    onboarded: profile.onboardingCompleted,
    completeOnboarding,
    profile,
    setProfile,
    prefs,
    setPrefs,
    saved,
    toggleSave,
    isSaved,
    collections,
    createCollection,
    deleteCollection,
    toggleInCollection,
    tab,
    goTab,
    overlays,
    openOverlay,
    closeOverlay,
    closeAllOverlays,
    chatOpen,
    chatPlaceId,
    openChat,
    closeChat,
    chatSeed,
    setChatSeed,
    toast,
    refPoint,
    refLabel,
    areaId: prefs.areaId,
    usingDeviceLocation,
    isLaunchCity,
    resetPersonalization,
    deleteAllData,
    activeTrip,
    tripFix,
    startTrip,
    endTrip,
    navOpen,
    openNav,
    closeNav,
    tripFeed,
    copilotOpen,
    openCopilot,
    closeCopilot,
    unreadCopilot,
    voiceOn,
    setVoiceOn,
    walkMode,
    walkFix,
    walkCards,
    startWalk,
    endWalk,
    dismissWalkCard,
    scheduled,
    scheduleVisit,
    unscheduleVisit,
    authUser,
    authBusy,
    authResolved,
    signOut,
    syncNow,
    refreshFromCloud,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {/* Toast host */}
      <div className="pointer-events-none absolute inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-6 md:bottom-6">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="anim-fade-up pointer-events-auto flex max-w-full items-center gap-2 rounded-2xl border border-sage-800/20 bg-sage-950/95 px-4 py-2.5 text-[13px] font-bold text-honey shadow-lg backdrop-blur"
          >
            {t.emoji && <span aria-hidden>{t.emoji}</span>}
            <span className="leading-snug">{t.message}</span>
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}

function EMPTY_PROFILE_VALUE(): DiscoveryProfile {
  return {
    name: '',
    onboardingCompleted: false,
    attention: [],
    experiencesWanted: [],
    placeTypes: [],
    values: [],
    adventurousness: '',
    distancePref: 'depends',
    company: [],
    needs: [],
    note: '',
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export function useApp(): AppContextValue {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
