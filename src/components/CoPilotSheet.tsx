import { useEffect, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { haversineKm } from '../lib/geo';
import { placeTally, placeRating } from '../lib/storage';
import { communityGrade } from '../lib/ai';
import Mascot from './Mascot';
import { liveKindLabel, type LiveKind } from '../lib/live';
import ScheduleVisit from './ScheduleVisit';
import InferenceTag from './InferenceTag';

const QUICK_ASKS = ['What’s that ahead?', 'Anywhere worth stopping?', 'Tell me about where we’re going'];

/**
 * The riding companion — opens over the workspace while a trip is active.
 * Feed of spoken narration + tappable place cards with creator feedback.
 */
export default function CoPilotSheet() {
  const app = useApp();
  const { copilotOpen, closeCopilot, activeTrip, tripFeed, tripFix, refPoint, refLabel, openOverlay, openChat, setChatSeed, endTrip, voiceOn, setVoiceOn, unreadCopilot } = app;
  const scrollRef = useRef<HTMLDivElement>(null);

  const open = copilotOpen && !!activeTrip;

  useEffect(() => {
    if (open) scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [open, tripFeed.length]);

  if (!open || !activeTrip) return null;

  const dest = PLACE_MAP[activeTrip.destId];
  const pos = tripFix ?? refPoint;

  return (
    <div className="absolute inset-0 z-[58] flex flex-col justify-end bg-sage-950/50 backdrop-blur-[2px]" role="dialog" aria-label="Lexo trip co-pilot">
      <button className="absolute inset-0" onClick={closeCopilot} aria-label="Minimise co-pilot" />
      <div className="anim-slide-up relative flex h-[82%] flex-col overflow-hidden rounded-t-[2rem] bg-paper md:ml-auto md:h-full md:max-w-[460px] md:rounded-none md:border-l md:border-ink/10">
        {/* Header */}
        <div className="flex shrink-0 items-center gap-3 border-b border-ink/10 bg-cream px-4 pb-2.5 pt-3">
          <Mascot mood="happy" size={44} className="shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="font-display text-[16px] font-bold leading-tight text-sage-900">Lexo co-pilot</p>
            <p className="truncate text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">
              {dest ? `En route to ${dest.name}` : 'On the road'}{tripFix ? ' · live' : ` · ${refLabel}`}
            </p>
          </div>
          <button
            onClick={() => setVoiceOn(!voiceOn)}
            aria-pressed={voiceOn}
            aria-label={voiceOn ? 'Mute Lexo’s voice' : 'Let Lexo speak'}
            title={voiceOn ? 'Lexo is speaking — tap to mute' : 'Lexo is muted — tap to speak'}
            className={`tap grid h-10 w-10 place-items-center rounded-full border ${voiceOn ? 'border-tangerine bg-apricot-soft/50 text-tangerine-deep' : 'border-ink/12 text-ink-soft'}`}
          >
            {voiceOn ? (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" /></svg>
            ) : (
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="m22 9-6 6M16 9l6 6" /></svg>
            )}
          </button>
          <button onClick={closeCopilot} aria-label="Minimise" className="tap grid h-10 w-10 place-items-center rounded-full border border-ink/12 text-ink-soft">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 15 6-6 6 6" /></svg>
          </button>
        </div>

        {unreadCopilot > 0 && <div className="h-0.5 w-full bg-tangerine/70" />}

        {/* Feed */}
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto no-scrollbar px-4 py-3">
          {tripFeed.length === 0 && (
            <div className="flex flex-col items-center gap-3 pt-8 text-center">
              <Mascot mood="curious" size={90} />
              <p className="max-w-[36ch] text-[12.5px] font-semibold text-ink-soft">Nothing yet — I’ll speak up as things come into view. If you want me quiet, tap the speaker up top.</p>
            </div>
          )}

          {tripFeed.map((a) => {
            const place = a.placeId ? PLACE_MAP[a.placeId] : null;
            if (a.kind === 'passing' && place) {
              const km = pos ? haversineKm(pos, place) : null;
              const tally = placeTally(place.id);
              const grade = communityGrade(tally);
              const rating = placeRating(place.id);
              return (
                <article key={a.id} className="anim-fade-up overflow-hidden rounded-2xl border border-sage-200 bg-cream card-shadow">
                  <div className="flex gap-3 p-2.5">
                    <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="tap relative h-24 w-24 shrink-0 overflow-hidden rounded-xl" aria-label={`Open ${place.name}`}>
                      <img src={place.image} alt={place.imageAlt} loading="lazy" className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className="text-[8px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">Passing by</p>
                      <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="mt-0.5 block text-left font-display text-[14px] font-bold leading-tight text-sage-900 hover:underline">{place.name}</button>
                      <p className="mt-0.5 text-[8.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">{place.area}{km != null && <> · {km < 1 ? 'right beside you' : `${km.toFixed(1)} km`}</>}</p>
                      {tally.total > 0 && grade.score != null && (
                        <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-sage-100 px-2 py-0.5 text-[8px] font-extrabold uppercase tracking-wider text-sage-800">★ {grade.score}/10 community · {tally.helpful} helpful{rating.avg != null ? ` · ${rating.avg.toFixed(1)}/5` : ''}</p>
                      )}
                    </div>
                  </div>
                  <p className="border-t border-ink/8 px-3 py-2 text-[11.5px] font-medium leading-snug text-ink">{a.text}</p>
                  <div className="flex items-center gap-2 border-t border-ink/8 px-3 py-2">
                    <button onClick={() => openOverlay({ kind: 'place', id: place.id })} className="tap flex-1 rounded-xl bg-sage-800 py-2 text-[10px] font-extrabold uppercase tracking-wider text-honey">View place</button>
                    <div className="flex-1"><ScheduleVisit placeId={place.id} compact /></div>
                  </div>
                </article>
              );
            }
            if (a.kind === 'live' && a.live) {
              return (
                <article key={a.id} className="anim-fade-up rounded-2xl border border-[#1A73E8]/35 bg-[#1A73E8]/5 p-3">
                  <p className="text-[8px] font-extrabold uppercase tracking-[0.22em] text-[#1A73E8]">📡 Live radar · not hand-checked</p>
                  <p className="mt-1 font-display text-[13.5px] font-bold leading-tight text-ink">{a.live.name}</p>
                  <p className="mt-0.5 text-[8px] font-bold uppercase tracking-[0.14em] text-ink-soft">{liveKindLabel((a.live.kind as LiveKind) ?? 'attraction')}{a.live.wikipedia ? ' · ✦ on Wikipedia' : ''}</p>
                  <p className="mt-1.5 text-[11.5px] font-medium leading-snug text-ink">{a.text}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2">
                    <a href={`https://www.google.com/maps/search/?api=1&query=${a.live.lat},${a.live.lng}`} target="_blank" rel="noreferrer" className="tap rounded-lg bg-[#1A73E8] px-2.5 py-1.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-white">Maps ↗</a>
                    {a.live.wikipedia && (
                      <a href={`https://en.wikipedia.org/wiki/${a.live.wikipedia.trim().replace(/ /g, '_')}`} target="_blank" rel="noreferrer" className="tap rounded-lg border border-[#1A73E8]/30 bg-white px-2.5 py-1.5 text-[8px] font-extrabold uppercase tracking-[0.14em] text-[#1A73E8]">Wikipedia ↗</a>
                    )}
                    <InferenceTag source={a.source} />
                  </div>
                </article>
              );
            }
            // Narrated bubbles: milestones, arrival, tips
            return (
              <div key={a.id} className="anim-fade-up flex items-start gap-2 pr-6">
                <span aria-hidden className="mt-1 h-2 w-2 shrink-0 rounded-full bg-tangerine" />
                <div>
                  <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">{a.kind === 'arrival' ? 'Arrived' : a.kind === 'milestone' ? 'On the way' : 'Lexo'}</p>
                  <p className="mt-0.5 text-[12px] font-medium leading-snug text-ink">{a.text}</p>
                  <div className="mt-1 flex items-center gap-2">
                    {a.source && <InferenceTag source={a.source} />}
                    {a.kind === 'arrival' && a.placeId && (
                      <button onClick={() => openOverlay({ kind: 'fieldnote', placeId: a.placeId! })} className="text-[9.5px] font-extrabold uppercase tracking-wider text-tangerine-deep underline underline-offset-2">Leave a field note →</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Quick asks — hands-free prompting */}
        <div className="flex shrink-0 gap-2 overflow-x-auto border-t border-ink/10 bg-cream px-3 py-2 no-scrollbar">
          {QUICK_ASKS.map((q) => (
            <button key={q} onClick={() => { setChatSeed(q); openChat(activeTrip.destId); }} className="tap shrink-0 whitespace-nowrap rounded-full border border-sage-300 bg-paper px-3 py-2 text-[10.5px] font-bold text-sage-800">{q}</button>
          ))}
          <button onClick={() => { endTrip(); }} className="tap shrink-0 rounded-full bg-tangerine px-3 py-2 text-[10.5px] font-extrabold text-sage-950">End trip</button>
        </div>
      </div>
    </div>
  );
}
