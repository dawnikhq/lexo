// Firebase wiring. Absent configuration → Lexo runs in demo mode with its
// curated, offline-first brain (the UI shows "Offline Lexo" badges).
// App Check activates automatically when a reCAPTCHA Enterprise (Fraud Defense) site key is set.

import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider, type AppCheck } from 'firebase/app-check';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? '',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId,
);

// Default: gemini-3.8-flash — the stable successor Firebase names in its
// Nov 2026 migration guidance (no shutdown date, free tier on the Gemini
// Developer API, no Blaze needed). gemini-2.5-flash is retired; 3.7-flash is
// routed to 3.8-flash on the Developer API anyway — pin the destination.
export const CLOUD_MODEL = (import.meta.env.VITE_FIREBASE_CLOUD_MODEL as string | undefined) || 'gemini-3.8-flash';

let app: FirebaseApp | null = null;
let appCheck: AppCheck | null = null;
let appCheckAttempted = false;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (!app) app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  return app;
}

/** App Check — required for the hackathon; activates only when the key exists. */
export function ensureAppCheck(firebaseApp: FirebaseApp): AppCheck | null {
  if (appCheckAttempted) return appCheck;
  appCheckAttempted = true;
  const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY as string | undefined;
  if (!siteKey) return null;
  try {
    appCheck = initializeAppCheck(firebaseApp, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    appCheck = null; // Never let App Check break first-run experience.
  }
  return appCheck;
}
