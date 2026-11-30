/**
 * Script loader for the Maps JavaScript API — loads the CDN bundle exactly once,
 * shares the promise across callers, and rejects (never hangs) when the
 * network or Google refuses the request.
 */

declare global {
  interface Window {
    google?: typeof google;
    gm_authFailure?: () => void;
  }
}

let loading: Promise<void> | null = null;

export function loadGoogleMapsJs(key: string): Promise<void> {
  if (typeof window !== 'undefined' && window.google?.maps) return Promise.resolve();
  if (loading) return loading;

  loading = new Promise<void>((resolve, reject) => {
    const fail = (err: Error) => {
      window.clearTimeout(timer);
      loading = null;
      reject(err);
    };
    // Hard timeout — a blocked/stalled CDN must fail into the Embed fallback, not spin
    const timer = window.setTimeout(() => fail(new Error('Google Maps JS timed out')), 8000);
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(key)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.onload = () => { window.clearTimeout(timer); resolve(); };
    script.onerror = () => fail(new Error('Google Maps JS failed to load'));
    document.head.appendChild(script);
  });
  return loading;
}
