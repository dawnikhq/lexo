import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './state/AppContext';
import Onboarding from './screens/Onboarding';
import Home from './screens/Home';
import Explore from './screens/Explore';
import Saved from './screens/Saved';
import Profile from './screens/Profile';
import PlaceDetail from './screens/PlaceDetail';
import Journey from './screens/Journey';
import Notifications from './screens/Notifications';
import ChatSheet from './screens/ChatSheet';
import BottomNav from './components/BottomNav';
import Sidebar from './components/Sidebar';
import DesktopTopBar from './components/DesktopTopBar';
import TripBanner from './components/TripBanner';
import CoPilotSheet from './components/CoPilotSheet';
import FieldNote from './screens/FieldNote';
import Landing from './screens/Landing';
import SignIn from './screens/SignIn';
import Privacy from './screens/Privacy';
import Terms from './screens/Terms';
import { useRoute, navigate } from './lib/router';
import { isFirebaseConfigured } from './lib/firebase';
import { hasAccountOnDevice } from './lib/accountFlag';

function useOnline(): boolean {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);
  return online;
}

const NavMode = lazy(() => import('./components/NavMode'));
const MapScreen = lazy(() => import('./screens/MapScreen'));

function SessionGate() {
  return (
    <div className="grid h-full w-full place-items-center bg-paper">
      <div className="flex flex-col items-center gap-3">
        <span className="font-display text-[26px] font-extrabold lowercase tracking-[-0.035em] text-ink">lexo</span>
        <span className="h-6 w-6 animate-spin rounded-full border-2 border-ink/15 border-t-ink" aria-hidden />
        <p className="text-[9px] font-extrabold uppercase tracking-[0.26em] text-ink-soft">Checking your session…</p>
      </div>
    </div>
  );
}

function Shell() {
  const { onboarded, tab, overlays, chatOpen, openChat, activeTrip, authUser, authResolved } = useApp();
  // The route IS the state: / is the website, /app is the app (uber.com-style).
  const route = useRoute();
  // Signing out of the app hands you back the website.
  const wasSignedIn = useRef(Boolean(authUser));
  useEffect(() => {
    const signedIn = Boolean(authUser);
    if (route === '/app' && wasSignedIn.current && !signedIn) navigate('/');
    wasSignedIn.current = signedIn;
  }, [authUser, route]);
  const online = useOnline();

  // Signed out (or session unknown) + an account exists on this device → the app
  // waits behind the sign-in page. Brand-new visitors (no account yet) are the only
  // ones allowed straight into onboarding.
  const mustSignIn = route === '/app' && authResolved && !authUser && hasAccountOnDevice();
  useEffect(() => {
    if (mustSignIn) navigate('/signin');
  }, [mustSignIn]);

  if (route === '/') {
    return <Landing />;
  }
  if (route === '/signin') {
    return <SignIn />;
  }
  if (route === '/privacy') {
    return <Privacy />;
  }
  if (route === '/terms') {
    return <Terms />;
  }

  if (route === '/app' && !authResolved) {
    // Firebase hasn't told us yet whether a persisted session exists — hold here,
    // never flash the app to a signed-out visitor.
    return <SessionGate />;
  }
  if (mustSignIn) {
    return <SessionGate />; // the redirect fires from the effect above
  }

  if (!onboarded) {
    return (
      <div className="app-shell onboard-shell">
        <Onboarding />
      </div>
    );
  }

  return (
    <div className="app-shell">
      <Sidebar />

      <div className="app-main">
        <DesktopTopBar />
        {!online && isFirebaseConfigured && (
          <div className="z-20 flex shrink-0 items-center justify-center gap-2 bg-tangerine px-4 py-1 text-[9px] font-extrabold uppercase tracking-[0.18em] text-honey">
            You’re offline — Lexo still works 🔒
          </div>
        )}

        <TripBanner />

        {/* Tab content + overlay stack share this positioning context */}
        <div className="relative min-h-0 flex-1">
          <div key={tab} className="anim-fade-in absolute inset-0">
            {tab === 'home' && <Home />}
            {tab === 'explore' && <Explore />}
            {tab === 'map' && (
              <Suspense fallback={<div className="grid h-full w-full place-items-center bg-parchment text-[10px] font-extrabold uppercase tracking-[0.24em] text-ink-soft">Loading the map…</div>}>
                <MapScreen />
              </Suspense>
            )}
            {tab === 'saved' && <Saved />}
            {tab === 'profile' && <Profile />}
          </div>

          {/* Overlay stack: place → journey / notifications / field note */}
          {overlays.map((overlay, i) => {
            const style = { zIndex: 46 + i };
            if (overlay.kind === 'place') {
              return (
                <div key={`place-${overlay.id}-${i}`} className="anim-slide-up absolute inset-0 bg-paper" style={style}>
                  <PlaceDetail placeId={overlay.id} />
                </div>
              );
            }
            if (overlay.kind === 'journey') {
              return (
                <div key={`journey-${overlay.destId}-${i}`} className="anim-slide-up absolute inset-0 bg-paper" style={style}>
                  <Journey destId={overlay.destId} />
                </div>
              );
            }
            if (overlay.kind === 'fieldnote') {
              return (
                <div key={`fieldnote-${overlay.placeId}-${i}`} className="anim-slide-up absolute inset-0 z-[60] bg-sage-950/60 backdrop-blur-sm md:flex md:items-center md:justify-center" style={style}>
                  <FieldNote placeId={overlay.placeId} />
                </div>
              );
            }
            return (
              <div key={`notifications-${i}`} className="anim-slide-up absolute inset-0 bg-paper" style={style}>
                <Notifications />
              </div>
            );
          })}
        </div>

        <BottomNav />

        {/* Full-screen turn-by-turn (covers tabs + bottom nav; chunk loads on first trip) */}
        {activeTrip && (
          <Suspense fallback={null}>
            <NavMode />
          </Suspense>
        )}

        {/* Floating Lexo button — the assistant is never more than one tap away */}
        {!chatOpen && (
          <button
            onClick={() => openChat(null)}
            aria-label="Talk to Lexo"
            className="tap absolute bottom-[86px] right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-tangerine text-honey shadow-[0_14px_32px_-8px_rgba(35,61,50,0.7)] md:bottom-7 md:right-7"
          >
          <span aria-hidden className="ping-ring absolute inline-flex h-full w-full rounded-full bg-tangerine/60" />
          <svg aria-hidden viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="relative">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 6 8.38 8.38 0 0 1-3.8-.9L3 21l1.6-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 6-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </button>
        )}

        {/* Trip co-pilot (riding companion) */}
        <CoPilotSheet />

        {/* Conversational layer (docked inside the content column) */}
        <ChatSheet />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppProvider>
      <Shell />
    </AppProvider>
  );
}
