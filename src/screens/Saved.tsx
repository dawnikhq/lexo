import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { haversineKm, formatDistance } from '../lib/geo';
import { loadHistory } from '../lib/storage';
import Mascot from '../components/Mascot';
import type { Place } from '../types';

export default function Saved() {
  const app = useApp();
  const { saved, collections, refPoint, toggleSave, createCollection, toggleInCollection, deleteCollection, toast } = app;
  const [tab, setTab] = useState<'saved' | 'collections'>('saved');
  const [sheetFor, setSheetFor] = useState<string | null>(null); // place id being assigned
  const [newCollectionName, setNewCollectionName] = useState('');
  const [activeCollection, setActiveCollection] = useState<string | 'all'>('all');

  const savedPlaces = useMemo(
    () => saved.map((s) => ({ s, place: PLACE_MAP[s.id] })).filter((x) => x.place),
    [saved],
  );
  const visiblePlaces = useMemo(
    () => (activeCollection === 'all' ? savedPlaces : savedPlaces.filter(({ s }) => s.collectionIds.includes(activeCollection))),
    [savedPlaces, activeCollection],
  );
  const explored = useMemo(
    () => loadHistory().slice(0, 10).map((h) => PLACE_MAP[h.id]).filter((p): p is Place => Boolean(p)),
    [],
  );

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="shrink-0 px-5 pb-3 pt-5 md:mx-auto md:w-full md:max-w-5xl md:px-6 md:pt-6">
        <h1 className="font-display text-[28px] font-bold leading-none text-sage-900">Your world, kept</h1>
        <p className="mt-1 text-[11.5px] font-semibold text-ink-soft">Saved places, collections, and the trail of where you’ve been.</p>
        <div className="mt-3 grid grid-cols-2 rounded-2xl border border-ink/10 bg-cream p-1">
          {(['saved', 'collections'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              aria-pressed={tab === t}
              className={`tap rounded-xl py-2.5 text-[12px] font-extrabold uppercase tracking-[0.14em] transition-colors ${tab === t ? 'bg-sage-800 text-honey' : 'text-ink-soft'}`}
            >
              {t === 'saved' ? `Saved · ${saved.length}` : `Collections · ${collections.length}`}
            </button>
          ))}
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-6 md:mx-auto md:w-full md:max-w-5xl md:px-6">
        {tab === 'saved' && (
          <>
            {visiblePlaces.length === 0 ? (
              <div className="mt-12 flex flex-col items-center gap-4 text-center">
                <Mascot mood="curious" size={120} />
                <p className="font-display text-xl font-bold text-sage-900">Nothing saved yet.</p>
                <p className="max-w-[34ch] text-[12.5px] font-semibold text-ink-soft">When you find somewhere worth going, tap the little bookmark. It’ll be right here waiting.</p>
                <button onClick={() => app.goTab('explore')} className="tap mt-2 rounded-2xl bg-sage-800 px-6 py-3.5 text-[12px] font-extrabold uppercase tracking-wider text-honey">Find somewhere first</button>
              </div>
            ) : (
              <ul className="mt-2 space-y-2.5 md:grid md:grid-cols-2 md:gap-3 md:space-y-0">
                {visiblePlaces.map(({ place }) => (
                  <li key={place.id} className="flex items-stretch gap-3 rounded-3xl border border-ink/10 bg-cream p-2 card-shadow">
                    <button className="shrink-0" onClick={() => app.openOverlay({ kind: 'place', id: place.id })} aria-label={`Open ${place.name}`}>
                      <img src={place.image} alt={place.imageAlt} loading="lazy" className="h-24 w-24 rounded-2xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                    </button>
                    <div className="flex min-w-0 flex-1 flex-col py-1">
                      <button onClick={() => app.openOverlay({ kind: 'place', id: place.id })} className="text-left">
                        <p className="font-display text-[15px] font-bold leading-snug text-sage-900 line-clamp-2">{place.name}</p>
                        <p className="mt-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">{place.area} · {formatDistance(haversineKm(refPoint, place))}</p>
                      </button>
                      <div className="mt-auto flex items-center gap-1.5 pt-2">
                        <button onClick={() => setSheetFor(place.id)} className="tap rounded-lg border border-sage-300 bg-sage-50 px-2.5 py-1.5 text-[9px] font-extrabold uppercase tracking-wider text-sage-800">+ Collection</button>
                        <button onClick={() => toggleSave(place.id)} aria-label="Remove from saved" className="tap grid h-8 w-8 place-items-center rounded-lg border border-ink/10 text-ink-soft hover:text-tangerine-deep">
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {explored.length > 0 && (
              <section className="mt-6">
                <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Previously explored</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {explored.map((p) => (
                    <button key={p.id} onClick={() => app.openOverlay({ kind: 'place', id: p.id })} className="tap max-w-[46%] truncate rounded-full border border-ink/10 bg-cream px-3 py-2 text-[10.5px] font-bold text-sage-900">
                      {p.name}
                    </button>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {tab === 'collections' && (
          <>
            {/* create */}
            <form
              className="mt-2 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const name = newCollectionName.trim();
                if (name.length < 2) return;
                createCollection(name);
                setNewCollectionName('');
                toast(`“${name}” created — start adding places`, '🗂️');
              }}
            >
              <input
                value={newCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                placeholder="New collection… e.g. ‘Road trip stops’"
                aria-label="New collection name"
                className="w-full rounded-2xl border-2 border-ink/10 bg-cream px-4 py-3 text-[13px] font-semibold text-sage-900 placeholder:text-ink/35 focus:border-sage-600"
              />
              <button type="submit" className="tap grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-tangerine text-sage-950" aria-label="Create collection">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              </button>
            </form>

            {/* filter chips */}
            <div className="-mx-5 mt-3 flex gap-2 overflow-x-auto px-5 pb-1 no-scrollbar">
              <button onClick={() => setActiveCollection('all')} className={`tap shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[11px] font-bold ${activeCollection === 'all' ? 'bg-sage-800 text-honey' : 'border border-ink/10 bg-cream text-sage-900'}`}>All saved</button>
              {collections.map((c) => {
                const n = saved.filter((s) => s.collectionIds.includes(c.id)).length;
                return (
                  <button key={c.id} onClick={() => setActiveCollection(c.id)} className={`tap shrink-0 whitespace-nowrap rounded-full px-3.5 py-2 text-[11px] font-bold ${activeCollection === c.id ? 'bg-sage-800 text-honey' : 'border border-ink/10 bg-cream text-sage-900'}`}>
                    {c.name} · {n}
                  </button>
                );
              })}
            </div>

            {/* list */}
            <ul className="mt-3 space-y-2">
              {collections.map((c) => {
                const n = saved.filter((s) => s.collectionIds.includes(c.id)).length;
                return (
                  <li key={c.id} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-cream p-3">
                    <span className="grid h-11 w-11 place-items-center rounded-2xl bg-sage-100 text-lg">🗂️</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-extrabold text-sage-900">{c.name}</p>
                      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">{n} place{n === 1 ? '' : 's'}</p>
                    </div>
                    <button onClick={() => { deleteCollection(c.id); if (activeCollection === c.id) setActiveCollection('all'); toast('Collection deleted', '🗑️'); }} className="tap grid h-9 w-9 place-items-center rounded-xl border border-ink/10 text-ink-soft hover:text-tangerine-deep" aria-label={`Delete ${c.name}`}>
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1.2 13a2 2 0 0 0 2 1.8h5.6a2 2 0 0 0 2-1.8L18 7M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7" /></svg>
                    </button>
                  </li>
                );
              })}
              {collections.length === 0 && (
                <li className="rounded-3xl border border-dashed border-ink/15 p-6 text-center">
                  <p className="font-display text-lg font-bold text-sage-900">No collections yet.</p>
                  <p className="mt-1 text-[12px] font-semibold text-ink-soft">Group your saved places into trips, moods or occasions — “Birthday spots”, “Rainy Sunday”, “Road trip east”.</p>
                </li>
              )}
            </ul>
          </>
        )}
      </main>

      {/* ── Add-to-collection sheet ── */}
      {sheetFor && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Add to collection">
          <button className="absolute inset-0 bg-sage-950/55 backdrop-blur-[2px]" onClick={() => setSheetFor(null)} aria-label="Close" />
          <div className="anim-slide-up relative rounded-t-[2rem] bg-cream p-6 pb-10">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-ink/15" />
            <p className="font-display text-lg font-bold text-sage-900">Add to a collection</p>
            <p className="text-[11px] font-semibold text-ink-soft">Tap to toggle where “{PLACE_MAP[sheetFor]?.name}” lives.</p>
            <div className="mt-3 max-h-64 space-y-2 overflow-y-auto no-scrollbar">
              {collections.map((c) => {
                const membership = saved.find((s) => s.id === sheetFor)?.collectionIds.includes(c.id) ?? false;
                return (
                  <button
                    key={c.id}
                    onClick={() => toggleInCollection(sheetFor, c.id)}
                    aria-pressed={membership}
                    className={`tap flex w-full items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left ${membership ? 'border-sage-700 bg-sage-100' : 'border-ink/10'}`}
                  >
                    <span className="text-lg">🗂️</span>
                    <span className="flex-1 text-[13px] font-bold text-sage-900">{c.name}</span>
                    <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${membership ? 'border-sage-700 bg-sage-700 text-honey' : 'border-ink/20 text-transparent'}`}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9.5 18 20 6" /></svg>
                    </span>
                  </button>
                );
              })}
              {collections.length === 0 && <p className="rounded-2xl border border-dashed border-ink/20 p-4 text-center text-[12px] font-semibold text-ink-soft">You haven’t made a collection yet — the Collections tab is where they’re born.</p>}
            </div>
            <button onClick={() => setSheetFor(null)} className="tap mt-4 w-full rounded-2xl bg-sage-800 py-3.5 font-display font-bold text-honey">Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
