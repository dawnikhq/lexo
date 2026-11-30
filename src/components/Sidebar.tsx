import Mascot from './Mascot';
import { useApp } from '../state/AppContext';
import { TABS } from './BottomNav';
import type { Tab } from '../state/AppContext';

/** Desktop navigation rail — Aspen frame anatomy: wordmark + tagline, pill nav,
 *  spark "Ask Lexo" row, sage companion promo. */
export default function Sidebar() {
  const { tab, goTab, openChat } = useApp();

  return (
    <aside
      aria-label="Primary"
      className="relative z-30 hidden h-full w-[248px] shrink-0 flex-col border-r border-ink/8 bg-paper px-4 py-6 md:flex xl:w-[264px]"
    >
      {/* Brand — frame: wordmark + “A COMPANION FOR THE CURIOUS” */}
      <div className="px-2">
        <p className="font-display text-[30px] font-extrabold lowercase leading-none tracking-[-0.035em] text-ink">lexo</p>
        <p className="mt-1.5 text-[7.5px] font-bold uppercase tracking-[0.28em] text-ink-soft">A companion for the curious</p>
      </div>

      {/* Nav — ink pill when active, like the Aspen desktop frames */}
      <nav className="mt-7 flex flex-col gap-1" aria-label="Sections">
        {TABS.map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => goTab(t.id as Tab)}
              aria-current={active ? 'page' : undefined}
              className={`tap flex h-11 items-center gap-3 rounded-2xl px-3.5 text-left text-[13.5px] transition-colors ${
                active ? 'bg-ink font-semibold text-paper' : 'font-medium text-ink hover:bg-figma-sage'
              }`}
            >
              <span className={active ? 'text-paper' : 'text-ink'}>{t.icon(active)}</span>
              {t.label}
            </button>
          );
        })}
      </nav>

      <div className="mx-2 my-4 h-px bg-ink/10" />

      {/* Ask Lexo — spark row, like the frame */}
      <button onClick={() => openChat(null)} className="tap flex h-11 items-center gap-3 rounded-2xl px-3.5 text-left text-[13.5px] font-semibold text-ink transition-colors hover:bg-figma-sage">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
        Ask Lexo
      </button>

      {/* Companion promo — sage card */}
      <div className="mt-auto px-1">
        <div className="rounded-3xl bg-figma-sage p-4">
          <Mascot mood="welcome" size={46} still />
          <p className="mt-2 font-display text-[14px] font-bold leading-snug text-ink">A little curious?</p>
          <p className="mt-0.5 text-[10.5px] font-medium leading-snug text-ink-soft">Tell me what you’re in the mood for. I’ll find a starting point.</p>
          <button onClick={() => openChat(null)} className="tap mt-2 flex w-full items-center justify-between text-[11.5px] font-bold text-ink">
            Let’s have a chat
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
          </button>
        </div>

      </div>
    </aside>
  );
}
