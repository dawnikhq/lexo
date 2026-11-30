import type { ReactNode } from 'react';
import { useApp, type Tab } from '../state/AppContext';

/* Aspen bottom bar (frames 03 · 04 · 07 · 08 · 09): flat paper bar,
   hairline top border, 5 flat tabs. Active = white glyph inside an ink
   pill with bold ink label; inactive = grey glyph + grey label.
   A home-indicator bar sits underneath, like the frames. */
export const TABS: { id: Tab; label: string; icon: (active: boolean) => ReactNode }[] = [
  {
    id: 'home', label: 'Home',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="21" height="21" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
        <path d="M4.5 11.5 12 4.5l7.5 7" /><path d="M7 10.5V20h10v-9.5" />
      </svg>
    ),
  },
  {
    id: 'explore', label: 'Explore',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="21" height="21" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="11" cy="11" r="6.6" /><path d="m20 20-3.4-3.4" />
      </svg>
    ),
  },
  {
    id: 'map', label: 'Map',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="21" height="21" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 4 4 6.2v13.3L9 17.3l6 2.2 5-2.2V4L15 6.2 9 4z" /><path d="M9 4v13.3M15 6.2v13.3" />
      </svg>
    ),
  },
  {
    id: 'saved', label: 'Saved',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="21" height="21" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" strokeLinecap="round">
        <path d="M6.5 4.5h11a.8.8 0 0 1 .8.8v15l-6.3-4.1L5.7 20.3V5.3a.8.8 0 0 1 .8-.8z" />
      </svg>
    ),
  },
  {
    id: 'profile', label: 'Profile',
    icon: (a) => (
      <svg viewBox="0 0 24 24" width="21" height="21" fill={a ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8.3" r="3.5" /><path d="M5.2 20c1.3-3.6 3.9-5.4 6.8-5.4s5.5 1.8 6.8 5.4" />
      </svg>
    ),
  },
];

export default function BottomNav() {
  const { tab, goTab } = useApp();
  return (
    <nav
      aria-label="Primary"
      className="relative z-30 shrink-0 border-t border-ink/8 bg-paper/95 backdrop-blur-md md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-5 pb-0 pt-1">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => goTab(t.id)}
              aria-current={active ? 'page' : undefined}
              aria-label={t.label}
              className="group flex flex-col items-center gap-[5px] px-1 pb-1.5 pt-1.5"
            >
              <span
                className={`grid h-8 min-w-[52px] place-items-center rounded-full px-3.5 transition-all duration-200 ${
                  active ? 'bg-ink text-paper' : 'text-ink/40 group-hover:text-ink/70'
                }`}
              >
                {t.icon(active)}
              </span>
              <span className={`text-[9.5px] font-bold leading-none tracking-[0.02em] transition-colors ${active ? 'text-ink' : 'text-ink/40 group-hover:text-ink/70'}`}>
                {t.label}
              </span>
            </button>
          );
        })}
      </div>
      {/* Home indicator — like the frames */}
      <div aria-hidden className="mx-auto mb-[max(0.3rem,env(safe-area-inset-bottom))] h-[5px] w-32 rounded-full bg-ink" />
    </nav>
  );
}
