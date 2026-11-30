import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { fetchLiveSpots, liveKindIcon, liveKindLabel, type LiveSpot } from '../lib/live';
import { rankLiveSpots } from '../lib/personalize';
import { fetchNearbyStories, fetchStorySummary, type NearbyStory, type StorySummary } from '../lib/stories';
import { fetchNotableSpots, similarName, type NotableSpot } from '../lib/notable';
import { haversineKm } from '../lib/geo';
import { opentripmapConfigured, fetchOpentripmapSpots, fetchOpentripmapPreview, type OtmSpot, type OtmPreview } from '../lib/opentripmap';

/**
 * Live radar — notable places near the anchor anywhere on Earth, straight
 * from OpenStreetMap. Deliberately distinct from the hand-checked world
 * guide: azure framing, "LIVE · unverified" everywhere, no star ratings,
 * no booking promises. Lexo says so out loud.
 */
export default function LiveRadar({ radiusKm = 25 }: { radiusKm?: number }) {
  const app = useApp();
  const { refPoint, openChat, setChatSeed, prefs, profile } = app;
  const [state, setState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [spots, setSpots] = useState<LiveSpot[]>([]);
  const [stories, setStories] = useState<NearbyStory[] | null>(null);
  const [summaries, setSummaries] = useState<Record<number, StorySummary | null>>({});
  const [notable, setNotable] = useState<NotableSpot[]>([]);
  const [otm, setOtm] = useState<OtmSpot[]>([]);
  const [otmPreviews, setOtmPreviews] = useState<Record<string, OtmPreview | null>>({});

  useEffect(() => {
    const ctl = new AbortController();
    setState('loading');
    fetchLiveSpots(refPoint, { radiusKm, signal: ctl.signal })
      .then((list) => { const ranked = rankLiveSpots(list, profile).slice(0, 8); setSpots(ranked); setState(ranked.length ? 'ready' : 'empty'); })
      .catch(() => setState('error'));
    fetchNearbyStories(refPoint, { radiusKm: 10, count: 6, signal: ctl.signal })
      .then(setStories)
      .catch(() => setStories([]));
    fetchNotableSpots(refPoint, { radiusKm, signal: ctl.signal })
      .then(setNotable)
      .catch(() => setNotable([]));
    if (opentripmapConfigured) {
      fetchOpentripmapSpots(refPoint, { radiusKm, signal: ctl.signal })
        .then(setOtm)
        .catch(() => setOtm([]));
    }
    return () => ctl.abort();
  }, [refPoint.lat, refPoint.lng, radiusKm]);

  // Pull preview photos for visible OTM picks (free-tier friendly: only the first few)
  useEffect(() => {
    if (otm.length === 0) return;
    const ctl = new AbortController();
    otm.slice(0, 6).forEach((spot) => {
      fetchOpentripmapPreview(spot.xid, { signal: ctl.signal }).then((preview) => {
        if (!ctl.signal.aborted) setOtmPreviews((prev) => ({ ...prev, [spot.xid]: preview }));
      });
    });
    return () => ctl.abort();
  }, [otm]);

  // Pull Wikipedia extracts for the first few stories — inline story cards
  useEffect(() => {
    if (!stories) return;
    const ctl = new AbortController();
    stories.slice(0, 3).forEach((story) => {
      fetchStorySummary(story.title, ctl.signal).then((summary) => {
        if (!ctl.signal.aborted) setSummaries((prev) => ({ ...prev, [story.pageId]: summary }));
      });
    });
    return () => ctl.abort();
  }, [stories]);

  const notableOnly = notable.filter((n) => !spots.some((live) => haversineKm(live, n) < 0.35 && similarName(live.name, n.name)));
  const otmOnly = otm.filter((o) => !spots.some((live) => haversineKm(live, o) < 0.45 && similarName(live.name, o.name)));

  const askLexo = (spot: LiveSpot) => {
    setChatSeed(`Live find near my anchor: ${spot.name} (${liveKindLabel(spot.kind)}, about ${spot.km < 1 ? 'under a kilometre' : `${spot.km.toFixed(1)} km`} away). What is it, and is it worth a stop? Be honest — you've never hand-checked it.`);
    openChat(null);
  };

  return (
    <section className="mt-6" aria-label="Live radar — real places near you from OpenStreetMap">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[#1A73E8]">📡 Live radar</p>
          <h2 className="mt-0.5 font-display text-[18px] font-extrabold leading-tight text-ink">Real places around you — picked for you, live.</h2>
        </div>
        <span className="rounded-full border border-[#1A73E8]/30 bg-[#1A73E8]/8 px-3 py-1.5 text-[8px] font-extrabold uppercase tracking-[0.16em] text-[#1A73E8]">OpenStreetMap · unverified</span>
      </div>
      <p className="mt-1.5 max-w-[62ch] text-[10.5px] font-semibold leading-snug text-ink-soft">
        Live from OpenStreetMap — never hand-checked, never invented. Hours, quality and safety unverified: look before you go. Notable finds carry the <span className="font-extrabold text-ink">✦ Wikipedia</span> tag.
      </p>

      {state === 'loading' && (
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4" aria-hidden>
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-2xl border border-ink/8 bg-ink/5" />
          ))}
        </div>
      )}
      {state === 'error' && (
        <p className="mt-3 rounded-2xl border border-ink/8 bg-cream px-4 py-3 text-[11px] font-semibold leading-snug text-ink-soft">
          Live radar can’t reach OpenStreetMap right now — likely offline. The world guide above still works fully offline; the radar catches up when you’re back.
        </p>
      )}
      {state === 'empty' && (
        <p className="mt-3 rounded-2xl border border-ink/8 bg-cream px-4 py-3 text-[11px] font-semibold leading-snug text-ink-soft">
          OpenStreetMap doesn’t know a named, notable place within {radiusKm} km of {prefs.location?.label ?? 'this anchor'} yet — a sign the map here is under-mapped, not that there’s nothing worth seeing. Try a bigger anchor city, or ask me anyway.
        </p>
      )}
      {state === 'ready' && (
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
          {spots.slice(0, 8).map((spot) => (
            <div key={spot.id} className="group flex flex-col rounded-2xl border border-[#1A73E8]/15 bg-white/60 p-3">
              <p className="flex items-center justify-between gap-2 text-[7px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                <span aria-hidden className="text-sm leading-none">{liveKindIcon(spot.kind)}</span>
                <span>{liveKindLabel(spot.kind)} · {spot.km < 1 ? '<1 km' : `${spot.km < 10 ? spot.km.toFixed(1) : Math.round(spot.km)} km`}</span>
              </p>
              <p className="mt-1.5 line-clamp-2 font-display text-[13px] font-bold leading-snug text-ink">{spot.name}</p>
              {spot.notable && (
                <p className="mt-1 inline-flex w-max items-center gap-1 rounded-full bg-[#1A73E8]/10 px-2 py-0.5 text-[7.5px] font-extrabold uppercase tracking-[0.14em] text-[#1A73E8]">✦ Wikipedia</p>
              )}
              {'reason' in spot && (spot as unknown as { reason?: string | null }).reason && (
                <p className="mt-1 text-[7.5px] font-bold uppercase tracking-[0.1em] text-[#1A73E8]/90">Because of {(spot as unknown as { reason?: string | null }).reason}</p>
              )}
              <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
                <button onClick={() => askLexo(spot)} className="tap rounded-lg bg-[#1A73E8] px-2.5 py-1.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-white">Ask Lexo →</button>
                <a href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer" className="tap rounded-lg border border-ink/10 bg-cream px-2.5 py-1.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-ink">Maps ↗</a>
                {spot.wikipedia && (
                  <a href={`https://en.wikipedia.org/wiki/${spot.wikipedia.trim().replace(/ /g, '_')}`} target="_blank" rel="noreferrer" className="tap rounded-lg border border-ink/10 bg-cream px-2.5 py-1.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-ink">Wiki ↗</a>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
      {otmOnly.length > 0 && (
        <div className="mt-3 rounded-2xl border border-ink/8 bg-cream p-3">
          <p className="text-[8px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Worth a look · OpenTripMap tourist-rated · unverified</p>
          <div className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {otmOnly.slice(0, 6).map((spot) => {
              const preview = otmPreviews[spot.xid];
              return (
                <a key={spot.xid} href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer" className="tap group overflow-hidden rounded-2xl border border-ink/8 bg-white text-left">
                  {preview?.image && <img src={preview.image} alt="" loading="lazy" className="h-20 w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                  <span className="block p-2">
                    <span className="flex items-center justify-between gap-2 text-[7px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                      <span>{liveKindLabel(spot.kind)} · {spot.km < 1 ? '<1 km' : `${spot.km < 10 ? spot.km.toFixed(1) : Math.round(spot.km)} km`}</span>
                      <span aria-label={`tourist rating ${spot.rate} of 3`}>{'★'.repeat(spot.rate)}</span>
                    </span>
                    <span className="mt-1 line-clamp-2 block font-display text-[11.5px] font-bold leading-snug text-ink">{spot.name}</span>
                    {preview?.description && <span className="mt-0.5 line-clamp-2 block text-[8px] font-medium leading-snug text-ink-soft">{preview.description}</span>}
                  </span>
                </a>
              );
            })}
          </div>
          <p className="mt-1 text-[7px] font-semibold uppercase tracking-[0.16em] text-ink-soft/70">Tourist rating from OpenTripMap (≥ 2 of 3). Verify hours yourself — Lexo hasn’t.</p>
        </div>
      )}
      {notableOnly.length > 0 && (
        <div className="mt-3 rounded-2xl border border-ink/8 bg-cream p-3">
          <p className="text-[8px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Notable nearby · live from Wikidata · ranked by language coverage · unverified</p>
          <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {notableOnly.slice(0, 10).map((n) => (
              <a key={n.id} href={n.wikiUrl} target="_blank" rel="noreferrer" className="tap w-44 shrink-0 rounded-2xl border border-ink/8 bg-white p-2.5 text-left">
                <span className="flex items-center justify-between gap-2 text-[7px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
                  <span aria-hidden className="text-sm leading-none">{liveKindIcon(n.kind)}</span>
                  <span>{liveKindLabel(n.kind)} · {n.km < 1 ? '<1 km' : `${n.km < 10 ? n.km.toFixed(1) : Math.round(n.km)} km`}</span>
                </span>
                <span className="mt-1.5 line-clamp-2 block font-display text-[12px] font-bold leading-snug text-ink">{n.name}</span>
                <span className="mt-1 block text-[6.5px] font-extrabold uppercase tracking-[0.14em] text-[#7A4DD8]">{n.sitelinks} wikipedias ↗</span>
              </a>
            ))}
          </div>
          <p className="mt-1 text-[7px] font-semibold uppercase tracking-[0.16em] text-ink-soft/70">Notability = how many language Wikipedias cover it. Hours, access and quality still unverified.</p>
        </div>
      )}
      {stories && stories.length > 0 && (
        <div className="mt-3 rounded-2xl border border-ink/8 bg-cream p-3">
          <p className="text-[8px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Stories nearby · live from Wikipedia · unverified</p>
          <div className="mt-1.5 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {stories.map((story) => {
              const summary = summaries[story.pageId];
              return (
                <a key={story.pageId} href={summary?.url ?? story.url} target="_blank" rel="noreferrer" className="tap flex w-56 shrink-0 gap-2 rounded-2xl border border-ink/8 bg-white p-2.5 text-left">
                  {summary?.thumbnail && <img src={summary.thumbnail} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />}
                  <span className="min-w-0">
                    <span className="block text-[10.5px] font-bold leading-snug text-ink">{story.title}</span>
                    {summary?.extract && <span className="mt-0.5 line-clamp-2 block text-[8.5px] font-medium leading-snug text-ink-soft">{summary.extract}</span>}
                    <span className="mt-1 block text-[6.5px] font-extrabold uppercase tracking-[0.14em] text-[#1A73E8]">{story.km < 1 ? '<1 km' : `${story.km.toFixed(1)} km`} · Wikipedia ↗</span>
                  </span>
                </a>
              );
            })}
          </div>
          <p className="mt-1 text-[7px] font-semibold uppercase tracking-[0.16em] text-ink-soft/70">Articles with coordinates near your anchor — open them yourself; Lexo never vouches for them.</p>
        </div>
      )}
      <p className="mt-2 text-[7.5px] font-semibold uppercase tracking-[0.18em] text-ink-soft/70">Map data © OpenStreetMap contributors (ODbL) · live at openstreetmap.org</p>
    </section>
  );
}
