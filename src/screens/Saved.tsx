import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP, CATEGORY_META } from '../data/places';
import { haversineKm, formatDistance, estimateDrive } from '../lib/geo';
import { loadHistory } from '../lib/storage';
import Mascot from '../components/Mascot';
import type { Place } from '../types';

export default function Saved() {
  const app = useApp();
  const { saved, collections, refPoint, toggleSave, createCollection, toggleInCollection, deleteCollection, toast } = app;
  const [sheetFor, setSheetFor] = useState<string | null>(null); // place id being assigned
  const [newCollectionName, setNewCollectionName] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [activeCollection, setActiveCollection] = useState<string | 'all'>('all');
  const [sort, setSort] = useState<'recent' | 'az'>('recent');
  const [desktopTab, setDesktopTab] = useState<'places' | 'collections'>('places');

  const savedPlaces = useMemo(
    () => saved.map((s) => ({ s, place: PLACE_MAP[s.id] })).filter((x) => x.place),
    [saved],
  );
  const visiblePlaces = useMemo(() => {
    const filtered = activeCollection === 'all' ? savedPlaces : savedPlaces.filter(({ s }) => s.collectionIds.includes(activeCollection));
    return sort === 'az' ? [...filtered].sort((a, b) => a.place.name.localeCompare(b.place.name)) : filtered;
  }, [savedPlaces, activeCollection, sort]);
  const explored = useMemo(
    () => loadHistory().slice(0, 10).map((h) => PLACE_MAP[h.id]).filter((p): p is Place => Boolean(p)),
    [],
  );
  /** Cover collage fodder per collection — real first-saved place wins. */
  const collectionCards = useMemo(
    () =>
      collections.map((c) => {
        const members = savedPlaces.filter(({ s }) => s.collectionIds.includes(c.id));
        return { collection: c, count: members.length, cover: members[0]?.place ?? null };
      }),
    [collections, savedPlaces],
  );

  return (
    <>
      <div className="flex h-full flex-col bg-paper lg:hidden">
      {/* Nav row — frame 08: quiet label left, sage plus right */}
      <header className="shrink-0 px-5 pb-1 pt-4 md:mx-auto md:w-full md:max-w-5xl md:px-6 md:pt-6">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-ink-soft">Saved</span>
          <button onClick={() => app.goTab('explore')} aria-label="Find more places to save" className="tap grid h-10 w-10 place-items-center rounded-full bg-figma-sage text-ink">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          </button>
        </div>
        <h1 className="mt-2 font-display text-[32px] font-bold leading-[1.05] tracking-[-0.03em] text-ink">For another day.</h1>
        <p className="mt-1 text-[12.5px] font-medium text-ink-soft">Good discoveries are worth keeping.</p>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-6 md:mx-auto md:w-full md:max-w-5xl md:px-6">
        {/* ── Your collections — 2-up photo cards like frame 08 ── */}
        <div className="mt-4 flex items-end justify-between">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">Your collections</h2>
        </div>
        <div className="mt-2 grid grid-cols-2 gap-3">
          {collectionCards.slice(0, 4).map(({ collection, count, cover }) => {
            const active = activeCollection === collection.id;
            return (
              <button
                key={collection.id}
                onClick={() => setActiveCollection(active ? 'all' : collection.id)}
                aria-pressed={active}
                className={`tap overflow-hidden rounded-3xl bg-cream text-left card-shadow transition-all ${active ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''}`}
              >
                <span className="block h-28 w-full overflow-hidden bg-figma-sage">
                  {cover ? (
                    <img src={cover.image} alt="" loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-3xl" aria-hidden>🗂️</span>
                  )}
                </span>
                <span className="block px-3 pb-3 pt-2.5">
                  <span className="block truncate text-[13.5px] font-bold text-ink">{collection.name}</span>
                  <span className="mt-0.5 block text-[10.5px] font-medium text-ink-soft">{count} place{count === 1 ? '' : 's'}</span>
                </span>
              </button>
            );
          })}
          {/* New-collection tile */}
          <button onClick={() => setShowCreate((v) => !v)} aria-expanded={showCreate} className="tap flex h-full min-h-[7.5rem] flex-col items-center justify-center gap-1.5 rounded-3xl border-2 border-dashed border-ink/15 bg-transparent text-ink-soft">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            <span className="text-[11px] font-bold">New collection</span>
          </button>
        </div>
        {showCreate && (
          <form
            className="mt-2 flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const name = newCollectionName.trim();
              if (name.length < 2) return;
              createCollection(name);
              setNewCollectionName('');
              setShowCreate(false);
              toast(`“${name}” created — start adding places`, '🗂️');
            }}
          >
            <input
              value={newCollectionName}
              onChange={(e) => setNewCollectionName(e.target.value)}
              placeholder="New collection… e.g. ‘Road trip stops’"
              aria-label="New collection name"
              autoFocus
              className="w-full rounded-2xl border border-ink/10 bg-cream px-4 py-3 text-[13px] font-semibold text-ink placeholder:text-ink/35 focus:border-ink/30"
            />
            <button type="submit" className="tap grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink text-paper" aria-label="Create collection">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
            </button>
          </form>
        )}
        {activeCollection !== 'all' && (
          <button onClick={() => setActiveCollection('all')} className="tap mt-2 text-[11px] font-bold text-ink-soft underline underline-offset-4">Clear collection filter</button>
        )}

        {/* ── All saved places — list rows like frame 08 ── */}
        <div className="mt-5 flex items-end justify-between">
          <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">All saved places</h2>
          {savedPlaces.length > 4 && (
            <button onClick={() => setActiveCollection('all')} className="text-[11px] font-semibold text-ink-soft">View all {savedPlaces.length}</button>
          )}
        </div>

        {visiblePlaces.length === 0 ? (
          <div className="mt-10 flex flex-col items-center gap-4 text-center">
            <Mascot mood="curious" size={110} />
            <p className="font-display text-xl font-bold text-ink">Nothing saved yet.</p>
            <p className="max-w-[34ch] text-[12.5px] font-semibold text-ink-soft">When you find somewhere worth going, tap the little bookmark. It’ll be right here waiting.</p>
            <button onClick={() => app.goTab('explore')} className="tap mt-2 rounded-2xl bg-ink px-6 py-3.5 text-[12px] font-extrabold uppercase tracking-wider text-paper">Find somewhere first</button>
          </div>
        ) : (
          <ul className="mt-2 space-y-2.5">
            {visiblePlaces.map(({ place }) => {
              const km = haversineKm(refPoint, place);
              return (
                <li key={place.id} className="flex items-center gap-3 rounded-3xl bg-cream p-2.5 card-shadow">
                  <button className="shrink-0" onClick={() => app.openOverlay({ kind: 'place', id: place.id })} aria-label={`Open ${place.name}`}>
                    <img src={place.image} alt={place.imageAlt} loading="lazy" className="h-[72px] w-[72px] rounded-2xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                  </button>
                  <button onClick={() => app.openOverlay({ kind: 'place', id: place.id })} className="min-w-0 flex-1 text-left">
                    <span className="block truncate font-display text-[16px] font-bold leading-snug text-ink">{place.name}</span>
                    <span className="mt-0.5 block text-[10px] font-medium uppercase tracking-[0.12em] text-ink-soft">{CATEGORY_META[place.categories[0]].label} · {estimateDrive(km)} drive</span>
                  </button>
                  <button onClick={() => setSheetFor(place.id)} className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink-soft" aria-label={`Add ${place.name} to a collection`} title="Add to collection">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M3 7a2 2 0 0 1 2-2h4l2.5 2.5H19a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /></svg>
                  </button>
                  <button onClick={() => toggleSave(place.id)} aria-label={`Remove ${place.name} from saved`} className="tap grid h-10 w-10 shrink-0 place-items-center rounded-full text-ink">
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round"><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg>
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {/* Manage collections — small, below the fold */}
        {collectionCards.length > 0 && (
          <section className="mt-5">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-soft">Manage collections</p>
            <ul className="mt-1.5 flex flex-wrap gap-2">
              {collectionCards.map(({ collection, count }) => (
                <li key={collection.id} className="flex items-center gap-2 rounded-full border border-ink/10 bg-cream py-1.5 pl-3 pr-1.5">
                  <span className="text-[11px] font-bold text-ink">{collection.name} · {count}</span>
                  <button onClick={() => { deleteCollection(collection.id); if (activeCollection === collection.id) setActiveCollection('all'); toast('Collection deleted', '🗑️'); }} className="tap grid h-6 w-6 place-items-center rounded-full text-ink-soft hover:text-ink" aria-label={`Delete ${collection.name}`}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}

        {explored.length > 0 && (
          <section className="mt-5">
            <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-soft">Previously explored</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {explored.map((p) => (
                <button key={p.id} onClick={() => app.openOverlay({ kind: 'place', id: p.id })} className="tap max-w-[46%] truncate rounded-full border border-ink/10 bg-cream px-3 py-2 text-[10.5px] font-bold text-ink">
                  {p.name}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Peach reassurance strip — frame 08 */}
        <div className="mt-5 flex items-center gap-3 rounded-3xl bg-apricot-soft p-4">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden className="shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
          <p className="text-[12px] font-medium leading-snug text-ink">No rush. These little adventures can wait.</p>
        </div>
      </main>

      </div>

      {/* ── Desktop layout — Aspen desktop Saved frame ── */}
      <div className="hidden h-full flex-col overflow-y-auto no-scrollbar bg-paper px-8 py-6 lg:flex">
        <div className="flex items-end justify-between gap-6">
          <div>
            <h1 className="font-display text-[40px] font-bold leading-[1.02] tracking-[-0.03em] text-ink">For another day.</h1>
            <p className="mt-1.5 text-[12.5px] font-medium text-ink-soft">Good discoveries are worth keeping. Your little adventures, all in one place.</p>
          </div>
          <button onClick={() => { setShowCreate((v) => !v); setDesktopTab('collections'); }} className="tap h-13 shrink-0 rounded-2xl bg-ink px-6 py-3.5 font-display text-[13px] font-bold text-paper">Create a collection</button>
        </div>

        {/* Your collections — wide photo cards */}
        <h2 className="mt-6 font-display text-[19px] font-bold tracking-[-0.01em] text-ink">Your collections</h2>
        <div className="mt-2 grid grid-cols-2 gap-4">
          {collectionCards.map(({ collection, count, cover }) => {
            const active = activeCollection === collection.id;
            return (
              <button
                key={collection.id}
                onClick={() => setActiveCollection(active ? 'all' : collection.id)}
                aria-pressed={active}
                className={`tap overflow-hidden rounded-[24px] bg-cream text-left card-shadow transition-all ${active ? 'ring-2 ring-ink' : ''}`}
              >
                <span className="block h-44 w-full overflow-hidden bg-figma-sage">
                  {cover ? (
                    <img src={cover.image} alt="" loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  ) : (
                    <span className="grid h-full w-full place-items-center text-4xl" aria-hidden>🗂️</span>
                  )}
                </span>
                <span className="flex items-baseline justify-between gap-3 px-5 py-4">
                  <span className="truncate font-display text-[19px] font-bold text-ink">{collection.name}</span>
                  <span className="shrink-0 text-[11px] font-medium text-ink-soft">{count} place{count === 1 ? '' : 's'}</span>
                </span>
              </button>
            );
          })}
          {collectionCards.length === 0 && (
            <button onClick={() => setDesktopTab('collections')} className="tap flex h-56 flex-col items-center justify-center gap-2 rounded-[24px] border-2 border-dashed border-ink/15 text-ink-soft">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
              <span className="text-[12px] font-bold">Create your first collection</span>
            </button>
          )}
        </div>

        {/* Tabs: All saved places / Collections + sort */}
        <div className="mt-6 flex items-end justify-between border-b border-ink/10 pb-0">
          <div className="flex items-center gap-6" role="tablist" aria-label="Saved view">
            {(['places', 'collections'] as const).map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={desktopTab === t}
                onClick={() => setDesktopTab(t)}
                className={`-mb-px flex items-center gap-2 border-b-2 pb-3 text-[13px] font-bold ${desktopTab === t ? 'border-ink text-ink' : 'border-transparent text-ink-soft hover:text-ink'}`}
              >
                {t === 'places' ? 'All saved places' : 'Collections'}
                {t === 'places' && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-figma-sage px-1.5 text-[10px] font-bold text-ink">{savedPlaces.length}</span>}
              </button>
            ))}
          </div>
          <button onClick={() => setSort((v) => (v === 'recent' ? 'az' : 'recent'))} className="pb-3 text-[11.5px] font-semibold text-ink-soft underline underline-offset-4">
            {sort === 'recent' ? 'Recently saved' : 'Name A–Z'}
          </button>
        </div>

        {desktopTab === 'places' ? (
          visiblePlaces.length === 0 ? (
            <div className="mt-12 flex flex-col items-center gap-4 text-center">
              <Mascot mood="curious" size={110} />
              <p className="font-display text-xl font-bold text-ink">Nothing saved yet.</p>
              <p className="max-w-[40ch] text-[12.5px] font-semibold text-ink-soft">When you find somewhere worth going, tap the little bookmark. It’ll be right here waiting.</p>
              <button onClick={() => app.goTab('explore')} className="tap mt-2 rounded-2xl bg-ink px-6 py-3.5 text-[12px] font-extrabold uppercase tracking-wider text-paper">Find somewhere first</button>
            </div>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-4 pb-6 xl:grid-cols-4">
              {visiblePlaces.map(({ place, s }) => {
                const km = haversineKm(refPoint, place);
                const firstCollection = collections.find((c) => s.collectionIds.includes(c.id));
                return (
                  <li key={place.id} className="relative overflow-hidden rounded-[24px] bg-cream card-shadow">
                    <button onClick={() => app.openOverlay({ kind: 'place', id: place.id })} className="block h-44 w-full" aria-label={`Open ${place.name}`}>
                      <img src={place.image} alt={place.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                    </button>
                    <button onClick={() => toggleSave(place.id)} aria-label={`Remove ${place.name} from saved`} className="tap absolute right-3 top-3 grid h-10 w-10 place-items-center rounded-full bg-paper text-ink shadow-md">
                      <svg width="17" height="17" viewBox="0 0 24 24" fill="var(--color-ink)" stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg>
                    </button>
                    <div className="p-4">
                      <button onClick={() => app.openOverlay({ kind: 'place', id: place.id })} className="block text-left">
                        <span className="block font-display text-[17px] font-bold leading-snug text-ink">{place.name}</span>
                        <span className="mt-0.5 block text-[10.5px] font-medium text-ink-soft">{place.area.split('·')[0].trim()}</span>
                        <span className="mt-1 block text-[9.5px] font-semibold uppercase tracking-[0.1em] text-ink-soft">{formatDistance(km)} · {estimateDrive(km)} drive</span>
                      </button>
                      {firstCollection && (
                        <button onClick={() => setActiveCollection(firstCollection.id)} className="tap mt-2 inline-flex rounded-full bg-figma-sage px-3 py-1.5 text-[9.5px] font-bold text-ink">{firstCollection.name}</button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )
        ) : (
          <div className="mt-4 pb-6">
            {showCreate && (
              <form
                className="flex max-w-xl items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  const name = newCollectionName.trim();
                  if (name.length < 2) return;
                  createCollection(name);
                  setNewCollectionName('');
                  setShowCreate(false);
                  toast(`“${name}” created — start adding places`, '🗂️');
                }}
              >
                <input
                  value={newCollectionName}
                  onChange={(e) => setNewCollectionName(e.target.value)}
                  placeholder="New collection… e.g. ‘Road trip stops’"
                  aria-label="New collection name"
                  autoFocus
                  className="w-full rounded-2xl border border-ink/10 bg-cream px-4 py-3 text-[13px] font-semibold text-ink placeholder:text-ink/35 focus:border-ink/30"
                />
                <button type="submit" className="tap grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-ink text-paper" aria-label="Create collection">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                </button>
              </form>
            )}
            <ul className="mt-3 grid max-w-3xl grid-cols-2 gap-3">
              {collectionCards.map(({ collection, count }) => (
                <li key={collection.id} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-cream p-3">
                  <span className="grid h-12 w-12 place-items-center rounded-2xl bg-figma-sage text-xl">🗂️</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-bold text-ink">{collection.name}</span>
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-ink-soft">{count} place{count === 1 ? '' : 's'}</span>
                  </span>
                  <button onClick={() => { deleteCollection(collection.id); if (activeCollection === collection.id) setActiveCollection('all'); toast('Collection deleted', '🗑️'); }} className="tap grid h-9 w-9 place-items-center rounded-xl text-ink-soft hover:text-ink" aria-label={`Delete ${collection.name}`}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1.2 13a2 2 0 0 0 2 1.8h5.6a2 2 0 0 0 2-1.8L18 7M9 7V4.8A.8.8 0 0 1 9.8 4h4.4a.8.8 0 0 1 .8.8V7" /></svg>
                  </button>
                </li>
              ))}
              {collectionCards.length === 0 && !showCreate && (
                <li className="col-span-2 rounded-3xl border border-dashed border-ink/15 p-6 text-center">
                  <p className="font-display text-lg font-bold text-ink">No collections yet.</p>
                  <p className="mt-1 text-[12px] font-semibold text-ink-soft">Group saved places into trips, moods or occasions.</p>
                  <button onClick={() => setShowCreate(true)} className="tap mt-3 rounded-2xl bg-ink px-5 py-3 text-[11px] font-bold uppercase tracking-wider text-paper">Create a collection</button>
                </li>
              )}
            </ul>
          </div>
        )}
      </div>

      {/* ── Add-to-collection sheet ── */}
      {sheetFor && (
        <div className="absolute inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Add to collection">
          <button className="absolute inset-0 bg-sage-950/55 backdrop-blur-[2px]" onClick={() => setSheetFor(null)} aria-label="Close" />
          <div className="anim-slide-up relative rounded-t-[2rem] bg-cream p-6 pb-10">
            <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-ink/15" />
            <p className="font-display text-lg font-bold text-ink">Add to a collection</p>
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
                    <span className="flex-1 text-[13px] font-bold text-ink">{c.name}</span>
                    <span className={`grid h-6 w-6 place-items-center rounded-full border-2 ${membership ? 'border-sage-700 bg-sage-700 text-paper' : 'border-ink/20 text-transparent'}`}>
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9.5 18 20 6" /></svg>
                    </span>
                  </button>
                );
              })}
              {collections.length === 0 && <p className="rounded-2xl border border-dashed border-ink/20 p-4 text-center text-[12px] font-semibold text-ink-soft">You haven’t made a collection yet — the “New collection” tile up top is where they’re born.</p>}
            </div>
            <button onClick={() => setSheetFor(null)} className="tap mt-4 w-full rounded-2xl bg-ink py-3.5 font-display font-bold text-paper">Done</button>
          </div>
        </div>
      )}
    </>
  );
}