import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP, PLACES } from '../data/places';
import { nearestCuratedPlace } from '../lib/globalLocation';
import { rankPlaces, experienceSections } from '../lib/discovery';
import { haversineKm, formatDistance } from '../lib/geo';
import { getPlaceIntro } from '../lib/ai';
import { recordVisit, dismissPlace, loadHistory, loadNotes } from '../lib/storage';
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
  const { prefs, profile, refPoint, refLabel, usingDeviceLocation, isLaunchCity } = app;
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
  const stats = useMemo(
    () => ({ journeys: new Set(loadHistory().map((h) => h.id)).size, saved: app.saved.length, notes: loadNotes().length }),
    // Stats are a mount-time snapshot — good enough and honest.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const initials = profile.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? '').join('') || 'L';
  const firstName = profile.name.trim().split(/\s+/)[0] || 'Explorer';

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
                {prefs.notifications.enabled && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full border-2 border-figma-sage bg-tangerine" />}
              </button>
              <button
                onClick={() => app.goTab('profile')}
                aria-label="Open your profile"
                className="tap grid h-10 w-10 place-items-center rounded-full bg-ink font-display text-[15px] font-extrabold text-honey transition-transform hover:scale-105"
              >
                {initials}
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

          {/* Uber-style search bar */}
          <div className="mt-3 flex items-center gap-2">
            <button
              onClick={() => app.goTab('explore')}
              className="tap flex h-11 min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-ink/10 bg-cream px-4 text-left card-shadow transition-colors hover:border-tangerine/50"
              aria-label="Search curated places"
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink-soft"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
              <span className="truncate text-[12.5px] font-bold text-ink-soft/80">Search gems, stories, places…</span>
            </button>
          </div>
        </div>
      </header>

      {/* ── Scrollable content ── */}
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar pb-6 md:mx-auto md:w-full md:max-w-6xl">

        {/* ── Your world so far — black stats card + the tangerine “book a ride” CTA ── */}
        <section className="mt-3 px-4 md:px-6">
          <div className="grid grid-cols-3 rounded-[28px] bg-ink px-2 py-4 text-center text-honey card-shadow-lg">
            {[
              { n: stats.journeys, label: 'Places explored', hot: false },
              { n: stats.saved, label: 'Saved for later', hot: false },
              { n: stats.notes, label: 'Field notes kept', hot: true },
            ].map((s, i) => (
              <div key={s.label} className={`px-2 ${i > 0 ? 'border-l border-honey/15' : ''}`}>
                <p className={`font-display text-[30px] font-black leading-none sm:text-4xl ${s.hot ? 'text-apricot-soft' : 'text-honey'}`}>{s.n}</p>
                <p className="mt-1.5 text-[8px] font-extrabold uppercase tracking-[0.18em] text-honey/55">{s.label}</p>
              </div>
            ))}
          </div>
          <button
            onClick={() => {
              app.setChatSeed('Help me plan my next outing anywhere on Earth — pick somewhere that fits my taste.');
              app.openChat(null);
            }}
            className="tap mt-2 flex w-full items-center justify-between gap-3 rounded-2xl bg-tangerine px-4 py-3 text-left shadow-[0_14px_30px_-12px_rgba(226,112,58,0.85)] transition-transform hover:-translate-y-0.5"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sage-950 text-[19px]" aria-hidden>🧭</span>
              <span className="min-w-0">
                <span className="block text-[13px] font-black leading-tight text-sage-950">Plan my next outing</span>
                <span className="block truncate text-[8.5px] font-extrabold uppercase tracking-[0.18em] text-sage-950/70">Tell me the vibe — I’ll pick the place</span>
              </span>
            </span>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-sage-950 text-honey" aria-hidden>
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
            </span>
          </button>
        </section>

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
                  <button onClick={() => { const n = nearestCuratedPlace(refPoint); app.setPrefs({ ...prefs, locationUsed: 'search', location: { id: n.place.id, label: `${n.place.name} (hand-checked)`, country: n.place.area, lat: n.place.lat, lng: n.place.lng, source: 'search' } }); }} className="tap rounded-2xl bg-tangerine px-4 py-3 text-[11px] font-extrabold uppercase tracking-[0.14em] text-sage-950 hover:bg-apricot">Anchor to the nearest hand-checked place</button>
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
            <p className="px-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-ink-soft">Something caught my attention</p>
            {/* Figma “Today’s discovery” card — white, 24px radius, art on top, facts below */}
            <div className="relative mt-2 overflow-hidden rounded-[24px] bg-cream text-left card-shadow-lg">
              <button onClick={() => openPlace(hero)} className="block w-full text-left" aria-label={`Open ${hero.name}`}>
                <div className="relative h-48 w-full md:h-64">
                  <img src={hero.image} alt={hero.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/25 to-transparent" />
                </div>
              </button>
              <div className="p-4">
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-figma-sage px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] text-ink">
                    <svg width="11" height="11" viewBox="0 0 24 24" fill="none" aria-hidden><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" stroke="var(--color-azure)" strokeWidth="2.1" strokeLinejoin="round" /><circle cx="12" cy="10" r="2.2" fill="var(--color-azure)" /></svg>
                    {formatDistance(hero.km)} away
                  </span>
                  {intro && <InferenceTag source={intro.source} />}
                </div>
                <h1 className="mt-2 font-display text-[22px] font-extrabold leading-[1.15] tracking-[-0.02em] text-ink">{hero.name}</h1>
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
        {isLaunchCity && (
        <div className="mt-6">
          <div className="flex items-end justify-between px-5">
            <h2 className="font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink">Around your world</h2>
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
        )}

        {/* Your next adventure */}
        {isLaunchCity && adventures.length > 0 && (
          <section className="mt-6 px-4">
            <h2 className="px-1 font-display text-[20px] font-extrabold tracking-[-0.02em] text-ink">Your next adventure</h2>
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
            <h2 className="px-1 font-display text-[17px] font-extrabold tracking-[-0.02em] text-ink">Continue exploring</h2>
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
          {usingDeviceLocation ? 'Distances from your live position' : `Anchored around ${refLabel}`} · {isLaunchCity ? 'world guide distances' : 'anchored anywhere · stories travel with you'} · always on-device
        </p>
      </main>

      {locationSheet && <LocationSheet onClose={() => setLocationSheet(false)} />}
    </div>
  );
}
