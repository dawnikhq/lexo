import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { CATEGORY_META } from '../data/places';
import { nearestCuratedPlace } from '../lib/globalLocation';
import { rankPlaces } from '../lib/discovery';
import { haversineKm } from '../lib/geo';
import PlaceCard from '../components/PlaceCard';
import LiveRadar from '../components/LiveRadar';
import type { Place, PlaceCategory } from '../types';

const CATEGORY_CHIPS: PlaceCategory[] = ['nature', 'history', 'scenic'];
const EXTRA_CHIPS: PlaceCategory[] = ['beaches', 'culture', 'recreation'];

/** The four "Go by feeling" tiles from the Aspen frame (04 Explore). */
const FEELINGS = [
  { id: 'peaceful', title: 'A little peace', sub: 'Slow down, breathe out.', fill: 'bg-figma-sage', tag: 'peaceful' as const },
  { id: 'beautiful', title: 'Something beautiful', sub: 'A view worth finding.', fill: 'bg-apricot-soft', tag: 'scenic' as const },
  { id: 'wonder', title: 'A little wonder', sub: 'A story to take home.', fill: 'bg-apricot-soft', tag: 'learn' as const },
  { id: 'different', title: 'Something different', sub: 'Let curiosity decide.', fill: 'bg-figma-sage', tag: 'different' as const },
] as const;

type FeelingId = (typeof FEELINGS)[number]['id'];

function matchesQuery(p: Place, q: string): boolean {
  const hay = [p.name, p.area, p.why, p.shortIntro, p.story, ...p.categories, ...p.experiences, ...p.bestFor, ...p.whatYouMightFind].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter((w) => w.length > 2).some((w) => hay.includes(w));
}

function FeelingIcon({ id }: { id: FeelingId }) {
  const common = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--color-ink)', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (id) {
    case 'peaceful': // leaf
      return <svg {...common}><path d="M5 19C5 9 11 5 20 5c0 10-5 14-13 14" /><path d="M5 19c3.5-6.5 8-10.5 12.5-13" stroke="var(--color-sage-500)" /></svg>;
    case 'beautiful': // sun
      return <svg {...common}><circle cx="12" cy="12" r="4.4" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.8 1.7" /></svg>;
    case 'wonder': // archway
      return <svg {...common}><path d="M5 20V11a7 7 0 0 1 14 0v9" /><path d="M9.5 20v-5.5a2.5 2.5 0 0 1 5 0V20" stroke="var(--color-ember)" /><path d="M3 20h18" /></svg>;
    case 'different': // compass
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2.2 5-5 2.2 2.2-5z" stroke="var(--color-ember)" /></svg>;
  }
}

export default function Explore() {
  const app = useApp();
  const { profile, prefs, refPoint, refLabel, isLaunchCity } = app;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [intent, setIntent] = useState<string | null>(null);
  const [showGuide, setShowGuide] = useState(false);
  const [showMoreChips, setShowMoreChips] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const seed = app.chatSeed;
    if (seed) { setQuery(seed); app.setChatSeed(null); }
  }, [app]);

  const launchRef = useMemo(() => { const n = nearestCuratedPlace(refPoint); return { lat: n.place.lat, lng: n.place.lng }; }, [refPoint]);
  const guideRef = isLaunchCity ? refPoint : launchRef;
  const ranked = useMemo(
    () => rankPlaces(profile, prefs, guideRef, { limit: 40 }).filter((p) => !prefs.dismissedIds.includes(p.id)),
    [profile, prefs, guideRef],
  );

  const activeIntent = intent ? FEELINGS.find((f) => f.id === intent) ?? null : null;
  const activeIntentTag = activeIntent?.tag ?? null;

  const results = useMemo(() => {
    let list = ranked;
    if (category !== 'all') list = list.filter((p) => p.categories.includes(category));
    if (activeIntentTag) list = list.filter((p) => p.experiences.includes(activeIntentTag));
    if (query.trim()) list = list.filter((p) => matchesQuery(p, query.trim()));
    return [...list].sort((a, b) => b.score - a.score);
  }, [ranked, category, activeIntentTag, query]);

  const searching = query.trim().length > 0 || category !== 'all' || !!intent;
  const inspiration = useMemo(() => ranked.find((p) => p.categories.includes('scenic')) ?? null, [ranked]);

  const pickFeeling = (id: FeelingId) => setIntent((cur) => (cur === id ? null : id));

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="shrink-0 px-5 pb-1 pt-5 md:mx-auto md:w-full md:max-w-6xl md:px-6 md:pt-6 lg:px-10 lg:pt-7">
        {/* Nav row — frame 04: azure dot + context left, “Ask Lexo” text right */}
        <div className="flex items-center justify-between gap-3">
          <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-medium text-ink-soft">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
              <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" fill="var(--color-azure)" fillOpacity="0.22" stroke="var(--color-azure)" strokeWidth="1.8" strokeLinejoin="round" />
              <circle cx="12" cy="10" r="2.4" fill="var(--color-azure)" />
            </svg>
            <span className="truncate">Exploring {refLabel.replace(/,?\s*(South Africa|USA|United Kingdom|UK)$/i, '')}</span>
          </span>
          <button onClick={() => app.openChat(null)} className="tap shrink-0 text-[12px] font-bold text-ink">Ask Lexo</button>
        </div>
        <h1 className="mt-3 font-display text-[34px] font-bold leading-[1.05] tracking-[-0.03em] text-ink md:text-5xl">Where shall<br />we wander?</h1>
        <div className="mt-4 flex items-center gap-2">
        <label className="flex min-w-0 flex-1 cursor-text items-center gap-2.5 rounded-full border border-ink/10 bg-cream px-4 py-3 shadow-sm focus-within:border-ink/25">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="I'm looking for somewhere..."
            className="w-full bg-transparent text-[13.5px] font-medium text-ink placeholder:text-ink/40 focus:outline-none"
            aria-label="Search for somewhere"
          />
          {query ? (
            <button onClick={() => setQuery('')} aria-label="Clear search" className="tap grid h-7 w-7 place-items-center rounded-full bg-ink/5 text-ink-soft">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          ) : (
            <button onClick={() => setShowMoreChips((v) => !v)} aria-label="More filters" aria-expanded={showMoreChips} className="tap grid h-9 w-9 place-items-center rounded-full text-ink">
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 8h10M18 8h2M4 16h4M12 16h8" /><circle cx="16" cy="8" r="2" /><circle cx="10" cy="16" r="2" /></svg>
            </button>
          )}
        </label>
          <button onClick={() => { app.setChatSeed('Surprise me with a place I have not been — somewhere I will actually love.'); app.openChat(null); }} className="tap hidden h-13 shrink-0 rounded-full bg-ink px-6 py-3 font-display text-[13px] font-bold text-paper transition-transform hover:-translate-y-0.5 lg:block">Find my next discovery</button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-6 md:mx-auto md:w-full md:max-w-6xl md:px-6 lg:px-10">
        {!isLaunchCity && (
          <div className="mt-3 rounded-3xl border border-apricot/45 bg-apricot-soft/25 px-4 py-3">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">Global by design</p>
            <p className="mt-1 text-[13px] font-extrabold leading-snug text-sage-900">The hand-checked story guide doesn’t cover your anchor yet — you’re anchored around {refLabel}.</p>
            <p className="mt-1 text-[11px] font-semibold leading-snug text-ink-soft">I won’t fake “hidden gems” somewhere I haven’t walked. Show the world guide anyway?</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button onClick={() => setShowGuide((v) => !v)} className="tap rounded-xl bg-sage-800 px-3.5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-honey">{showGuide ? 'Hide the world guide' : 'Show the world guide'}</button>
              <button onClick={() => { const n = nearestCuratedPlace(refPoint); app.setPrefs({ ...prefs, locationUsed: 'search', location: { id: n.place.id, label: `${n.place.name} (hand-checked)`, country: n.place.area, lat: n.place.lat, lng: n.place.lng, source: 'search' } }); }} className="tap rounded-xl border border-ink/15 bg-cream px-3.5 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-sage-900">Anchor to nearest gem</button>
            </div>
          </div>
        )}
        {(!isLaunchCity && !showGuide) ? (
          <div className="mt-8 flex flex-col items-center gap-3 text-center">
            <span className="text-5xl" aria-hidden>🌍</span>
            <p className="font-display text-xl font-bold text-sage-900">Lexo is ready for {refLabel}.</p>
            <p className="max-w-[42ch] text-[12.5px] font-semibold leading-relaxed text-ink-soft">Maps, weather, voice and planning work from your chosen anchor right now. The hand-checked guide roams with you — ten places, seven continents, no invented “hidden gems.”</p>
            <button onClick={() => { const n = nearestCuratedPlace(refPoint); app.setPrefs({ ...prefs, locationUsed: 'search', location: { id: n.place.id, label: `${n.place.name} (hand-checked)`, country: n.place.area, lat: n.place.lat, lng: n.place.lng, source: 'search' } }); }} className="tap mt-1 rounded-2xl bg-sage-800 px-5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-honey">Anchor to the nearest hand-checked place</button>
            <button onClick={() => app.openChat(null)} className="tap text-[11px] font-bold text-tangerine-deep underline underline-offset-4">Ask Lexo what it can do here →</button>
            <LiveRadar />
          </div>
        ) : (
          <>
            {/* Go by feeling — 2×2 tiles, like frame 04 */}
            {!searching && (
              <section className="mt-4">
                <h2 className="font-display text-[19px] font-bold tracking-[-0.01em] text-ink">Go by feeling</h2>
                <div className="mt-2 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
                  {FEELINGS.map((f) => {
                    const active = intent === f.id;
                    return (
                      <button
                        key={f.id}
                        onClick={() => pickFeeling(f.id)}
                        aria-pressed={active}
                        className={`tap flex flex-col items-start rounded-3xl ${f.fill} p-3.5 text-left transition-all ${active ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''}`}
                      >
                        <FeelingIcon id={f.id} />
                        <span className="mt-2.5 font-display text-[13.5px] font-bold leading-tight text-ink">{f.title}</span>
                        <span className="mt-0.5 text-[10.5px] font-medium leading-snug text-ink-soft">{f.sub}</span>
                      </button>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Quick-filter chips — ink active, sage idle (frame 04) */}
            <div className="-mx-5 mt-4 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
              <button onClick={() => setCategory('all')} className={`tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11.5px] font-semibold ${category === 'all' && !activeIntent ? 'bg-ink text-paper' : 'bg-figma-sage text-ink'}`}>For you</button>
              {CATEGORY_CHIPS.map((c) => (
                <button key={c} onClick={() => setCategory(category === c ? 'all' : c)} aria-pressed={category === c} className={`tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11.5px] font-semibold ${category === c ? 'bg-ink text-paper' : 'bg-figma-sage text-ink'}`}>{CATEGORY_META[c].label}</button>
              ))}
              {(showMoreChips || EXTRA_CHIPS.includes(category as PlaceCategory)) && EXTRA_CHIPS.map((c) => (
                <button key={c} onClick={() => setCategory(category === c ? 'all' : c)} aria-pressed={category === c} className={`tap shrink-0 whitespace-nowrap rounded-full px-4 py-2 text-[11.5px] font-semibold ${category === c ? 'bg-ink text-paper' : 'bg-figma-sage text-ink'}`}>{CATEGORY_META[c].label}</button>
              ))}
              <button onClick={() => setShowMoreChips((v) => !v)} aria-expanded={showMoreChips} className="tap shrink-0 whitespace-nowrap rounded-full bg-figma-sage px-4 py-2 text-[11.5px] font-semibold text-ink">{showMoreChips ? 'Less' : 'More'}</button>
              {activeIntent && (
                <button onClick={() => setIntent(null)} className="tap shrink-0 whitespace-nowrap rounded-full bg-ink px-4 py-2 text-[11.5px] font-semibold text-paper">{activeIntent.title} ✕</button>
              )}
            </div>

            {/* A little inspiration — like frame 04 */}
            {!searching && inspiration && (
              <section className="mt-4">
                <h2 className="font-display text-[19px] font-bold tracking-[-0.01em] text-ink">A little inspiration</h2>
                <button onClick={() => setCategory('scenic')} className="tap mt-2 block w-full overflow-hidden rounded-[24px] bg-cream text-left card-shadow">
                  <span className="relative block h-44 w-full md:h-56">
                    <img src={inspiration.image} alt={inspiration.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                    <span className="absolute left-3 top-3 rounded-full bg-paper/95 px-3.5 py-2 text-[8px] font-extrabold uppercase tracking-[0.2em] text-ink shadow-sm backdrop-blur">A change of scenery</span>
                  </span>
                  <span className="flex items-center justify-between gap-3 p-4">
                    <span className="min-w-0">
                      <span className="block font-display text-[16.5px] font-bold leading-snug text-ink">Take the long way around.</span>
                      <span className="mt-0.5 block text-[11.5px] font-medium text-ink-soft">Scenic places near you</span>
                    </span>
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ink" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
                  </span>
                </button>
              </section>
            )}

            {/* Result count */}
            <div className="mt-4 flex items-baseline justify-between">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
                {!isLaunchCity && showGuide ? `${results.length} hand-checked place${results.length === 1 ? '' : 's'} worldwide` : searching ? `${results.length} place${results.length === 1 ? '' : 's'} found` : 'Picked around you'}
              </p>
              {query.trim() && <button onClick={() => app.openChat(null)} className="text-[10px] font-extrabold uppercase tracking-wider text-tangerine-deep">Ask Lexo →</button>}
            </div>

            {/* Results grid */}
            <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
              {results.map((p) => (
                <PlaceCard key={p.id} place={p} km={haversineKm(guideRef, p)} variant="tile" />
              ))}
            </div>

            {!searching && <LiveRadar />}

            {results.length === 0 && (
              <div className="mt-10 flex flex-col items-center gap-3 text-center">
                <span className="text-4xl">🗺️</span>
                <p className="font-display text-lg font-bold text-sage-900">Hmm. Nothing matches that yet.</p>
                <p className="max-w-[34ch] text-[12px] font-semibold text-ink-soft">Nothing particularly interesting has caught my attention for that — but that doesn’t mean there’s nothing worth discovering. Let’s widen the search a little.</p>
                <button onClick={() => { setQuery(''); setCategory('all'); setIntent(null); }} className="tap mt-1 rounded-2xl bg-ink px-5 py-3 text-[12px] font-extrabold uppercase tracking-wider text-paper">Widen the search</button>
                <button onClick={() => app.openChat(null)} className="tap mt-1 text-[11px] font-bold text-tangerine-deep underline underline-offset-4">Ask Lexo instead →</button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
