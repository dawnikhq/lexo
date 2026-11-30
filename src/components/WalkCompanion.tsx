import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { placeRating } from '../lib/storage';
import { peekCachedLiveSpots, liveKindIcon, liveKindLabel } from '../lib/live';
import InferenceTag from './InferenceTag';

/**
 * Walking companion — the on-foot layer over the Map tab.
 * Live proximity discovery: curated places within ~1.5 km are listed in the
 * near-me sheet; as you walk, Lexo pops a card for the gems along the way.
 * Voice stays reserved for high-rated places (same rule as the driving co-pilot).
 */
export default function WalkCompanion() {
  const app = useApp();
  const { walkMode, walkCards, walkFix, refPoint, refLabel, endWalk, dismissWalkCard, openOverlay, voiceOn, setVoiceOn } = app;
  const [listOpen, setListOpen] = useState(true);
  const [now, setNow] = useState(() => Date.now());

  // Auto-dismiss callout cards after 9 seconds
  useEffect(() => {
    if (!walkMode) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [walkMode]);
  useEffect(() => {
    for (const c of walkCards) {
      if (now - c.ts > 9000) dismissWalkCard(c.id);
    }
  }, [now, walkCards, dismissWalkCard]);

  const origin = walkFix ?? refPoint;
  const near = useMemo(
    () => peekCachedLiveSpots(origin, 1.5).slice(0, 6),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [origin.lat, origin.lng],
  );

  if (!walkMode) return null;

  const visibleCards = [...walkCards].slice(-2);

  return (
    <div className="pointer-events-none absolute inset-0 z-[600]" role="region" aria-label="Walking companion">
      {/* ── Banner: companion status + controls ── */}
      <div className="absolute left-3 right-3 top-3 flex items-center gap-2">
        <div className="pointer-events-auto flex min-w-0 flex-1 items-center gap-2 rounded-2xl bg-sage-950/90 py-2 pl-2.5 pr-3 text-honey shadow-2xl backdrop-blur">
          <span className="relative grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sage-800" aria-hidden>
            <span className="absolute inline-flex h-3 w-3 animate-ping rounded-full bg-tangerine/70" />
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="relative text-apricot-soft"><circle cx="13" cy="4.5" r="1.6" fill="currentColor" stroke="none" /><path d="M13.5 8 10 20M10 11l-3 3M13.5 8l3 2.5 2.5.5M10 11l4.5-.5L17 14" /></svg>
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-[11.5px] font-extrabold leading-tight">Walking with Lexo</p>
            <p className="truncate text-[8.5px] font-bold uppercase tracking-[0.16em] text-honey/60">{walkFix ? 'Live location' : `Near ${refLabel} · allow location for live mode`}</p>
          </div>
          <button
            onClick={() => setVoiceOn(!voiceOn)}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? 'Mute Lexo' : 'Let Lexo speak'}
            className={`tap shrink-0 rounded-xl border p-2 ${voiceOn ? 'border-tangerine/60 text-apricot-soft' : 'border-honey/20 text-honey/50'}`}
          >
            {voiceOn
              ? <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7" /></svg>
              : <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="m22 9-6 6M16 9l6 6" /></svg>}
          </button>
          <button onClick={endWalk} className="tap shrink-0 rounded-xl bg-tangerine px-3 py-2 text-[9.5px] font-extrabold uppercase tracking-[0.14em] text-honey">End</button>
        </div>
      </div>

      {/* ── Callout cards (stack of up to 2, auto-dismiss) ── */}
      <div className="absolute bottom-[46%] left-3 right-3 space-y-2 md:right-auto md:w-[380px]">
        {visibleCards.map((c) => {
          const live = peekCachedLiveSpots(origin, 2).find((s) => s.id === c.placeId);
          if (live) {
            return (
              <article key={c.id} className="pointer-events-auto anim-fade-up overflow-hidden rounded-2xl border border-[#1A73E8]/25 bg-white/97 shadow-2xl backdrop-blur">
                <div className="flex gap-2.5 p-2">
                  <span aria-hidden className="grid h-[64px] w-[64px] shrink-0 place-items-center rounded-xl bg-[#1A73E8]/8 text-2xl">{liveKindIcon(live.kind)}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <a href={`https://www.google.com/maps/search/?api=1&query=${live.lat},${live.lng}`} target="_blank" rel="noreferrer" className="block text-left font-display text-[13px] font-bold leading-tight text-sage-900 hover:underline">{live.name}</a>
                      <button onClick={() => dismissWalkCard(c.id)} aria-label="Dismiss" className="tap h-6 w-6 shrink-0 rounded-full text-[12px] font-black leading-6 text-ink-soft">✕</button>
                    </div>
                    <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.16em] text-[#1A73E8]">Live · {liveKindLabel(live.kind)} · {live.km < 1 ? '<1 km' : `${live.km.toFixed(1)} km`} · unverified</p>
                    {c.text && <p className="mt-1 text-[10.5px] font-semibold leading-snug text-ink">{c.text}</p>}
                  </div>
                </div>
              </article>
            );
          }
          const place = PLACE_MAP[c.placeId];
          if (!place) return null;
          const rating = placeRating(place.id);
          return (
            <article key={c.id} className="pointer-events-auto anim-fade-up overflow-hidden rounded-2xl border border-sage-200 bg-cream/97 shadow-2xl backdrop-blur">
              <div className="flex gap-2.5 p-2">
                <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="tap relative h-[74px] w-[74px] shrink-0 overflow-hidden rounded-xl" aria-label={`Open ${place.name}`}>
                  <img src={place.image} alt={place.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                  {place.gem && <span aria-hidden className="absolute right-1 top-1 grid h-5 w-5 place-items-center rounded-full bg-honey/90 text-[10px]">💎</span>}
                </button>
                <div className="min-w-0 flex-1">
                  <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="block text-left font-display text-[13px] font-bold leading-tight text-sage-900">{place.name}</button>
                  <p className="text-[8px] font-bold uppercase tracking-[0.16em] text-ink-soft">{place.area}</p>
                  {rating.avg != null && (
                    <p className="mt-0.5 text-[9.5px] font-extrabold text-tangerine-deep">★ {rating.avg.toFixed(1)} <span className="font-bold text-ink-soft">({rating.count})</span></p>
                  )}
                  <div className="mt-0.5 flex items-center gap-1.5">
                    {c.source && <InferenceTag source={c.source} />}
                  </div>
                </div>
                <button onClick={() => dismissWalkCard(c.id)} aria-label="Dismiss" className="tap h-7 w-7 shrink-0 self-start rounded-full text-[13px] font-black leading-7 text-ink-soft">✕</button>
              </div>
              <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="block w-full border-t border-ink/8 px-3 py-1.5 text-left text-[10.5px] font-semibold leading-snug text-ink hover:bg-parchment/60">{c.text}</button>
            </article>
          );
        })}
      </div>

      {/* ── Near-me sheet ── */}
      <div className="absolute inset-x-0 bottom-0 pointer-events-auto">
        <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-t-3xl border-t border-ink/10 bg-paper/97 shadow-2xl backdrop-blur">
          <button onClick={() => setListOpen((v) => !v)} aria-expanded={listOpen} className="flex w-full items-center gap-2 px-4 pb-1.5 pt-2.5 text-left">
            <span aria-hidden className="text-[15px]">👣</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[11.5px] font-extrabold text-sage-900">Near you now</span>
              <span className="block text-[8px] font-bold uppercase tracking-[0.16em] text-ink-soft">{near.length === 0 ? 'No named live spots within 1.5 km — the streets stay honest and unwritten' : `${near.length} live spot${near.length === 1 ? '' : 's'} within 1.5 km · real-time · unverified`}</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 text-ink-soft transition-transform ${listOpen ? '' : 'rotate-180'}`}><path d="m6 9 6 6 6-6" /></svg>
          </button>
          {listOpen && (
            <div className="max-h-[34vh] overflow-y-auto no-scrollbar px-3 pb-[max(0.8rem,env(safe-area-inset-bottom))]">
              {near.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-ink/15 p-3 text-[11px] font-semibold text-ink-soft">Nothing named within 1.5 km on OpenStreetMap yet — walk on; the live radar keeps listening.</p>
              ) : (
                <div className="space-y-1.5 pb-1">
                  {near.map((spot) => (
                    <a key={spot.id} href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer" className="tap flex w-full items-center gap-2.5 rounded-2xl border border-[#1A73E8]/20 bg-cream p-1.5 text-left hover:border-[#1A73E8]/50">
                      <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[#1A73E8]/8 text-2xl">{liveKindIcon(spot.kind)}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[11px] font-extrabold text-sage-900">{spot.name}</span>
                        <span className="block text-[8px] font-bold uppercase tracking-[0.14em] text-[#1A73E8]">Live · {liveKindLabel(spot.kind)} · unverified</span>
                      </span>
                      <span className="shrink-0 rounded-full bg-[#1A73E8]/10 px-2 py-1 text-[9px] font-extrabold text-[#1A73E8]">{spot.km < 1 ? `${Math.round(spot.km * 1000)} m` : `${spot.km.toFixed(1)} km`}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
