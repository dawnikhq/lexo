import type { MouseEvent } from 'react';
import { navigate, type Route } from '../lib/router';

const OSM_NOTE = '© OpenFreeMap · © OpenMapTiles · © OpenStreetMap contributors · Open Database License';

export function SiteHeader() {
  const link = (label: string, href: string) => (
    <a key={href} href={href} className="tap rounded-xl px-3 py-2 text-[11px] font-bold text-ink-soft transition-colors hover:text-ink">
      {label}
    </a>
  );
  return (
    <header className="shrink-0 border-b border-ink/5 bg-paper/95 backdrop-blur">
      <div className="mx-auto flex h-[68px] max-w-[1400px] items-center justify-between gap-4 px-6 lg:px-12">
        <a href="/" onClick={(e) => { e.preventDefault(); navigate('/'); }} className="flex items-baseline gap-4" aria-label="Lexo — home">
          <span className="font-display text-[28px] font-extrabold lowercase leading-none tracking-[-0.035em] text-ink">lexo</span>
          <span className="hidden text-[7px] font-bold uppercase tracking-[0.3em] text-ink-soft sm:inline">A companion<br />for the curious</span>
        </a>
        <nav className="flex items-center gap-1" aria-label="Website">
          {link('How it works', '/#how')}
          {link('FAQ', '/#faq')}
          {link('Privacy', '/privacy')}
          <button onClick={() => navigate('/signin')} className="tap ml-1 h-11 rounded-2xl bg-figma-sage px-5 text-[12px] font-bold text-ink transition-transform hover:-translate-y-0.5">
            Sign in
          </button>
        </nav>
      </div>
    </header>
  );
}

export function SiteFooter() {
  const go = (to: Route) => (e: MouseEvent<HTMLAnchorElement>) => { e.preventDefault(); navigate(to); };
  return (
    <footer className="border-t border-ink/8 bg-paper">
      <div className="mx-auto grid max-w-[1400px] gap-8 px-6 py-10 md:grid-cols-4 lg:px-12">
        <div>
          <span className="font-display text-[22px] font-extrabold lowercase tracking-[-0.035em] text-ink">lexo</span>
          <p className="mt-2 max-w-[36ch] text-[11px] font-medium leading-snug text-ink-soft">Places worth finding. Stories worth hearing. A more human way to experience the world.</p>
        </div>
        <nav aria-label="Product">
          <p className="text-[8px] font-bold uppercase tracking-[0.24em] text-ink-soft">Product</p>
          <ul className="mt-2 space-y-1.5 text-[11px] font-semibold text-ink">
            <li><a href="/app" onClick={go('/app')} className="hover:text-ink-soft">Open the app</a></li>
            <li><a href="/privacy" onClick={go('/privacy')} className="hover:text-ink-soft">Privacy</a></li>
            <li><a href="/terms" onClick={go('/terms')} className="hover:text-ink-soft">Terms of use</a></li>
          </ul>
        </nav>
        <nav aria-label="Open data">
          <p className="text-[8px] font-bold uppercase tracking-[0.24em] text-ink-soft">Open data</p>
          <ul className="mt-2 space-y-1.5 text-[11px] font-semibold text-ink">
            <li><a href="https://www.openstreetmap.org" target="_blank" rel="noreferrer" className="hover:text-ink-soft">OpenStreetMap · live places</a></li>
            <li><a href="https://openfreemap.org" target="_blank" rel="noreferrer" className="hover:text-ink-soft">OpenFreeMap · OpenStreetMap tiles</a></li>
            <li><a href="https://www.google.com/maps" target="_blank" rel="noreferrer" className="hover:text-ink-soft">Google · embedded directions</a></li>
            <li><a href="https://en.wikipedia.org" target="_blank" rel="noreferrer" className="hover:text-ink-soft">Wikipedia · story links</a></li>
            <li><a href="https://open-meteo.com" target="_blank" rel="noreferrer" className="hover:text-ink-soft">Open-Meteo · live weather</a></li>
          </ul>
        </nav>
        <div>
          <p className="text-[8px] font-bold uppercase tracking-[0.24em] text-ink-soft">Source</p>
          <ul className="mt-2 space-y-1.5 text-[11px] font-semibold text-ink">
            <li><a href="https://github.com/dawnikhq/lexo" target="_blank" rel="noreferrer" className="hover:text-ink-soft">github.com/dawnikhq/lexo</a></li>
          </ul>
          <p className="mt-3 text-[9px] font-medium leading-snug text-ink-soft">{OSM_NOTE}</p>
        </div>
      </div>
      <div className="border-t border-ink/5">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-2 px-6 py-3 lg:px-12">
          <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft/70">© 2026 Lexo</p>
          <p className="text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft/70">A more human way to experience the world.</p>
        </div>
      </div>
    </footer>
  );
}
