// Typed localStorage persistence. Everything Lexo knows about you lives on this
// device — there is no server-side profile in v1, by design.

import type { Collection, DiscoveryProfile, NotificationPrefs, Prefs, SavedPlace } from '../types';
import type { AiMode } from '../types';

const KEYS = {
  profile: 'lexo:profile',
  saved: 'lexo:saved',
  collections: 'lexo:collections',
  prefs: 'lexo:prefs',
  history: 'lexo:history',
  chat: 'lexo:chat',
  aiCache: 'lexo:ai-cache',
} as const;

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or private mode — Lexo keeps working for this session.
  }
}

/* ── Profile ─────────────────────────────────────────────────────────── */

export const EMPTY_PROFILE: DiscoveryProfile = {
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
  createdAt: 0,
  updatedAt: 0,
};

export function loadProfile(): DiscoveryProfile {
  return { ...EMPTY_PROFILE, ...read<Partial<DiscoveryProfile>>(KEYS.profile, {}) };
}
export function saveProfile(p: DiscoveryProfile) {
  write(KEYS.profile, { ...p, updatedAt: Date.now() });
}
export function clearProfile() {
  localStorage.removeItem(KEYS.profile);
}

/* ── Saved places & collections ──────────────────────────────────────── */

export function loadSaved(): SavedPlace[] {
  return read<SavedPlace[]>(KEYS.saved, []);
}
export function saveSaved(list: SavedPlace[]) {
  write(KEYS.saved, list);
}
export function toggleSavedPlace(id: string): SavedPlace[] {
  const list = loadSaved();
  const i = list.findIndex((s) => s.id === id);
  if (i >= 0) list.splice(i, 1);
  else list.push({ id, savedAt: Date.now(), collectionIds: [] });
  saveSaved(list);
  return list;
}

export function loadCollections(): Collection[] {
  return read<Collection[]>(KEYS.collections, []);
}
export function saveCollections(list: Collection[]) {
  write(KEYS.collections, list);
}

/* ── Prefs ───────────────────────────────────────────────────────────── */

export const DEFAULT_NOTIFICATIONS: NotificationPrefs = {
  enabled: true,
  nudgesToday: '',
  frequency: 'good-stuff',
  quietStart: '21:00',
  quietEnd: '07:30',
  drivingMode: false,
};

export const DEFAULT_PREFS: Prefs = {
  areaId: 'vi',
  aiMode: 'auto',
  locationUsed: 'none',
  deviceCoords: null,
  dismissedIds: [],
  notifications: DEFAULT_NOTIFICATIONS,
};

export function loadPrefs(): Prefs {
  const p = read<Partial<Prefs>>(KEYS.prefs, {});
  return {
    ...DEFAULT_PREFS,
    ...p,
    notifications: { ...DEFAULT_NOTIFICATIONS, ...(p.notifications ?? {}) },
  };
}
export function savePrefs(p: Prefs) {
  write(KEYS.prefs, p);
}

/* ── History ─────────────────────────────────────────────────────────── */

export interface HistoryEntry {
  id: string;
  at: number;
}
export function loadHistory(): HistoryEntry[] {
  return read<HistoryEntry[]>(KEYS.history, []);
}
export function recordVisit(id: string) {
  const h = loadHistory().filter((e) => e.id !== id);
  h.unshift({ id, at: Date.now() });
  write(KEYS.history, h.slice(0, 40));
}
export function clearHistory() {
  localStorage.removeItem(KEYS.history);
}

/* ── Dismissed recommendations ────────────────────────────────────────── */

export function dismissPlace(id: string): string[] {
  const prefs = loadPrefs();
  if (!prefs.dismissedIds.includes(id)) prefs.dismissedIds = [id, ...prefs.dismissedIds].slice(0, 100);
  savePrefs(prefs);
  return prefs.dismissedIds;
}

/* ── AI response cache (session-friendly, short TTL) ──────────────────── */

interface CacheEntry {
  v: string;
  ts: number;
}
export function aiCacheGet(key: string, ttlMs: number): string | null {
  const all = read<Record<string, CacheEntry>>(KEYS.aiCache, {});
  const hit = all[key];
  if (hit && Date.now() - hit.ts < ttlMs) return hit.v;
  return null;
}
export function aiCacheSet(key: string, v: string) {
  const all = read<Record<string, CacheEntry>>(KEYS.aiCache, {});
  all[key] = { v, ts: Date.now() };
  // Trim expired, keep small
  const now = Date.now();
  for (const k of Object.keys(all)) if (now - all[k].ts > 86_400_000) delete all[k];
  write(KEYS.aiCache, all);
}

/* ── Chat (last N turns, for continuity) ───────────────────────────────── */

export function loadChat(): import('../types').ChatMessage[] {
  return read<import('../types').ChatMessage[]>(KEYS.chat, []);
}
export function saveChat(messages: import('../types').ChatMessage[]) {
  write(KEYS.chat, messages.slice(-30));
}

/* ── Full reset ───────────────────────────────────────────────────────── */

export function nukeAll() {
  Object.values(KEYS).forEach((k) => localStorage.removeItem(k));
}

export function aiModeLabel(m: AiMode): string {
  if (m === 'auto') return 'Auto · on-device first';
  if (m === 'on_device') return 'On-device only';
  return 'Cloud only';
}
