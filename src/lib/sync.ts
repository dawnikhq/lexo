// Cloud sync — mirrors the local (offline-first) store to Firestore when
// Firebase is configured AND a user is signed in. Without those two things,
// every function here is a no-op and Lexo stays fully on-device.
//
// Data model (see docs/firebase-setup.md):
//   users/{uid}                  { profile, prefs, updatedAt }
//   users/{uid}/saved/{placeId}  { savedAt, collectionIds }
//   users/{uid}/collections/{id} { name, createdAt }
//   fieldNotes/{noteId}          { uid, placeId, text, tags, photoURL, aiVerdict, points, createdAt }

import { isFirebaseConfigured, getFirebaseApp } from './firebase';
import { loadProfile, loadPrefs, loadSaved, loadCollections, loadNotes, saveProfile, savePrefs, saveSaved, saveCollections } from './storage';
import type { DiscoveryProfile, Prefs } from '../types';

async function db() {
  const app = getFirebaseApp();
  if (!app) throw new Error('Firebase is not configured');
  const { getFirestore } = await import('firebase/firestore');
  return getFirestore(app);
}

export interface SyncResult {
  status: 'synced' | 'pulled' | 'pushed' | 'skipped' | 'failed';
  detail?: string;
}

export async function syncOnSignIn(uid: string): Promise<SyncResult> {
  if (!isFirebaseConfigured) return { status: 'skipped' };
  try {
    const { doc, getDoc, collection, getDocs } = await import('firebase/firestore');
    const fs = await db();
    const userRef = doc(fs, 'users', uid);
    const snap = await getDoc(userRef);
    const localProfile = loadProfile();
    const localHasData = localProfile.onboardingCompleted || localProfile.attention.length > 0 || localProfile.createdAt > 0;

    if (snap.exists() && !localHasData) {
      // Fresh device, rich cloud: pull everything down.
      const remote = snap.data() as { profile?: DiscoveryProfile; prefs?: Prefs };
      if (remote.profile) saveProfile(remote.profile);
      if (remote.prefs) savePrefs(remote.prefs);
      const savedSnap = await getDocs(collection(fs, 'users', uid, 'saved'));
      saveSaved(savedSnap.docs.map((d) => ({ id: d.id, ...(d.data() as { savedAt: number; collectionIds: string[] }) })));
      const colSnap = await getDocs(collection(fs, 'users', uid, 'collections'));
      saveCollections(colSnap.docs.map((d) => ({ id: d.id, ...(d.data() as { name: string; createdAt: number }) })));
      return { status: 'pulled' };
    }
    // Local is the source of truth right now: push it up.
    await pushAll(uid);
    return { status: 'pushed' };
  } catch (err) {
    return { status: 'failed', detail: (err as Error).message };
  }
}

export async function pushAll(uid: string): Promise<SyncResult> {
  if (!isFirebaseConfigured) return { status: 'skipped' };
  try {
    const { doc, setDoc, writeBatch } = await import('firebase/firestore');
    const fs = await db();
    await setDoc(doc(fs, 'users', uid), {
      profile: loadProfile(),
      prefs: loadPrefs(),
      updatedAt: Date.now(),
    });
    const batch = writeBatch(fs);
    for (const s of loadSaved()) {
      batch.set(doc(fs, 'users', uid, 'saved', s.id), { savedAt: s.savedAt, collectionIds: s.collectionIds });
    }
    for (const c of loadCollections()) {
      batch.set(doc(fs, 'users', uid, 'collections', c.id), { name: c.name, createdAt: c.createdAt });
    }
    await batch.commit();
    return { status: 'pushed' };
  } catch (err) {
    return { status: 'failed', detail: (err as Error).message };
  }
}

/** Push a single field note (best effort; note stays local either way). */
export async function pushFieldNote(uid: string, note: { id: string; placeId: string; text: string; tags: string[]; aiVerdict?: string; points: number; createdAt: number; photoURL?: string; rating?: number; recommend?: 'yes' | 'maybe' | 'no' }): Promise<boolean> {
  if (!isFirebaseConfigured) return false;
  try {
    const { doc, setDoc } = await import('firebase/firestore');
    const fs = await db();
    await setDoc(doc(fs, 'fieldNotes', note.id), {
      uid,
      placeId: note.placeId,
      text: note.text,
      tags: note.tags,
      aiVerdict: note.aiVerdict ?? 'unverified',
      points: note.points,
      createdAt: note.createdAt,
      ...(note.photoURL ? { photoURL: note.photoURL } : {}),
      ...(typeof note.rating === 'number' ? { rating: note.rating } : {}),
      ...(note.recommend ? { recommend: note.recommend } : {}),
    });
    return true;
  } catch {
    return false;
  }
}

/** Upload a note photo to Storage; returns the download URL or null. */
export async function pushNotePhoto(uid: string, noteId: string, dataUrl: string): Promise<string | null> {
  if (!isFirebaseConfigured) return null;
  try {
    const app = getFirebaseApp();
    if (!app) return null;
    const { getStorage, ref, uploadBytes, getDownloadURL } = await import('firebase/storage');
    const storage = getStorage(app);
    const blob = await (await fetch(dataUrl)).blob();
    const r = ref(storage, `notes/${uid}/${noteId}.jpg`);
    await uploadBytes(r, blob, { contentType: 'image/jpeg' });
    return await getDownloadURL(r);
  } catch {
    return null;
  }
}

/** Push every local note (used after sign-in so pre-account notes don't linger locally). */
export async function pushAllNotes(uid: string): Promise<number> {
  if (!isFirebaseConfigured) return 0;
  let n = 0;
  for (const note of loadNotes()) {
    const ok = await pushFieldNote(uid, note);
    if (ok) n += 1;
  }
  return n;
}
