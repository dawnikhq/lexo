import { useApp } from '../state/AppContext';
import { TABS } from './BottomNav';
import { isFirebaseConfigured } from '../lib/firebase';
import type { Tab } from '../state/AppContext';

/** Desktop/tablet navigation rail — appears ≥768px, replaces the bottom bar. */
export default function Sidebar() {
  const { tab, goTab, openChat, profile, authUser, signOut, toast } = useApp();
  return (
    <aside
      aria-label="Primary"
      className="relative z-30 hidden h-full w-[232px] shrink-0 flex-col border-r border-sage-900/10 bg-cream md:flex xl:w-[264px]"
    >
      {/* Brand */}
      <div className="flex items-center gap-2 px-5 pb-5 pt-6">
        <div className="grid h-10 w-10 place-items-center rounded-2xl bg-sage-900 font-display text-[20px] font-black text-apricot-soft">L</div>
        <div className="min-w-0">
          <p className="font-display text-[22px] font-black leading-none tracking-tight text-sage-900">LEXO</p>
          <p className="mt-0.5 text-[8px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">A more human way to explore</p>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex flex-col gap-1 px-3">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => goTab(t.id as Tab)}
              aria-current={active ? 'page' : undefined}
              className={`tap flex items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-[13px] font-extrabold transition-colors ${
                active ? 'bg-sage-800 text-honey' : 'text-ink-soft hover:bg-sage-100 hover:text-sage-900'
              }`}
            >
              <span className={active ? 'text-apricot-soft' : 'text-sage-700'}>{t.icon(active)}</span>
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* Talk to Lexo */}
      <div className="mt-6 px-5">
        <button
          onClick={() => openChat(null)}
          className="tap flex w-full items-center gap-2.5 rounded-2xl bg-tangerine px-4 py-3 text-[13px] font-extrabold text-sage-950 shadow-[0_10px_24px_-10px_rgba(226,112,58,0.7)] transition-colors hover:bg-apricot"
        >
          <svg aria-hidden viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 6 8.38 8.38 0 0 1-3.8-.9L3 21l1.6-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 6-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
          </svg>
          Ask Lexo anything
        </button>
        <p className="mt-2 px-1 text-[9px] font-bold leading-relaxed text-ink-soft/80">Hybrid inference — Gemini Nano on-device, Gemini in the cloud. You’ll see which answered.</p>
      </div>

      {/* Footer */}
      <div className="mt-auto border-t border-ink/10 px-5 py-4">
        <p className="truncate text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft/70">
          {authUser?.email ? authUser.email : profile.name ? `Exploring as ${profile.name.split(' ')[0]}` : 'Curious Explorer'}
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <p className="text-[9px] font-semibold text-ink-soft/60">{isFirebaseConfigured ? 'Firebase connected' : 'Demo mode · works offline'}</p>
          {authUser && (
            <button
              onClick={() => { void signOut().then(() => toast('Signed out — your world stays on this device', '👋')); }}
              aria-label="Sign out"
              className="tap flex items-center gap-1.5 rounded-full border border-ink/15 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink-soft transition-colors hover:border-tangerine-deep hover:text-tangerine-deep"
            >
              <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></svg>
              Sign out
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
