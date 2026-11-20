import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { CATEGORY_META } from '../data/places';
import { rankPlaces, EXPLORE_INTENTS } from '../lib/discovery';
import { haversineKm } from '../lib/geo';
import PlaceCard from '../components/PlaceCard';
import type { Place, PlaceCategory } from '../types';

const SUGGESTIONS = ['Somewhere peaceful', 'Beautiful places nearby', 'Interesting places to photograph', 'Somewhere to take the family', 'Places with fascinating histories', 'Somewhere I’ve never been'];
const ALL_CATEGORIES: PlaceCategory[] = ['nature', 'beaches', 'culture', 'history', 'scenic', 'recreation'];

function matchesQuery(p: Place, q: string): boolean {
  const hay = [p.name, p.area, p.why, p.shortIntro, p.story, ...p.categories, ...p.experiences, ...p.bestFor, ...p.whatYouMightFind].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter((w) => w.length > 2).some((w) => hay.includes(w));
}

export default function Explore() {
  const app = useApp();
  const { profile, prefs, refPoint } = app;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<PlaceCategory | 'all'>('all');
  const [intent, setIntent] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const seed = app.chatSeed;
    if (seed) { setQuery(seed); app.setChatSeed(null); }
  }, [app]);

  const ranked = useMemo(
    () => rankPlaces(profile, prefs, refPoint, { limit: 40 }).filter((p) => !prefs.dismissedIds.includes(p.id)),
    [profile, prefs, refPoint],
  );

  const activeIntent = EXPLORE_INTENTS.find((i) => i.id === intent) ?? null;

  const results = useMemo(() => {
    let list = ranked;
    if (category !== 'all') list = list.filter((p) => p.categories.includes(category));
    if (activeIntent) list = list.filter((p) => p.experiences.includes(activeIntent.tag));
    if (query.trim()) list = list.filter((p) => matchesQuery(p, query.trim()));
    return [...list].sort((a, b) => b.score - a.score);
  }, [ranked, category, activeIntent, query]);

  const searching = query.trim().length > 0 || category !== 'all' || !!intent;

  const applySuggestion = (s: string) => {
    const lower = s.toLowerCase();
    if (lower.includes('peaceful')) setIntent('peaceful');
    else if (lower.includes('photograph')) setIntent('photo');
    else if (lower.includes('family')) setIntent('family');
    else if (lower.includes('histor')) { setCategory('history'); return; }
    else if (lower.includes('never')) setIntent('different');
    else if (lower.includes('beautiful')) setIntent('beautiful');
    else setQuery(s);
  };

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="shrink-0 px-5 pb-2 pt-5 md:mx-auto md:w-full md:max-w-6xl md:px-6 md:pt-6">
        <h1 className="font-display text-[28px] font-bold leading-[1.1] text-sage-900 md:text-4xl">Where are we going today?</h1>
        <p className="mt-1 text-[11.5px] font-semibold text-ink-soft">Perhaps you have somewhere in mind — or perhaps you’re just looking for a reason to get out. Either way, let’s see.</p>
        <label className="mt-3 flex items-center gap-2 rounded-2xl border-2 border-ink/10 bg-cream px-4 py-3 focus-within:border-sage-600">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-ink-soft"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.8-3.8" /></svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="I’m looking for somewhere…"
            className="w-full bg-transparent text-[14px] font-semibold text-sage-900 placeholder:text-ink/35 focus:outline-none"
            aria-label="Search for somewhere"
          />
          {query && (
            <button onClick={() => setQuery('')} aria-label="Clear search" className="tap grid h-7 w-7 place-items-center rounded-full bg-ink/5 text-ink-soft">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
            </button>
          )}
        </label>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-6 md:mx-auto md:w-full md:max-w-6xl md:px-6">
        {/* Suggestion chips */}
        {!searching && (
          <>
            <div className="-mx-5 mt-1 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
              {SUGGESTIONS.map((s) => (
                <button key={s} onClick={() => applySuggestion(s)} className="tap shrink-0 whitespace-nowrap rounded-full border border-sage-300 bg-sage-50 px-3.5 py-2 text-[11px] font-bold text-sage-800">
                  {s}
                </button>
              ))}
            </div>

            {/* Experience-led discovery */}
            <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">I want…</p>
            <div className="mt-2 grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
              {EXPLORE_INTENTS.map((i) => (
                <button key={i.id} onClick={() => setIntent(i.id)} className="tap rounded-2xl border border-ink/10 bg-cream p-3 text-left card-shadow">
                  <span aria-hidden className="text-xl">{i.icon}</span>
                  <span className="mt-1 block text-[12px] font-extrabold leading-tight text-sage-900">{i.label}</span>
                  <span className="mt-0.5 block text-[9.5px] font-semibold leading-tight text-ink-soft">{i.sub}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {/* Category filter chips */}
        <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar md:mx-0 md:flex-wrap md:overflow-visible md:px-0">
          <button onClick={() => setCategory('all')} className={`tap shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[11px] font-bold ${category === 'all' && !activeIntent ? 'bg-sage-800 text-honey' : 'border border-ink/10 bg-cream text-sage-900'}`}>All</button>
          {ALL_CATEGORIES.map((c) => (
            <button key={c} onClick={() => setCategory(category === c ? 'all' : c)} className={`tap shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[11px] font-bold ${category === c ? 'bg-sage-800 text-honey' : 'border border-ink/10 bg-cream text-sage-900'}`}>
              {CATEGORY_META[c].icon} {CATEGORY_META[c].label}
            </button>
          ))}
          {activeIntent && (
            <button onClick={() => setIntent(null)} className="tap shrink-0 whitespace-nowrap rounded-full bg-tangerine px-3.5 py-2 text-[11px] font-extrabold text-sage-950">
              {activeIntent.icon} {activeIntent.label} ✕
            </button>
          )}
        </div>

        {/* Result count */}
        <div className="mt-3 flex items-baseline justify-between">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
            {searching ? `${results.length} place${results.length === 1 ? '' : 's'} found` : 'Picked around you'}
          </p>
          {query.trim() && <button onClick={() => app.openChat(null)} className="text-[10px] font-extrabold uppercase tracking-wider text-tangerine-deep">Ask Lexo →</button>}
        </div>

        {/* Results grid */}
        <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {results.map((p) => (
            <PlaceCard key={p.id} place={p} km={haversineKm(refPoint, p)} variant="tile" />
          ))}
        </div>

        {results.length === 0 && (
          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <span className="text-4xl">🗺️</span>
            <p className="font-display text-lg font-bold text-sage-900">Hmm. Nothing matches that yet.</p>
            <p className="max-w-[34ch] text-[12px] font-semibold text-ink-soft">Nothing particularly interesting has caught my attention for that — but that doesn’t mean there’s nothing worth discovering. Let’s widen the search a little.</p>
            <button onClick={() => { setQuery(''); setCategory('all'); setIntent(null); }} className="tap mt-1 rounded-2xl bg-sage-800 px-5 py-3 text-[12px] font-extrabold uppercase tracking-wider text-honey">Widen the search</button>
            <button onClick={() => app.openChat(null)} className="tap mt-1 text-[11px] font-bold text-tangerine-deep underline underline-offset-4">Ask Lexo instead →</button>
          </div>
        )}
      </main>
    </div>
  );
}
