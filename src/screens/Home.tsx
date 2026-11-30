import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { isFirebaseConfigured } from '../lib/firebase';
import LocationSheet from '../components/LocationSheet';
import LiveForYou from '../components/LiveForYou';
import WeatherStrip from '../components/WeatherStrip';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Still up?';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

/**
 * Home — real time or nothing.
 * Every pick Lexo displays here is a live, this-moment find near the anchor
 * (OpenStreetMap via the world-poi service), from across the whole anchored
 * area — popular, quiet and unusual — always
 * labelled unverified. Nothing static, nothing from the other side of the
 * planet.
 */
export default function Home() {
  const app = useApp();
  const { refLabel, usingDeviceLocation, profile } = app;
  const firstName = profile.name.trim().split(/\s+/)[0] || 'Explorer';
  const [locationSheet, setLocationSheet] = useState(false);

  const ask = (seed: string) => { app.setChatSeed(seed); app.openChat(null); };

  const moods = [
    { label: 'A little peace', seed: 'I have an afternoon in mind — somewhere calm and quiet, live, near me.' },
    { label: 'Something beautiful', seed: 'I have an afternoon in mind — something beautiful to see, live, near me.' },
    { label: 'Something to learn', seed: 'I have an afternoon in mind — somewhere with a story to learn, live, near me.' },
    { label: 'Surprise me', seed: 'Surprise me with a live place near me I have not been — somewhere I will actually love.' },
  ];

  return (
    <div className="flex h-full flex-col bg-paper">
      {/* ── Top bar — the “Good morning, Alex” header ── */}
      <header className="shrink-0 px-5 pb-1 pt-4 md:px-8 md:pt-6 lg:hidden">
        <div className="mx-auto w-full max-w-6xl">
          <div className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 font-display text-[30px] font-extrabold lowercase leading-[37px] tracking-[-0.03em] text-ink">
              lexo{!isFirebaseConfigured && <span className="rounded-full border border-apricot/60 bg-apricot-soft/30 px-2 py-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-tangerine-deep">Demo</span>}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                onClick={() => app.openOverlay({ kind: 'notifications' })}
                className="tap relative grid h-10 w-10 place-items-center rounded-full bg-figma-sage text-ink"
                aria-label="Lexo’s nudges and notifications"
              >
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
                {app.prefs.notifications.enabled && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-figma-sage bg-azure" />}
              </button>
            </div>
          </div>
          {/* Location row — azure duotone pin + Inter Medium label */}
          <button
            onClick={() => setLocationSheet(true)}
            className="tap mt-2 flex items-center gap-1.5"
            aria-label="Change location"
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" fill="var(--color-azure)" fillOpacity="0.22" stroke="var(--color-azure)" strokeWidth="1.7" strokeLinejoin="round" />
              <circle cx="12" cy="10" r="2.3" fill="var(--color-azure)" />
            </svg>
            <span className="max-w-[240px] truncate text-[11px] font-medium text-ink-soft">{usingDeviceLocation ? 'Live — your location' : refLabel}</span>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-ink-soft/70" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <p className="mt-3 text-[14px] font-medium text-ink-soft">{greeting()}, {firstName}.</p>
          <h1 className="mt-0.5 font-display text-[29px] font-bold leading-[35px] tracking-[-0.03em] text-ink">
            A little outside.<br />A little unexpected.
          </h1>
        </div>
      </header>

      {/* ── Scrollable content (mobile + tablet) ── */}
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar pb-6 md:mx-auto md:w-full md:max-w-6xl lg:hidden">
        <WeatherStrip />

        {/* Live, right now — real places from across the whole area around you */}
        <LiveForYou limit={8} compact />

        {/* An afternoon mood — straight into a live conversation */}
        <div className="mt-4 px-4 md:px-6">
          <p className="px-1 text-[8.5px] font-bold uppercase tracking-[0.22em] text-ink-soft">In the mood for…</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {moods.map((m) => (
              <button key={m.label} onClick={() => ask(m.seed)} className="tap rounded-2xl border border-ink/10 bg-cream px-4 py-3.5 text-left text-[11.5px] font-bold text-ink shadow-sm transition-colors hover:bg-parchment">{m.label}<span className="mt-0.5 block text-[8px] font-extrabold uppercase tracking-[0.16em] text-azure">Live picks →</span></button>
            ))}
          </div>
        </div>

        {/* Have an afternoon in mind? — full-width ink pill */}
        <div className="mt-4 px-4 md:px-6">
          <button
            onClick={() => ask('I have an afternoon in mind — somewhere lovely, live, from across the whole area around me. What should we do?')}
            className="tap grid w-full grid-cols-[auto_1fr_auto] items-center gap-2 rounded-2xl bg-ink px-5 py-4 font-display text-[14.5px] font-bold text-honey transition-transform hover:-translate-y-0.5"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
            <span className="text-center">Have an afternoon in mind? Ask Lexo — live</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
          </button>
        </div>

        <p className="mt-6 px-6 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft/50">
          {usingDeviceLocation ? 'Live around your position' : `Anchored around ${refLabel}`} · Real-time OpenStreetMap · every pick is a live find from across your whole area · always on-device
        </p>
      </main>

      {/* ── Desktop layout ── */}
      <div className="hidden min-h-0 flex-1 flex-col gap-4 overflow-y-auto no-scrollbar px-8 pb-6 pt-5 lg:flex">
        <div>
          <p className="text-[13px] font-medium text-ink-soft">{greeting()}, {firstName}.</p>
          <h1 className="mt-1 font-display text-[42px] font-bold leading-[1.02] tracking-[-0.03em] text-ink">A little outside.<br />A little unexpected.</h1>
        </div>
        <div className="-ml-4"><WeatherStrip /></div>
        <LiveForYou limit={8} compact />

        <div className="grid grid-cols-4 gap-2">
          {moods.map((m) => (
            <button key={m.label} onClick={() => ask(m.seed)} className="tap rounded-2xl border border-ink/10 bg-cream px-4 py-3.5 text-left text-[11px] font-bold text-ink shadow-sm transition-colors hover:bg-parchment">
              {m.label}
              <span className="mt-0.5 block text-[8px] font-extrabold uppercase tracking-[0.16em] text-azure">Live picks →</span>
            </button>
          ))}
        </div>

        <button
          onClick={() => ask('I have an afternoon in mind — somewhere lovely, live, from across the whole area around me. What should we do?')}
          className="tap grid w-full grid-cols-[auto_1fr_auto] items-center gap-2 rounded-2xl bg-ink px-5 py-4 font-display text-[13.5px] font-bold text-honey transition-transform hover:-translate-y-0.5"
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
          <span className="text-center">Have an afternoon in mind? Ask Lexo — live</span>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
        </button>

        <p className="mt-auto pt-2 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft/50">
          {usingDeviceLocation ? 'Live around your position' : `Anchored around ${refLabel}`} · Real-time OpenStreetMap · every pick is a live find from across your whole area · on-device
        </p>
      </div>

      {locationSheet && <LocationSheet onClose={() => setLocationSheet(false)} />}
    </div>
  );
}
