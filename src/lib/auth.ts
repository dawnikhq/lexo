// Firebase Authentication — env-gated. Without config the app runs in demo
// mode (accounts live only in this browser) and every function here no-ops
// gracefully, so the product never breaks.

import { isFirebaseConfigured, getFirebaseApp } from './firebase';
import { markHasAccountOnDevice } from './accountFlag';
import type { User } from 'firebase/auth';

export interface AuthUser {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export const authConfigured = isFirebaseConfigured;

function toAuthUser(u: User): AuthUser {
  return { uid: u.uid, email: u.email, displayName: u.displayName };
}

async function auth() {
  const app = getFirebaseApp();
  if (!app) throw new Error('Firebase is not configured');
  const { getAuth, setPersistence, browserLocalPersistence } = await import('firebase/auth');
  const a = getAuth(app);
  // Keep the session on this device until the person explicitly signs out —
  // localStorage-backed, survives browser restarts and token refreshes.
  try { await setPersistence(a, browserLocalPersistence); } catch { /* default persistence still applies */ }
  return a;
}

/** Subscribe to auth state. Returns an unsubscribe function. No-ops when unconfigured. */
export function onAuthUser(cb: (user: AuthUser | null) => void): () => void {
  if (!isFirebaseConfigured) {
    cb(null);
    return () => {};
  }
  let unsub: (() => void) | null = null;
  let cancelled = false;
  void (async () => {
    try {
      const { onAuthStateChanged } = await import('firebase/auth');
      const a = await auth(); // also pins browserLocalPersistence before any sign-in
      if (cancelled) return;
      unsub = onAuthStateChanged(a, (u) => {
        if (u) markHasAccountOnDevice(); // restored session — migrates pre-existing users
        cb(u ? toAuthUser(u) : null);
      });
    } catch {
      cb(null);
    }
  })();
  return () => {
    cancelled = true;
    unsub?.();
  };
}

export async function signUpWithEmail(name: string, email: string, password: string): Promise<AuthUser> {
  const a = await auth();
  const { createUserWithEmailAndPassword, updateProfile } = await import('firebase/auth');
  const cred = await createUserWithEmailAndPassword(a, email.trim(), password);
  if (name.trim()) await updateProfile(cred.user, { displayName: name.trim() });
  markHasAccountOnDevice();
  return toAuthUser(cred.user);
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUser> {
  const a = await auth();
  const { signInWithEmailAndPassword } = await import('firebase/auth');
  const cred = await signInWithEmailAndPassword(a, email.trim(), password);
  markHasAccountOnDevice();
  return toAuthUser(cred.user);
}

export async function signInWithApple(): Promise<AuthUser> {
  const a = await auth();
  const { OAuthProvider, signInWithPopup } = await import('firebase/auth');
  const provider = new OAuthProvider('apple.com');
  provider.addScope('email');
  provider.addScope('name');
  const cred = await signInWithPopup(a, provider);
  markHasAccountOnDevice();
  return toAuthUser(cred.user);
}

export async function signInWithGoogle(): Promise<AuthUser> {
  const a = await auth();
  const { signInWithPopup, GoogleAuthProvider } = await import('firebase/auth');
  const cred = await signInWithPopup(a, new GoogleAuthProvider());
  markHasAccountOnDevice();
  return toAuthUser(cred.user);
}

export async function signOutUser(): Promise<void> {
  if (!isFirebaseConfigured) return;
  const a = await auth();
  const { signOut } = await import('firebase/auth');
  await signOut(a);
}

export function authErrorMessage(err: unknown): string {
  const code = (err as { code?: string } | null)?.code ?? '';
  if (code.includes('email-already-in-use')) return 'That email already has a Lexo account — try signing in instead.';
  if (code.includes('invalid-email')) return 'That doesn’t look like a valid email address.';
  if (code.includes('weak-password')) return 'Password’s a little weak — give me at least 6 characters.';
  if (code.includes('wrong-password') || code.includes('invalid-credential')) return 'Email or password doesn’t match what I have.';
  if (code.includes('user-not-found')) return 'No account under that email yet.';
  if (code.includes('too-many-requests')) return 'Too many tries — take a breather and come back in a minute.';
  if (code.includes('network')) return 'Network’s gone quiet. Check your connection and try again.';
  if (code.includes('operation-not-allowed')) return 'That sign-in method isn’t configured for this build yet — use Google or email, or connect it in Firebase.';
  if (code.includes('user-cancelled') || code.includes('popup-closed') || code.includes('cancelled-popup')) return 'No rush — the sign-in window closed before we finished.';
  return 'Something went wrong on my end. Try again?';
}
