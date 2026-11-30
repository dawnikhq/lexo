// Tiny hand-rolled routing for a static SPA — no dependency.
//   /         marketing website (home)
//   /signin   stand-alone sign-in (returning accounts)
//   /app      the app itself (onboarding / shell)
//   /privacy  privacy notice          /terms  terms of use
// Anything unknown falls back to '/'. Vercel rewrites everything to
// index.html; static files are served first.
import { useEffect, useState } from 'react';

export type Route = '/' | '/signin' | '/app' | '/privacy' | '/terms';

export const parseRoute = (path: string): Route => {
  if (path.startsWith('/signin')) return '/signin';
  if (path.startsWith('/app')) return '/app';
  if (path.startsWith('/privacy')) return '/privacy';
  if (path.startsWith('/terms')) return '/terms';
  return '/';
};

export const navigate = (to: Route) => {
  const current = parseRoute(window.location.pathname);
  if (current === to && window.location.pathname === to) return;
  window.history.pushState({}, '', to);
  window.dispatchEvent(new PopStateEvent('popstate', { state: {} }));
  window.scrollTo(0, 0);
};

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.pathname));
  useEffect(() => {
    const onChange = () => setRoute(parseRoute(window.location.pathname));
    window.addEventListener('popstate', onChange);
    return () => window.removeEventListener('popstate', onChange);
  }, []);
  return route;
}
