import { Suspense, lazy, useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP, PLACES } from '../data/places';
import { haversineKm, formatDistance, detourMinutes, corridorBonus } from '../lib/geo';

interface Stop {
  id: string;
  km: number;
  addedMin: number;
  reason: string;
}

const MiniRouteMap = lazy(() => import('../components/MiniRouteMap'));

export default function Journey({ destId }: { destId: string }) {
  const app = useApp();
  const { refPoint, prefs, toast, startTrip, closeAllOverlays } = app;
  const dest = PLACE_MAP[destId];
  const [style, setStyle] = useState<'fastest' | 'scenic' | 'explore'>('fastest');
  const [chosenStops, setChosenStops] = useState<string[]>([]);

  const kmTotal = dest ? haversineKm(refPoint, dest) : 0;

  const baseMinutes = useMemo(() => {
    // Rough drive minutes at traffic-tolerant average speed
    const perKm = kmTotal < 10 ? 3.2 : 1.6; // urban crawl vs open road
    return Math.max(8, Math.round(kmTotal * perKm) + 6);
  }, [kmTotal]);

  const stops: Stop[] = useMemo(() => {
    if (!dest) return [];
    return PLACES.filter((p) => p.id !== dest.id)
      .filter((p) => corridorBonus(refPoint, dest, p))
      .map((p) => {
        const d = haversineKm(refPoint, p);
        const scenicWeight = (p.experiences.includes('scenic') ? 3 : 0) + (p.experiences.includes('photo') ? 2 : 0) + (p.experiences.includes('learn') ? 2 : 0) + (p.gem ? 2 : 0);
        const reason = p.experiences.includes('photo') ? 'Made for the camera' : p.experiences.includes('learn') ? 'A story worth ten minutes' : p.gem ? 'Hidden along the way' : 'A lovely detour';
        return { id: p.id, km: d, addedMin: detourMinutes(haversineKm(refPoint, p) + haversineKm(p, dest) - kmTotal), reason, scenicWeight };
      })
      .sort((a, b) => b.scenicWeight - a.scenicWeight)
      .slice(0, 3)
      .map(({ id, km, addedMin, reason }) => ({ id, km, addedMin, reason }));
  }, [dest, refPoint, kmTotal]);

  const totalDetour = chosenStops.reduce((acc, id) => acc + (stops.find((s) => s.id === id)?.addedMin ?? 0), 0);
  const etaForStyle = style === 'fastest' ? baseMinutes : Math.round(baseMinutes * 1.45) + (style === 'explore' ? totalDetour : 0);
  const selected = stops.filter((s) => chosenStops.includes(s.id));

  const googleUrl = useMemo(() => {
    if (!dest) return '#';
    const waypoints = selected.map((s) => `${PLACE_MAP[s.id].lat},${PLACE_MAP[s.id].lng}`).join('|');
    const wp = waypoints ? `&waypoints=${encodeURIComponent(waypoints)}` : '';
    return `https://www.google.com/maps/dir/?api=1&destination=${dest.lat},${dest.lng}${wp}&travelmode=driving`;
  }, [dest, selected]);

  const appleUrl = dest ? `https://maps.apple.com/?daddr=${dest.lat},${dest.lng}&dirflg=d` : '#';

  useEffect(() => { setChosenStops([]); }, [destId]);

  if (!dest) return null;

  const toggleStop = (id: string) => {
    setChosenStops((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
    const added = stops.find((s) => s.id === id)?.addedMin ?? 0;
    toast(chosenStops.includes(id) ? 'Stop removed — the fast lane is lonely but honest' : `Stop added — about +${added} min, worth it`, chosenStops.includes(id) ? '➖' : '➕');
  };

  return (
    <div className="flex h-full flex-col bg-paper">
      {/* Header */}
      <div className="relative shrink-0 overflow-hidden">
        <img src={dest.image} alt={dest.imageAlt} className="h-36 w-full object-cover md:h-48" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
        <div className="absolute inset-0 bg-gradient-to-t from-sage-950/90 via-sage-950/45 to-sage-950/20" />
        <button onClick={app.closeOverlay} aria-label="Back" className="tap absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-black/45 text-honey backdrop-blur">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="absolute bottom-3 left-4 right-4">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-apricot-soft">Getting to</p>
          <h1 className="font-display text-[22px] font-bold leading-tight text-honey">{dest.name}</h1>
        </div>
      </div>

      {prefs.notifications.drivingMode && (
        <div className="flex shrink-0 items-center gap-2 border-b border-tangerine/30 bg-tangerine/15 px-4 py-2">
          <span aria-hidden>🚗</span>
          <p className="text-[10.5px] font-bold leading-snug text-tangerine-deep">You’re in driving mode — Lexo keeps it to audio. No reading, no tapping, no exceptions.</p>
        </div>
      )}

      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-4 pt-4 md:mx-auto md:w-full md:max-w-3xl">
        <h2 className="font-display text-[19px] font-bold text-sage-900">How do you want to get there?</h2>
        <p className="text-[11.5px] font-semibold text-ink-soft">{formatDistance(kmTotal)} straight line · fastest route is never the whole story.</p>

        <Suspense fallback={<div className="mt-3 h-[150px] w-full animate-pulse rounded-2xl border border-ink/12 bg-ink/5" />}>
          <MiniRouteMap from={refPoint} to={{ lat: dest.lat, lng: dest.lng }} destName={dest.name} stopIds={selected.map((s) => ({ lat: PLACE_MAP[s.id].lat, lng: PLACE_MAP[s.id].lng }))} />
        </Suspense>

        {/* Route options */}
        <div className="mt-3 space-y-2">
          <RouteOption
            active={style === 'fastest'}
            onSelect={() => setStyle('fastest')}
            icon="⚡"
            title="Fastest route"
            body="The most practical way to reach your destination. Efficiency over elegance."
            eta={baseMinutes}
          />
          <RouteOption
            active={style === 'scenic'}
            onSelect={() => setStyle('scenic')}
            icon="🌇"
            title="Scenic route"
            body="A route that prioritises interesting scenery and the experience of the journey itself."
            eta={Math.round(baseMinutes * 1.45)}
          />
          <RouteOption
            active={style === 'explore'}
            onSelect={() => setStyle('explore')}
            icon="🧭"
            title="Explore along the way"
            body="Discover places worth stopping at along your journey. Add only what tempts you."
            eta={Math.round(baseMinutes * 1.45) + totalDetour}
          />
        </div>

        {/* Stops along the way */}
        {style === 'explore' && (
          <section className="mt-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">Worth pulling over</p>
            {stops.length === 0 && (
              <p className="mt-2 rounded-2xl border border-dashed border-ink/15 p-4 text-[12px] font-semibold text-ink-soft">
                No curated stops sit naturally on this corridor — the straight shot it is. I’ll keep looking as the field guide grows.
              </p>
            )}
            <div className="mt-2 space-y-2">
              {stops.map((s) => {
                const p = PLACE_MAP[s.id];
                const on = chosenStops.includes(s.id);
                return (
                  <div key={s.id} className={`flex items-center gap-3 rounded-2xl border-2 p-2 transition-colors ${on ? 'border-sage-700 bg-sage-50' : 'border-ink/10 bg-cream'}`}>
                    <img src={p.image} alt={p.imageAlt} loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-extrabold text-sage-900">{p.name}</p>
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink-soft">{s.reason}</p>
                      <p className="mt-0.5 text-[10.5px] font-extrabold text-tangerine-deep">+{s.addedMin} min detour</p>
                    </div>
                    <button
                      onClick={() => toggleStop(s.id)}
                      aria-pressed={on}
                      className={`tap grid h-9 w-9 shrink-0 place-items-center rounded-xl font-black ${on ? 'bg-sage-800 text-honey' : 'border-2 border-sage-800 text-sage-800'}`}
                      aria-label={on ? `Remove ${p.name} from route` : `Add ${p.name} as a stop`}
                    >
                      {on ? '✓' : '+'}
                    </button>
                  </div>
                );
              })}
            </div>
            {totalDetour > 0 && (
              <p className="mt-2 text-center text-[11px] font-bold text-sage-800">Total added adventure: ≈ {totalDetour} minutes.</p>
            )}
          </section>
        )}

        <p className="mt-4 rounded-2xl border border-ink/10 bg-cream p-3 text-[10px] font-semibold leading-relaxed text-ink-soft">
          Lexo doesn’t silently re-route you and never will. You decide whether the additional experience is worth the time — every metre of this journey is yours.
        </p>
      </main>

      {/* Handoff */}
      <footer className="shrink-0 border-t border-ink/10 bg-cream px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <div className="mx-auto w-full max-w-3xl">
          <button
            onClick={() => {
              startTrip(dest.id, style, style === 'explore' ? chosenStops : [], etaForStyle, refPoint);
              toast('Trip started — I’ll watch the road with you', '🚗');
              closeAllOverlays();
            }}
            className="tap flex w-full items-center justify-center gap-2 rounded-2xl bg-tangerine py-4 font-display text-[16px] font-bold text-honey"
          >
            Start trip in Lexo
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></svg>
          </button>
          <div className="mt-1.5 flex items-center justify-center gap-4">
            <a href={googleUrl} target="_blank" rel="noopener noreferrer" className="tap py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft underline underline-offset-2 hover:text-sage-900">Google Maps →</a>
            <a href={appleUrl} target="_blank" rel="noopener noreferrer" className="tap py-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft underline underline-offset-2 hover:text-sage-900">Apple Maps →</a>
          </div>
          <p className="mt-1 text-center text-[9px] font-semibold text-ink-soft/75">Start the trip and Lexo tracks your journey in-app — live distance, ETA and arrival. Google Maps remains available if you’d rather hand off.</p>
        </div>
      </footer>
    </div>
  );
}

function RouteOption({ active, onSelect, icon, title, body, eta }: {
  active: boolean; onSelect: () => void; icon: string; title: string; body: string; eta: number;
}) {
  return (
    <button
      onClick={onSelect}
      aria-pressed={active}
      className={`tap flex w-full items-center gap-3 rounded-3xl border-2 p-3 text-left transition-colors ${active ? 'border-tangerine bg-apricot-soft/25 card-shadow' : 'border-ink/10 bg-cream'}`}
    >
      <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sage-100 text-xl">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[13px] font-extrabold text-sage-900">{title}</span>
        <span className="mt-0.5 block text-[10.5px] font-semibold leading-snug text-ink-soft">{body}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block font-display text-[17px] font-bold leading-none text-sage-900">{eta}<span className="text-[10px]">m</span></span>
        <span className="mt-1 block text-[8px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">approx</span>
      </span>
    </button>
  );
}
