import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  ActiveTrip,
  Collection,
  DiscoveryProfile,
  Prefs,
  SavedPlace,
  TripFix,
  TripStyle,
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
} from '../lib/storage';
import { onAuthUser, signOutUser as firebaseSignOut, type AuthUser } from '../lib/auth';
import { syncOnSignIn, pushAll, pushAllNotes } from '../lib/sync';
import { AREAS } from '../data/places';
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
  // auth (Firebase, when configured)
  authUser: AuthUser | null;
  authBusy: boolean;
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
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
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

  const goTab = useCallback((t: Tab) => setTab(t), []);
  const openOverlay = useCallback((o: Overlay) => setOverlays((prev) => [...prev, o]), []);
  const closeOverlay = useCallback(() => setOverlays((prev) => prev.slice(0, -1)), []);
  const closeAllOverlays = useCallback(() => setOverlays([]), []);

  const openChat = useCallback((placeId: string | null = null) => {
    setChatPlaceId(placeId);
    setChatOpen(true);
  }, []);
  const closeChat = useCallback(() => setChatOpen(false), []);

  /* ── Active trip: geolocation watch ── */
  useEffect(() => {
    if (!activeTrip) { setTripFix(null); return; }
    if (typeof navigator === 'undefined' || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        let speedKmh = 0;
        if (pos.coords.speed != null && !Number.isNaN(pos.coords.speed)) {
          speedKmh = pos.coords.speed * 3.6;
        }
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
          return { lat, lng, speedKmh, ts: Date.now() };
        });
      },
      () => { /* position denied mid-trip — banner still shows last fix */ },
      { enableHighAccuracy: true, maximumAge: 4000, timeout: 15000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [activeTrip]);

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
  }, []);

  const endTrip = useCallback(() => {
    setActiveTrip((prev) => {
      if (prev) recordVisit(prev.destId);
      return null;
    });
    clearTrip();
    setTripFix(null);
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

  const usingDeviceLocation = prefs.locationUsed === 'device' && !!prefs.deviceCoords;
  const area = AREAS.find((a) => a.id === prefs.areaId) ?? AREAS[0];
  const refPoint = useMemo<LatLng>(
    () => (usingDeviceLocation && prefs.deviceCoords ? prefs.deviceCoords : { lat: area.lat, lng: area.lng }),
    [usingDeviceLocation, prefs.deviceCoords, area],
  );
  const refLabel = usingDeviceLocation ? 'Your location' : area.label;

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
    resetPersonalization,
    deleteAllData,
    activeTrip,
    tripFix,
    startTrip,
    endTrip,
    authUser,
    authBusy,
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
