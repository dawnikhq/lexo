import type { ReactNode } from 'react';
import { useApp, type Tab } from '../state/AppContext';

/* Figma rebuild — "03 · Home" bottom bar anatomy:
   flat cream bar, hairline top border, ink for the active tab with a small
   tangerine dot, raised ink orb for Map (Lexo's signature, kept in ink). */
export const TABS: { id: Tab; label: string; icon: (active: boolean) => ReactNode }[] = [
  {
    id: 'home', label: 'Home',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="22" height="22" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M4 11.5 12 4l8 7.5" /><path d="M6.5 10v9.5h11V10" />
      </svg>
    ),
  },
  {
    id: 'explore', label: 'Explore',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="22" height="22" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" />
      </svg>
    ),
  },
  {
    id: 'map', label: 'Map',
    icon: (_a) => (
      <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 4 3.5 6.5v13L9 16.5l6 2.5 5.5-2v-13L15 7 9 4z" /><path d="M9 4v12.5M15 7v12" />
      </svg>
    ),
  },
  {
    id: 'saved', label: 'Saved',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="22" height="22" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
        <path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" />
      </svg>
    ),
  },
  {
    id: 'profile', label: 'Profile',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="22" height="22" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8.2" r="3.6" /><path d="M5 20c1.4-3.6 4-5.3 7-5.3s5.6 1.7 7 5.3" />
      </svg>
    ),
  },
];

export default function BottomNav() {
  const { tab, goTab } = useApp();
  return (
    <nav
      aria-label="Primary"
      className="relative z-30 shrink-0 border-t border-ink/8 bg-paper/95 pb-[max(0.4rem,env(safe-area-inset-bottom))] pt-1 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5">
        {TABS.map((t) => {
          const active = tab === t.id;
          // Centre tab (Map) rides in the raised ink-orb — Figma frame 07 energy.
          if (t.id === 'map') {
            return (
              <button
                key={t.id}
                onClick={() => goTab(t.id)}
                aria-current={active ? 'page' : undefined}
                aria-label="Map"
                className="group relative flex flex-col items-center justify-end rounded-2xl px-2 pb-1.5"
              >
                <span
                  className={`absolute -top-6 grid h-14 w-14 place-items-center rounded-full ring-4 ring-paper transition-all duration-200 ${
                    active
                      ? 'scale-110 bg-ink text-honey shadow-[0_14px_28px_-10px_rgba(35,61,50,0.65)]'
                      : 'bg-ink text-honey/90 shadow-[0_12px_24px_-10px_rgba(35,61,50,0.55)] group-hover:scale-105'
                  }`}
                >
                  {t.icon(active)}
                </span>
                <span className={`mt-7 text-[9.5px] font-bold uppercase tracking-[0.14em] transition-colors ${active ? 'text-ink' : 'text-ink/35 group-hover:text-ink/60'}`}>
                  {t.label}
                </span>
                <span aria-hidden className={`mt-0.5 h-1 w-1 rounded-full transition-opacity ${active ? 'bg-tangerine opacity-100' : 'opacity-0'}`} />
              </button>
            );
          }
          return (
            <button
              key={t.id}
              onClick={() => goTab(t.id)}
              aria-current={active ? 'page' : undefined}
              className="group flex flex-col items-center gap-0.5 rounded-2xl px-2 pb-1.5 pt-2"
            >
              <span className={`transition-all duration-200 ${active ? 'scale-110 text-ink' : 'text-ink/30 group-hover:text-ink/60'}`}>
                {t.icon(active)}
              </span>
              <span className={`text-[9.5px] font-bold uppercase tracking-[0.14em] transition-colors ${active ? 'text-ink' : 'text-ink/35 group-hover:text-ink/60'}`}>
                {t.label}
              </span>
              <span aria-hidden className={`h-1 w-1 rounded-full transition-opacity ${active ? 'bg-tangerine opacity-100' : 'opacity-0'}`} />
            </button>
          );
        })}
      </div>
    </nav>
  );
}
