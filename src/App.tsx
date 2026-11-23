import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { AppProvider, useApp } from './state/AppContext';
import Onboarding from './screens/Onboarding';
import Home from './screens/Home';
import Explore from './screens/Explore';
import MapScreen from './screens/MapScreen';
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
import { isFirebaseConfigured } from './lib/firebase';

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

function readEntered(): boolean {
  try { return window.sessionStorage.getItem('lexo:entered') === '1'; } catch { return false; }
}

function Shell() {
  const { onboarded, tab, overlays, chatOpen, openChat, activeTrip, authUser } = useApp();
  // The landing IS the front door (uber.com-style): every fresh visit shows the
  // website; one tap on "Open Lexo / Get started" enters the app for the rest of
  // the session (sessionStorage), so a reload mid-onboarding doesn't bounce you.
  const [entered, setEntered] = useState<boolean>(readEntered);
  // Signing out hands you back the website — like signing out of uber.com.
  const wasSignedIn = useRef(Boolean(authUser));
  useEffect(() => {
    const signedIn = Boolean(authUser);
    if (wasSignedIn.current && !signedIn) {
      try { window.sessionStorage.removeItem('lexo:entered'); } catch { /* private mode */ }
      setEntered(false);
    }
    wasSignedIn.current = signedIn;
  }, [authUser]);
  const enter = useCallback(() => {
    setEntered(true);
    try { window.sessionStorage.setItem('lexo:entered', '1'); } catch { /* private mode */ }
  }, []);
  const online = useOnline();

  if (!entered) {
    return <Landing onGetStarted={enter} />;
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
            {tab === 'map' && <MapScreen />}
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
