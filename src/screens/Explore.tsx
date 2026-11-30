import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { useLiveSpots } from '../lib/useLiveSpots';
import { liveKindIcon, liveKindLabel, searchLiveSpots, type LiveKind, type LiveSpot } from '../lib/live';

const FEELINGS = [
  { id: 'peaceful', title: 'A little peace', sub: 'Somewhere calm and quiet.', fill: 'bg-figma-sage', kinds: ['park', 'natural', 'viewpoint'] as LiveKind[] },
  { id: 'beautiful', title: 'Something beautiful', sub: 'A view worth finding.', fill: 'bg-apricot-soft', kinds: ['viewpoint', 'natural', 'attraction'] as LiveKind[] },
  { id: 'wonder', title: 'A little wonder', sub: 'A story to take home.', fill: 'bg-apricot-soft', kinds: ['historic', 'museum'] as LiveKind[] },
  { id: 'different', title: 'Something different', sub: 'Let curiosity decide.', fill: 'bg-figma-sage', kinds: ['artwork', 'historic'] as LiveKind[] },
] as const;

type FeelingId = (typeof FEELINGS)[number]['id'];

function FeelingIcon({ id }: { id: FeelingId }) {
  const common = { width: 26, height: 26, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--color-ink)', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true };
  switch (id) {
    case 'peaceful':
      return <svg {...common}><path d="M5 19C5 9 11 5 20 5c0 10-5 14-13 14" /><path d="M5 19c3.5-6.5 8-10.5 12.5-13" stroke="var(--color-sage-500)" /></svg>;
    case 'beautiful':
      return <svg {...common}><circle cx="12" cy="12" r="4.4" /><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.3 5.3l1.8 1.8M17 17l1.7 1.7M18.7 5.3 17 7M7 17l-1.8 1.7" /></svg>;
    case 'wonder':
      return <svg {...common}><path d="M5 20V11a7 7 0 0 1 14 0v9" /><path d="M9.5 20v-5.5a2.5 2.5 0 0 1 5 0V20" stroke="var(--color-ember)" /><path d="M3 20h18" /></svg>;
    case 'different':
      return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="m15.5 8.5-2.2 5-5 2.2 2.2-5z" stroke="var(--color-ember)" /></svg>;
  }
}

/**
 * Explore — real places, real time, near you.
 * Everything shown is a live OpenStreetMap find from across the whole area around the
 * anchor, sorted by distance, filtered by feeling or search, always labelled
 * unverified. Nothing static, nothing from a list written anywhere else
 * side of the world.
 */
export default function Explore() {
  const app = useApp();
  const { refPoint, refLabel, refBBox, prefs, setPrefs } = app;
  // Explore used to anchor purely to a stale GPS snapshot saved at onboarding.
  // Pull a fresh fix on mount instead (no prompt — only when permission was already
  // granted), and let the user refresh it explicitly any time.
  const [gpsFix, setGpsFix] = useState<{ lat: number; lng: number; at: number } | null>(null);
  const [gpsState, setGpsState] = useState<'idle' | 'asking' | 'denied' | 'unsupported'>('idle');
  const gpsTriedRef = useRef(false);
  const refreshGps = useCallback((userInitiated: boolean) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { setGpsState('unsupported'); return; }
    if (!userInitiated && prefs.locationUsed !== 'device') return; // never prompt on mount
    setGpsState('asking');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const fix = { lat: pos.coords.latitude, lng: pos.coords.longitude, at: Date.now() };
        setGpsFix(fix);
        setGpsState('idle');
        // Keep the shared snapshot fresh so Home/Live-for-you benefit too
        setPrefs((prev) => ({ ...prev, locationUsed: 'device', deviceCoords: { lat: fix.lat, lng: fix.lng } }));
      },
      () => setGpsState(userInitiated ? 'denied' : 'idle'),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 120000 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs.locationUsed]);
  useEffect(() => {
    if (gpsTriedRef.current) return;
    gpsTriedRef.current = true;
    refreshGps(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The anchor actually used for the live scan: fresh GPS when we have it,
  // otherwise the searched/default anchor.
  const liveAnchor = gpsFix ? { lat: gpsFix.lat, lng: gpsFix.lng } : refPoint;
  const liveLabel = gpsFix ? 'Your location' : refLabel;
  const liveBBox = gpsFix ? null : refBBox;

  const [query, setQuery] = useState('');
  const [intent, setIntent] = useState<FeelingId | null>(null);
  const [nameHits, setNameHits] = useState<LiveSpot[] | null>(null);
  const [nameSearch, setNameSearch] = useState<'idle' | 'searching' | 'done' | 'error'>('idle');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const seed = app.chatSeed;
    if (seed) { setQuery(seed); app.setChatSeed(null); }
  }, [app]);

  const { spots, state } = useLiveSpots(liveAnchor, 90, liveBBox);
  const activeFeeling = intent ? FEELINGS.find((f) => f.id === intent) ?? null : null;

  // Live name search — ask OSM directly for places whose name matches, so a find
  // that didn't survive the area mix ("Lekki Conservation Centre") is still findable.
  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setNameHits(null);
      setNameSearch('idle');
      return;
    }
    setNameSearch('searching');
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      searchLiveSpots(liveAnchor, q, { radiusKm: 120, signal: ctl.signal, bbox: liveBBox })
        .then((list) => { setNameHits(list); setNameSearch('done'); })
        .catch(() => { setNameHits([]); setNameSearch('error'); });
    }, 350);
    return () => { clearTimeout(timer); ctl.abort(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, liveAnchor.lat, liveAnchor.lng, liveBBox ? liveBBox.join(',') : '']); // eslint-disable-line react-hooks/exhaustive-deps

  const results = useMemo(() => {
    let list = [...spots].sort((a, b) => a.km - b.km);
    const q = query.trim().toLowerCase();
    if (activeFeeling && !q) {
      const wanted = new Set<string>(activeFeeling.kinds);
      const matched = list.filter((s) => wanted.has(s.kind));
      list = intent === 'different' ? [...matched, ...list.filter((s) => s.notable && !wanted.has(s.kind))] : matched;
    }
    if (q) {
      const local = list.filter((s) => `${s.name} ${liveKindLabel(s.kind)}`.toLowerCase().includes(q));
      const seen = new Set(local.map((s) => s.id));
      const remote = (nameHits ?? []).filter((s) => !seen.has(s.id));
      list = [...local, ...remote].sort((a, b) => a.km - b.km);
    }
    return list;
  }, [spots, activeFeeling, intent, query, nameHits]);

  const searching = query.trim().length > 0 || !!intent;

  const askAbout = (s: { name: string; kind: LiveKind | string; km: number }) => {
    app.setChatSeed(`Live find near my anchor: ${s.name} (${liveKindLabel(s.kind as never)}, about ${s.km < 1 ? 'under a kilometre' : `${s.km.toFixed(1)} km`} away). What is it, and is it worth a stop? Be honest — you've never hand-checked it.`);
    app.openChat(null);
  };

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
            <span className="truncate">Live around {liveLabel.replace(/,?\s*(South Africa|USA|United Kingdom|UK)$/i, '')}</span>
            {gpsFix
              ? <span className="shrink-0 rounded-full bg-emerald-600/10 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-emerald-700">GPS · live</span>
              : prefs.locationUsed === 'device'
                ? <button onClick={() => refreshGps(true)} className="tap shrink-0 rounded-full bg-ink/5 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{gpsState === 'asking' ? 'Locating…' : 'Snapshot GPS — tap to refresh'}</button>
                : <button onClick={() => refreshGps(true)} className="tap shrink-0 rounded-full bg-ink/5 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{gpsState === 'asking' ? 'Locating…' : 'Use my GPS →'}</button>}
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
              placeholder="Search live places near you…"
              className="w-full bg-transparent text-[13.5px] font-medium text-ink placeholder:text-ink/40 focus:outline-none"
              aria-label="Search live places near you"
            />
            {query && (
              <button onClick={() => setQuery('')} aria-label="Clear search" className="tap grid h-7 w-7 place-items-center rounded-full bg-ink/5 text-ink-soft">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
              </button>
            )}
          </label>
          <button onClick={() => { app.setChatSeed('Surprise me with a live place near me I have not been — somewhere I will actually love.'); app.openChat(null); }} className="tap hidden h-13 shrink-0 rounded-full bg-ink px-6 py-3 font-display text-[13px] font-bold text-paper transition-transform hover:-translate-y-0.5 lg:block">Find my next discovery</button>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-6 md:mx-auto md:w-full md:max-w-6xl md:px-6 lg:px-10">
        {/* Go by feeling — filters the live radar */}
        {!searching && (
          <section className="mt-4">
            <h2 className="font-display text-[19px] font-bold tracking-[-0.01em] text-ink">Go by feeling</h2>
            <p className="mt-0.5 text-[10.5px] font-medium text-ink-soft">Same live feed, different mood — picks near you, right now.</p>
            <div className="mt-2 grid grid-cols-2 gap-2.5 lg:grid-cols-4">
              {FEELINGS.map((f) => {
                const active = intent === f.id;
                return (
                  <button
                    key={f.id}
                    onClick={() => setIntent(active ? null : (f.id as FeelingId))}
                    aria-pressed={active}
                    className={`tap flex flex-col items-start rounded-3xl ${f.fill} p-3.5 text-left transition-all ${active ? 'ring-2 ring-ink ring-offset-2 ring-offset-paper' : ''}`}
                  >
                    <FeelingIcon id={f.id as FeelingId} />
                    <span className="mt-2.5 font-display text-[13.5px] font-bold leading-tight text-ink">{f.title}</span>
                    <span className="mt-0.5 text-[10.5px] font-medium leading-snug text-ink-soft">{f.sub}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}
        {activeFeeling && (
          <button onClick={() => setIntent(null)} className="tap mt-3 rounded-full bg-ink px-4 py-2 text-[11px] font-semibold text-paper">{activeFeeling.title} ✕</button>
        )}

        {/* Result count */}
        <div className="mt-4 flex items-baseline justify-between">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">
            {state === 'loading'
              ? 'Sniffing around for fresh finds…'
              : state === 'error'
                ? 'Fresh finds couldn’t load — not 0 places, just no answer'
                : `${results.length} live place${results.length === 1 ? '' : 's'} across your whole area${query.trim().length >= 3 ? (nameSearch === 'searching' ? ' · searching by name…' : ' · includes live name search') : ''}`}
          </p>
          <button onClick={() => app.openChat(null)} className="text-[10px] font-extrabold uppercase tracking-wider text-tangerine-deep">Ask Lexo →</button>
        </div>

        {/* Live results grid */}
        {state === 'loading' && (
          <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4" aria-hidden>
            {Array.from({ length: 8 }, (_, i) => <div key={i} className="h-40 animate-pulse rounded-3xl border border-ink/8 bg-ink/5" />)}
          </div>
        )}
        <div className="mt-2 grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
          {results.map((spot) => (
            <div key={spot.id} className="flex flex-col overflow-hidden rounded-3xl border border-[#1A73E8]/15 bg-white/70">
              <div className="flex items-center justify-between gap-2 px-3 pt-3">
                <span aria-hidden className="grid h-10 w-10 place-items-center rounded-2xl bg-[#1A73E8]/8 text-xl">{liveKindIcon(spot.kind)}</span>
                <span className="rounded-full bg-[#1A73E8]/10 px-2 py-1 text-[6.5px] font-extrabold uppercase tracking-[0.12em] text-[#1A73E8]">Live · unchecked</span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col px-3 pb-3">
                <p className="mt-1.5 line-clamp-2 font-display text-[13px] font-bold leading-snug text-ink">{spot.name}</p>
                <p className="mt-0.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-ink-soft">{liveKindLabel(spot.kind)} · {spot.km < 10 ? spot.km.toFixed(1) : Math.round(spot.km)} km{spot.notable ? ' · ✦ wiki' : ''}</p>
                <div className="mt-auto flex items-center gap-1.5 pt-2">
                  <button onClick={() => askAbout(spot)} className="tap flex-1 rounded-lg bg-[#1A73E8] px-2 py-1.5 text-[7.5px] font-extrabold uppercase tracking-[0.12em] text-white">Ask Lexo →</button>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer" className="tap flex-1 rounded-lg border border-ink/10 bg-cream px-2 py-1.5 text-center text-[7.5px] font-extrabold uppercase tracking-[0.12em] text-ink">Maps ↗</a>
                </div>
              </div>
            </div>
          ))}
        </div>

        {gpsState === 'denied' && (
          <p className="mt-2 rounded-2xl border border-amber-500/30 bg-amber-50 px-4 py-2.5 text-[11px] font-semibold text-amber-900">
            Location permission was declined earlier. Tap “Use my GPS” above and allow it — or keep browsing the anchored area.
          </p>
        )}
        {state === 'error' && (
          <div className="mt-8 flex flex-col items-center gap-3 text-center">
            <span className="text-4xl" aria-hidden>📡</span>
            <p className="font-display text-lg font-bold text-sage-900">Fresh finds couldn’t load right now.</p>
            <p className="max-w-[38ch] text-[12px] font-semibold text-ink-soft">Check your connection — fresh finds catch up as soon as you’re back. Meanwhile, ask Lexo anything.</p>
            <button onClick={() => app.openChat(null)} className="tap mt-1 rounded-2xl bg-ink px-5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-paper">Ask Lexo instead →</button>
          </div>
        )}
        {state === 'ready' && results.length === 0 && (
          <div className="mt-10 flex flex-col items-center gap-3 text-center">
            <span className="text-4xl" aria-hidden>🗺️</span>
            <p className="font-display text-lg font-bold text-sage-900">{searching ? 'Nothing matches that — yet.' : 'Nothing named nearby — yet.'}</p>
            <p className="max-w-[36ch] text-[12px] font-semibold text-ink-soft">This part of the map is quiet, or the filter is too tight. Widen it — we ask the map directly for the name, so try fewer words or refresh.</p>
            <button onClick={() => { setQuery(''); setIntent(null); }} className="tap mt-1 rounded-2xl bg-ink px-5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-paper">Widen the search</button>
          </div>
        )}
      </main>
    </div>
  );
}
