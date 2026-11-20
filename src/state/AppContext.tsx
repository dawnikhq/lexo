import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import type {
  Collection,
  DiscoveryProfile,
  Prefs,
  SavedPlace,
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
} from '../lib/storage';
import { AREAS } from '../data/places';
import type { LatLng } from '../lib/geo';

export type Tab = 'home' | 'explore' | 'map' | 'saved' | 'profile';

export type Overlay =
  | { kind: 'place'; id: string }
  | { kind: 'journey'; destId: string }
  | { kind: 'notifications' };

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
  const [chatOpen, setChatOpen] = useState(false);
  const [chatPlaceId, setChatPlaceId] = useState<string | null>(null);
  const [chatSeed, setChatSeed] = useState<string | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const setProfile = useCallback((p: DiscoveryProfile) => {
    persistProfile(p);
    setProfileState({ ...p, updatedAt: Date.now() });
  }, []);

  const setPrefs = useCallback((p: Prefs | ((prev: Prefs) => Prefs)) => {
    setPrefsState((prev) => {
      const next = typeof p === 'function' ? (p as (prev: Prefs) => Prefs)(prev) : p;
      persistPrefs(next);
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

  const toggleSave = useCallback(
    (placeId: string) => {
      const next = toggleSavedPlace(placeId);
      setSaved(next);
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
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {/* Toast host */}
      <div className="pointer-events-none absolute inset-x-0 bottom-24 z-[80] flex flex-col items-center gap-2 px-6">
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
