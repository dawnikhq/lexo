import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { fetchLiveSpots, liveKindIcon, liveKindLabel, type LiveSpot } from '../lib/live';
import { rankLiveSpots, type LiveScore } from '../lib/personalize';

type RankedSpot = LiveSpot & LiveScore;

/**
 * For you, right now — live finds from OpenStreetMap near the anchor,
 * reordered by the onboarding discovery profile (deterministic, on-device,
 * never invented). Azure framing + "Live · unverified" always; the
 * hand-checked world guide outranks these everywhere.
 */
export default function LiveForYou({ limit = 8, compact = false }: { limit?: number; compact?: boolean }) {
  const app = useApp();
  const { refPoint, refLabel, profile, openChat, setChatSeed } = app;
  const [state, setState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [spots, setSpots] = useState<RankedSpot[]>([]);

  useEffect(() => {
    const ctl = new AbortController();
    setState('loading');
    fetchLiveSpots(refPoint, { radiusKm: 20, signal: ctl.signal })
      .then((list) => {
        const ranked = rankLiveSpots(list, profile).slice(0, limit);
        setSpots(ranked);
        setState(ranked.length ? 'ready' : 'empty');
      })
      .catch(() => setState('error'));
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refPoint.lat, refPoint.lng, limit]);

  const askLexo = (spot: RankedSpot) => {
    setChatSeed(`Live find near my anchor: ${spot.name} (${liveKindLabel(spot.kind)}, about ${spot.km < 1 ? 'under a kilometre' : `${spot.km.toFixed(1)} km`} away). What is it, and is it worth a stop? Be honest — you've never hand-checked it.`);
    openChat(null);
  };

  return (
    <section className="mt-5 px-4" aria-label="Live places for you from OpenStreetMap">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <p aria-hidden className="text-lg leading-none">📡</p>
            <h2 className="font-display text-[17px] font-extrabold leading-tight text-ink">For you · live around {refLabel.split(',')[0]}</h2>
          </div>
          <span className="rounded-full border border-[#1A73E8]/25 bg-[#1A73E8]/8 px-3 py-1 text-[7px] font-extrabold uppercase tracking-[0.16em] text-[#1A73E8]">Live · OpenStreetMap · unverified</span>
        </div>

        {state === 'loading' && (
          <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-4" aria-hidden>
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-24 animate-pulse rounded-2xl border border-ink/8 bg-ink/5" />
            ))}
          </div>
        )}
        {state === 'error' && (
          <p className="mt-2 rounded-2xl border border-ink/8 bg-cream px-4 py-3 text-[11px] font-semibold text-ink-soft">Live radar can’t reach OpenStreetMap right now — the world guide still works, and the radar catches up when you’re back online.</p>
        )}
        {state === 'empty' && (
          <p className="mt-2 rounded-2xl border border-ink/8 bg-cream px-4 py-3 text-[11px] font-semibold text-ink-soft">OpenStreetMap doesn’t know a named place within 20 km of {refLabel} yet — likely under-mapped, not empty. Ask me anyway.</p>
        )}
        {state === 'ready' && (
          <div className={`mt-2 grid grid-cols-2 gap-2 ${compact ? 'md:grid-cols-4' : 'md:grid-cols-3 lg:grid-cols-4'}`}>
            {spots.map((spot) => (
              <div key={spot.id} className="flex flex-col rounded-2xl border border-[#1A73E8]/15 bg-white/70 p-3">
                <p className="flex items-center justify-between gap-2 text-[6.5px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">
                  <span aria-hidden className="text-base leading-none">{liveKindIcon(spot.kind)}</span>
                  <span className="truncate">{liveKindLabel(spot.kind)} · {spot.km < 1 ? '<1 km' : `${spot.km < 10 ? spot.km.toFixed(1) : Math.round(spot.km)} km`}</span>
                </p>
                <p className="mt-1 line-clamp-2 font-display text-[12.5px] font-bold leading-snug text-ink">{spot.name}</p>
                {spot.reason && <p className="mt-0.5 line-clamp-1 text-[7.5px] font-bold uppercase tracking-[0.08em] text-[#1A73E8]">Because of {spot.reason}</p>}
                <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                  <button onClick={() => askLexo(spot)} className="tap rounded-lg bg-[#1A73E8] px-2 py-1.5 text-[7.5px] font-extrabold uppercase tracking-[0.12em] text-white">Ask Lexo →</button>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer" className="tap rounded-lg border border-ink/10 bg-cream px-2 py-1.5 text-[7.5px] font-extrabold uppercase tracking-[0.12em] text-ink">Maps ↗</a>
                  {spot.notable && <span className="rounded-full bg-[#1A73E8]/10 px-2 py-1.5 text-[7px] font-extrabold uppercase tracking-[0.1em] text-[#1A73E8]">✦ Wiki</span>}
                </div>
              </div>
            ))}
          </div>
        )}
        <p className="mt-1.5 px-0.5 text-[7px] font-semibold uppercase tracking-[0.16em] text-ink-soft/70">Live at openstreetmap.org · shown from your anchor — distances are straight-line</p>
      </div>
    </section>
  );
}
