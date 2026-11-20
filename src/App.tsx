import { useEffect, useState } from 'react';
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

function Shell() {
  const { onboarded, tab, overlays, chatOpen, openChat } = useApp();
  const online = useOnline();

  if (!onboarded) {
    return (
      <div className="app-shell">
        <Onboarding />
      </div>
    );
  }

  return (
    <div className="app-shell">
      {!online && isFirebaseConfigured && (
        <div className="z-20 flex shrink-0 items-center justify-center gap-2 bg-tangerine px-4 py-1 text-[9px] font-extrabold uppercase tracking-[0.18em] text-sage-950">
          Offline — Gemini Nano still has your back 🔒
        </div>
      )}

      {/* Tab content */}
      <div key={tab} className="anim-fade-in relative min-h-0 flex-1">
        {tab === 'home' && <Home />}
        {tab === 'explore' && <Explore />}
        {tab === 'map' && <MapScreen />}
        {tab === 'saved' && <Saved />}
        {tab === 'profile' && <Profile />}
      </div>

      <BottomNav />

      {/* Floating Lexo button — the assistant is never more than one tap away */}
      {!chatOpen && (
        <button
          onClick={() => openChat(null)}
          aria-label="Talk to Lexo"
          className="tap absolute bottom-[86px] right-4 z-30 grid h-14 w-14 place-items-center rounded-full bg-tangerine text-sage-950 shadow-[0_14px_32px_-8px_rgba(226,112,58,0.7)]"
        >
          <span aria-hidden className="ping-ring absolute inline-flex h-full w-full rounded-full bg-tangerine/60" />
          <svg aria-hidden viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="relative">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 6 8.38 8.38 0 0 1-3.8-.9L3 21l1.6-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 6-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
        </button>
      )}

      {/* Overlay stack: place → journey */}
      {overlays.map((overlay, i) => {
        const style = { zIndex: 40 + i };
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
        return (
          <div key={`notifications-${i}`} className="anim-slide-up absolute inset-0 bg-paper" style={style}>
            <Notifications />
          </div>
        );
      })}

      {/* Conversational layer */}
      <ChatSheet />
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
