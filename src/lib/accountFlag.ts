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
