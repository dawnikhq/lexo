// "This device has a Lexo account" memory. Set on every successful sign-in or
// sign-up (Firebase or demo), migrated on any restored session, and NEVER
// cleared by signing out — a logged-out user who already had an account must
// sign in again before entering the app.

const KEY = 'lexo.hasAccount';
const LEGACY_CREDENTIAL = 'lexo:credential';

export function markHasAccountOnDevice(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, '1');
  } catch { /* private mode — gate degrades to onboarding-only access */ }
}

export function hasAccountOnDevice(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    if (localStorage.getItem(KEY) === '1') return true;
    // Back-compat: demo accounts created before this flag existed.
    return Boolean(localStorage.getItem(LEGACY_CREDENTIAL));
  } catch {
    return false;
  }
}

const PENDING_ENTER = 'lexo.pendingEnter';

/** Onboarding finished and the user was handed to /signin — entering the app
 *  should complete onboarding (not bounce them back into the questions). */
export function markPendingEnter(): void {
  try {
    if (typeof localStorage !== 'undefined') localStorage.setItem(PENDING_ENTER, '1');
  } catch { /* private mode — degrades to plain sign-in flow */ }
}

export function hasPendingEnter(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(PENDING_ENTER) === '1';
  } catch {
    return false;
  }
}

export function takePendingEnter(): boolean {
  try {
    if (typeof localStorage === 'undefined') return false;
    const pending = localStorage.getItem(PENDING_ENTER) === '1';
    localStorage.removeItem(PENDING_ENTER);
    return pending;
  } catch {
    return false;
  }
}
