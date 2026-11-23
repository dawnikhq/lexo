import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { CATEGORY_META } from '../data/places';
import { nearestCuratedPlace } from '../lib/globalLocation';
import { rankPlaces } from '../lib/discovery';
import { haversineKm, formatDistance } from '../lib/geo';
import { getPlaceIntro } from '../lib/ai';
import { recordVisit } from '../lib/storage';
import LocationSheet from '../components/LocationSheet';
import { isFirebaseConfigured } from '../lib/firebase';
import { optionLabel } from '../data/onboarding';
import type { AiSource, Place } from '../types';

function greeting(): string {
  const h = new Date().getHours();
  if (h < 5) return 'Still up?';
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  if (h < 21) return 'Good evening';
  return 'Good night';
}

export default function Home() {
  const app = useApp();
  const { prefs, profile, refPoint, refLabel, usingDeviceLocation, isLaunchCity } = app;
  const [locationSheet, setLocationSheet] = useState(false);
  const [heroIndex] = useState(0);
  const [intro, setIntro] = useState<{ text: string; source: AiSource } | null>(null);

  const ranked = useMemo(
    () => rankPlaces(profile, prefs, refPoint, { limit: 24 }).filter((p) => !prefs.dismissedIds.includes(p.id)),
    [profile, prefs, refPoint],
  );
  const heroPool = ranked.filter((p) => !p.adventure);
  const hero = heroPool[heroIndex % Math.max(heroPool.length, 1)];

  useEffect(() => {
    let alive = true;
    if (!hero) return;
    setIntro(null);
    getPlaceIntro(hero, profile, prefs.aiMode).then((a) => {
      if (!alive) return;
      setIntro({ text: a.text, source: a.source });
    });
    return () => { alive = false; };
  }, [hero?.id, hero, profile, prefs.aiMode]);

  const nearPick = useMemo(() => {
    const pool = ranked.filter((p) => !p.adventure && p.id !== hero?.id);
    if (pool.length === 0) return null;
    return [...pool].sort((a, b) => haversineKm(refPoint, a) - haversineKm(refPoint, b))[0];
  }, [ranked, hero?.id, refPoint]);
  const heroInterest = (() => {
    const id = profile.attention?.[0];
    if (!id) return 'curiosity';
    const label = optionLabel(id).toLowerCase();
    const word = label.replace(/^(a|an|the|beautiful|interesting|unusual|lovely)\s+/i, '').split(/[\s,]+/).slice(0, 2).join(' ');
    return word || 'curiosity';
  })();
  const savedHero = hero ? app.isSaved(hero.id) : false;
  const { toggleSave } = app;

  const firstName = profile.name.trim().split(/\s+/)[0] || 'Explorer';

  const openPlace = (p: Place) => {
    recordVisit(p.id);
    app.openOverlay({ kind: 'place', id: p.id });
  };


  return (
    <div className="flex h-full flex-col bg-paper">
      {/* ── Top bar — the “Good morning, Alex” header ── */}
      <header className="shrink-0 px-5 pb-1 pt-4 md:px-8 md:pt-6">
        <div className="mx-auto w-full max-w-6xl">
          {/* Figma frame 03 — lowercase wordmark left, sage circular actions right */}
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
                {prefs.notifications.enabled && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-figma-sage bg-azure" />}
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
            <span className="max-w-[240px] truncate text-[11px] font-medium text-ink-soft">{refLabel}</span>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-ink-soft/70" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
          </button>
          {/* Figma headline — Manrope Bold, tight tracking */}
          <p className="mt-3 text-[14px] font-medium text-ink-soft">{greeting()}, {firstName}.</p>
          <h1 className="mt-0.5 font-display text-[29px] font-bold leading-[35px] tracking-[-0.03em] text-ink">
            A little outside.<br />A little unexpected.
          </h1>

        </div>
      </header>

      {/* ── Scrollable content ── */}
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar pb-6 md:mx-auto md:w-full md:max-w-6xl">

        {/* ── Global anchor — honest “not curated here yet” state ── */}
        {!isLaunchCity && (
          <section className="mt-3 px-4 md:px-6">
            <div className="overflow-hidden rounded-[2rem] border border-apricot/40 bg-sage-950 text-honey card-shadow-lg">
              <div className="relative h-36">
                <img src="/onboarding/lexi-day-right.jpg" alt="Lexo reading a map above a bright coastal city" className="h-full w-full object-cover object-[70%_30%]" />
                <div className="absolute inset-0 bg-gradient-to-r from-sage-950 via-sage-950/55 to-transparent" />
                <div className="absolute inset-0 flex flex-col justify-center px-5">
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-apricot-soft">Global mode</p>
                  <h2 className="mt-1 font-display text-[26px] font-black leading-[1.0] text-honey">Lexo works here.<br /><span className="italic text-apricot-soft">The world guide roams with you.</span></h2>
                </div>
              </div>
              <div className="space-y-3 px-5 py-5">
                <p className="max-w-[58ch] text-[13px] font-semibold leading-relaxed text-honey/90">
                  You’ve anchored Lexo around <span className="text-apricot-soft">{refLabel}</span>. The hand-checked guide is ten places on seven continents — so rather than invent “local secrets” I haven’t stood in front of, the map, weather, voice and planning all work right here, and the world guide is one tap away.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button onClick={() => { const n = nearestCuratedPlace(refPoint); app.setPrefs({ ...prefs, locationUsed: 'search', location: { id: n.place.id, label: `${n.place.name} (hand-checked)`, country: n.place.area, lat: n.place.lat, lng: n.place.lng, source: 'search' } }); }} className="tap rounded-2xl bg-tangerine px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-honey hover:bg-tangerine-deep">Anchor to the nearest hand-checked place</button>
                  <button onClick={() => { app.setChatSeed(`I'm anchored around ${refLabel}. Tell me honestly what you can help with there, and what the world guide covers.`); app.openChat(null); }} className="tap rounded-2xl border border-honey/25 bg-sage-800 px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-honey hover:bg-sage-700">Ask Lexo what works here</button>
                </div>
                <p className="text-[9.5px] font-semibold uppercase tracking-[0.18em] text-honey/45">No invented coverage · the world guide is always real</p>
              </div>
            </div>
          </section>
        )}

        {/* Hero — something caught my attention */}
        {isLaunchCity && hero && (
          <section className="mt-2 px-4 md:px-6">
            <p className="px-1 text-[8.5px] font-bold uppercase tracking-[0.22em] text-ink-soft">Something caught my attention</p>
            {/* Figma frame 03 — white card, art on top, facts below */}
            <div className="relative mt-2 overflow-hidden rounded-[24px] bg-cream card-shadow-lg">
              <button onClick={() => openPlace(hero)} className="block w-full text-left" aria-label={`Open ${hero.name}`}>
                <div className="relative h-52 w-full md:h-64">
                  <img src={hero.image} alt={hero.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/30 via-transparent to-transparent" />
                  <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-3.5 py-2 text-[8px] font-extrabold uppercase tracking-[0.2em] text-ink shadow-sm backdrop-blur">
                    Picked for your love of {heroInterest}
                  </span>
                </div>
              </button>
              <button
                onClick={() => toggleSave(hero.id)}
                aria-pressed={savedHero}
                aria-label={savedHero ? 'Saved — tap to unsave' : 'Save for later'}
                className="tap absolute bottom-[6.4rem] right-3 z-10 grid h-11 w-11 place-items-center rounded-full bg-paper text-ink shadow-md transition-transform hover:scale-105 md:bottom-[7.1rem]"
              >
                <svg width="19" height="19" viewBox="0 0 24 24" fill={savedHero ? 'var(--color-ink)' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg>
              </button>
              <button onClick={() => openPlace(hero)} className="block w-full p-4 text-left">
                <h1 className="font-display text-[22px] font-bold leading-[1.2] tracking-[-0.02em] text-ink">{hero.name}</h1>
                <p className="mt-0.5 text-[12px] font-medium text-ink-soft">{hero.area}</p>
                <p className="mt-2 line-clamp-2 text-[12.5px] font-semibold leading-snug text-sage-900">{intro?.text ?? hero.shortIntro}</p>
                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-soft">{formatDistance(hero.km)} away</span>
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="text-ink" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
                </div>
              </button>
            </div>

          </section>
        )}

        {/* Around your world — one quiet row card, like frame 03 */}
        {isLaunchCity && nearPick && (
          <div className="mt-6 px-4 md:px-6">
            <div className="flex items-end justify-between">
              <h2 className="font-display text-[20px] font-bold tracking-[-0.02em] text-ink">Around your world</h2>
              <button onClick={() => app.goTab('explore')} className="text-[11px] font-semibold text-ink-soft">See all</button>
            </div>
            <button onClick={() => openPlace(nearPick)} className="tap mt-2 flex w-full items-center gap-3 rounded-[26px] bg-figma-sage p-2.5 text-left transition-transform hover:scale-[1.01]">
              <img src={nearPick.image} alt={nearPick.imageAlt} loading="lazy" className="h-20 w-20 shrink-0 rounded-[20px] object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
              <span className="min-w-0 flex-1">
                <span className="block text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-soft">A little {CATEGORY_META[nearPick.categories[0]].label.toLowerCase()} nearby</span>
                <span className="mt-0.5 block font-display text-[19px] font-bold leading-tight tracking-[-0.01em] text-ink">{nearPick.name}</span>
                <span className="mt-0.5 block text-[11.5px] font-medium text-ink-soft">{nearPick.bestFor[0]} · {formatDistance(haversineKm(refPoint, nearPick))} away</span>
              </span>
            </button>
          </div>
        )}

        {/* Have an afternoon in mind? — full-width ink pill, like frame 03 */}
        <div className="mt-4 px-4 md:px-6">
          <button
            onClick={() => { app.setChatSeed('I have an afternoon in mind — somewhere lovely to go. What should we do?'); app.openChat(null); }}
            className="tap grid w-full grid-cols-[auto_1fr_auto] items-center gap-2 rounded-2xl bg-ink px-5 py-4 font-display text-[14.5px] font-bold text-honey transition-transform hover:-translate-y-0.5"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
            <span className="text-center">Have an afternoon in mind? Ask Lexo</span>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
          </button>
        </div>

        <p className="mt-6 px-6 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft/50">
          {usingDeviceLocation ? 'Distances from your live position' : `Anchored around ${refLabel}`} · {isLaunchCity ? 'world guide distances' : 'anchored anywhere · stories travel with you'} · always on-device
        </p>
      </main>

      {locationSheet && <LocationSheet onClose={() => setLocationSheet(false)} />}
    </div>
  );
}
