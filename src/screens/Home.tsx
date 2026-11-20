import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP, PLACES } from '../data/places';
import { rankPlaces, experienceSections } from '../lib/discovery';
import { haversineKm, formatDistance } from '../lib/geo';
import { getPlaceIntro } from '../lib/ai';
import { recordVisit, dismissPlace, loadHistory } from '../lib/storage';
import PlaceCard from '../components/PlaceCard';
import LocationSheet from '../components/LocationSheet';
import InferenceTag from '../components/InferenceTag';
import Mascot from '../components/Mascot';
import { isFirebaseConfigured } from '../lib/firebase';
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
  const { prefs, profile, refPoint, refLabel, usingDeviceLocation } = app;
  const [locationSheet, setLocationSheet] = useState(false);
  const [heroIndex, setHeroIndex] = useState(0);
  const [intro, setIntro] = useState<{ text: string; source: AiSource } | null>(null);
  const [introLoading, setIntroLoading] = useState(true);

  const ranked = useMemo(
    () => rankPlaces(profile, prefs, refPoint, { limit: 24 }).filter((p) => !prefs.dismissedIds.includes(p.id)),
    [profile, prefs, refPoint],
  );
  const heroPool = ranked.filter((p) => !p.adventure);
  const hero = heroPool[heroIndex % Math.max(heroPool.length, 1)];

  useEffect(() => {
    let alive = true;
    if (!hero) return;
    setIntroLoading(true);
    setIntro(null);
    getPlaceIntro(hero, profile, prefs.aiMode).then((a) => {
      if (!alive) return;
      setIntro({ text: a.text, source: a.source });
      setIntroLoading(false);
    });
    return () => { alive = false; };
  }, [hero?.id, hero, profile, prefs.aiMode]);

  const sections = useMemo(() => experienceSections(profile, prefs, refPoint), [profile, prefs, refPoint]);
  const adventures = useMemo(() => PLACES.filter((p) => p.adventure).map((p) => ({ place: p, km: haversineKm(refPoint, p) })), [refPoint]);
  const recent = useMemo(() => loadHistory().slice(0, 8).map((h) => PLACE_MAP[h.id]).filter(Boolean), []);

  const openPlace = (p: Place) => {
    recordVisit(p.id);
    app.openOverlay({ kind: 'place', id: p.id });
  };

  const dismissHero = () => {
    if (hero) {
      const ids = dismissPlace(hero.id);
      app.setPrefs({ ...prefs, dismissedIds: ids });
      app.toast('Fair enough. Not everyone’s cup of tea — I’ll keep looking.', '🤝');
    }
  };

  return (
    <div className="flex h-full flex-col bg-paper">
      {/* ── Top bar ── */}
      <header className="flex shrink-0 items-center justify-between gap-3 px-5 pb-1 pt-4 md:px-8 md:pt-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-display text-[26px] font-black tracking-tight text-sage-900">LEXO</span>
            {!isFirebaseConfigured && (
              <span className="rounded-full border border-apricot/60 bg-apricot-soft/30 px-2 py-0.5 text-[8.5px] font-extrabold uppercase tracking-[0.14em] text-tangerine-deep">Demo</span>
            )}
          </div>
          <p className="-mt-0.5 truncate text-[12.5px] font-bold text-ink-soft">{greeting()}{profile.name ? `, ${profile.name.split(' ')[0]}` : ''}. What shall we discover?</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => setLocationSheet(true)}
            className="tap flex max-w-[130px] items-center gap-1.5 rounded-full border border-sage-300 bg-sage-50 py-1.5 pl-2.5 pr-2 text-[10.5px] font-extrabold text-sage-800"
            aria-label="Change location"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></svg>
            <span className="truncate">{refLabel}</span>
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <button
            onClick={() => app.openOverlay({ kind: 'notifications' })}
            className="tap relative grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-cream text-sage-900"
            aria-label="Lexo’s nudges and notifications"
          >
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
            {prefs.notifications.enabled && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-cream bg-tangerine" />}
          </button>
        </div>
      </header>

      {/* ── Scrollable content ── */}
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar pb-6 md:mx-auto md:w-full md:max-w-6xl">

        {/* Hero — something caught my attention */}
        {hero && (
          <section className="mt-2 px-4 md:px-6">
            <p className="px-1 text-[10px] font-extrabold uppercase tracking-[0.22em] text-tangerine-deep">Something caught my attention…</p>
            <div className="relative mt-2 overflow-hidden rounded-[2rem] card-shadow-lg">
              <button onClick={() => openPlace(hero)} className="block w-full text-left" aria-label={`Open ${hero.name}`}>
                <div className="relative h-52 w-full md:h-72">
                  <img src={hero.image} alt={hero.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                </div>
              </button>
              <div className="absolute inset-x-0 bottom-0 p-4">
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-white/40 bg-black/40 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-honey backdrop-blur">{formatDistance(hero.km)} away</span>
                  {intro && <InferenceTag source={intro.source} />}
                </div>
                <h1 className="mt-2 font-display text-[22px] font-bold leading-tight text-honey">{hero.name}</h1>
              </div>
            </div>

            {/* Lexo's take + actions */}
            <div className="mt-2.5 flex items-start gap-2.5 rounded-3xl border border-sage-200 bg-cream p-3.5 card-shadow">
              <Mascot mood="happy" size={46} className="mt-0.5 shrink-0" />
              <div className="min-w-0 flex-1">
                {introLoading ? (
                  <div className="space-y-2 py-1"><div className="skeleton h-3.5 w-11/12 rounded-full" /><div className="skeleton h-3.5 w-8/12 rounded-full" /></div>
                ) : (
                  <p className="text-[13px] font-semibold leading-snug text-sage-900">{intro?.text}</p>
                )}
                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <button onClick={() => openPlace(hero)} className="tap rounded-xl bg-sage-800 px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wider text-honey hover:bg-sage-700">Explore this place</button>
                  <button onClick={() => setHeroIndex((i) => i + 1)} className="tap rounded-xl border border-sage-300 bg-paper px-3.5 py-2 text-[11px] font-extrabold uppercase tracking-wider text-sage-800 hover:bg-sage-50">Show me another</button>
                  <button onClick={dismissHero} className="tap px-2 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink-soft/70 hover:text-ink-soft">Not for me</button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Around your world — interest-driven rails */}
        <div className="mt-6">
          <div className="flex items-end justify-between px-5">
            <h2 className="font-display text-[19px] font-bold text-sage-900">Around your world</h2>
            <button onClick={() => app.goTab('explore')} className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-tangerine-deep">See all →</button>
          </div>
          {sections.map((section) => (
            <section key={section.key} className="mt-3">
              <p className="px-5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">{section.title}</p>
              <div className="mt-2 flex gap-3 overflow-x-auto px-5 pb-1 no-scrollbar">
                {section.placeIds.map((id) => {
                  const p = PLACE_MAP[id];
                  return <PlaceCard key={id} place={p} km={haversineKm(refPoint, p)} variant="rail" />;
                })}
              </div>
            </section>
          ))}
        </div>

        {/* Your next adventure */}
        {adventures.length > 0 && (
          <section className="mt-6 px-4">
            <h2 className="px-1 font-display text-[19px] font-bold text-sage-900">Your next adventure</h2>
            <p className="px-1 text-[11px] font-semibold text-ink-soft">Worth the drive. Pack water.</p>
            <div className="mt-2 space-y-3 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
              {adventures.map(({ place, km }) => (
                <button
                  key={place.id}
                  onClick={() => openPlace(place)}
                  className="tap group relative block h-32 w-full overflow-hidden rounded-3xl text-left card-shadow"
                >
                  <img src={place.image} alt={place.imageAlt} loading="lazy" className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                  <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/40 to-transparent" />
                  <div className="absolute inset-0 flex flex-col justify-center p-4">
                    <span className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-apricot-soft">{formatDistance(km)} · A day trip</span>
                    <span className="mt-1 font-display text-[17px] font-bold leading-tight text-honey">{place.name}</span>
                    <span className="mt-0.5 max-w-[30ch] text-[10px] font-semibold text-honey/75 line-clamp-1">{place.bestFor[0]}</span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Continue exploring */}
        {recent.length > 0 && (
          <section className="mt-6 px-4">
            <h2 className="px-1 font-display text-[17px] font-bold text-sage-900">Continue exploring</h2>
            <div className="mt-2 flex gap-3 overflow-x-auto px-1 pb-1 no-scrollbar">
              {recent.map((p) =>
                p ? (
                  <button key={p.id} onClick={() => openPlace(p)} className="tap flex w-24 shrink-0 flex-col items-center gap-1.5">
                    <img src={p.image} alt={p.imageAlt} loading="lazy" className="h-16 w-24 rounded-2xl object-cover card-shadow" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                    <span className="w-full truncate text-center text-[9.5px] font-bold text-sage-900">{p.name}</span>
                  </button>
                ) : null,
              )}
            </div>
          </section>
        )}

        <p className="mt-6 px-6 text-center text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft/50">
          {usingDeviceLocation ? 'Distances from your live position' : `Distances from ${refLabel}`} · always on-device
        </p>
      </main>

      {locationSheet && <LocationSheet onClose={() => setLocationSheet(false)} />}
    </div>
  );
}
