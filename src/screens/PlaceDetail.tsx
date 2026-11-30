import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP, CATEGORY_META } from '../data/places';
import { haversineKm, formatDistance, estimateDrive } from '../lib/geo';
import { getPlaceStory, getPlaceIntro, communityGrade } from '../lib/ai';
import { recordVisit, loadNotes, placeTally, placeRating } from '../lib/storage';
import InferenceTag from '../components/InferenceTag';
import Mascot from '../components/Mascot';
import ScheduleVisit from '../components/ScheduleVisit';
import type { AiSource } from '../types';

function ConfidenceChip({ level }: { level: 'verified' | 'estimated' }) {
  return level === 'verified' ? (
    <span className="inline-flex items-center gap-1 rounded-full border border-sage-400/60 bg-sage-100 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.1em] text-sage-800">✓ Verified</span>
  ) : (
    <span className="inline-flex items-center gap-1 rounded-full border border-apricot/70 bg-apricot-soft/40 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.1em] text-tangerine-deep">≈ Estimated</span>
  );
}

const googleMapsUrl = (lat: number, lng: number) =>
  `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=driving`;

export default function PlaceDetail({ placeId }: { placeId: string }) {
  const app = useApp();
  const { refPoint, isSaved, toggleSave, profile, prefs, toast } = app;
  const place = PLACE_MAP[placeId];
  const [story, setStory] = useState<{ text: string; source: AiSource } | null>(null);
  const [intro, setIntro] = useState<{ text: string; source: AiSource } | null>(null);
  const [storyLoading, setStoryLoading] = useState(true);
  const [storyOpen, setStoryOpen] = useState(false);

  useEffect(() => {
    if (!place) return;
    recordVisit(place.id);
    let alive = true;
    setStoryLoading(true);
    setStory(null);
    setIntro(null);
    getPlaceIntro(place, profile, prefs.aiMode).then((a) => alive && setIntro({ text: a.text, source: a.source }));
    getPlaceStory(place, profile, prefs.aiMode).then((a) => {
      if (!alive) return;
      setStory({ text: a.text, source: a.source });
      setStoryLoading(false);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [place?.id]);

  if (!place) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 bg-paper">
        <Mascot mood="curious" size={110} />
        <p className="font-display text-lg font-bold text-sage-900">Hmm, I can’t find that page.</p>
        <button onClick={app.closeOverlay} className="tap rounded-2xl bg-sage-800 px-5 py-3 font-bold text-honey">Take me back</button>
      </div>
    );
  }

  const km = haversineKm(refPoint, place);
  const saved = isSaved(place.id);

  const share = async () => {
    const text = `${place.name} — ${place.area}. Found with Lexo. ${googleMapsUrl(place.lat, place.lng)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: place.name, text, url: googleMapsUrl(place.lat, place.lng) });
        return;
      }
      throw new Error('no share');
    } catch {
      try {
        await navigator.clipboard.writeText(text);
        toast('Link copied — send it to someone worth the detour', '🔗');
      } catch {
        toast('Couldn’t copy the link — long-press the address instead', '⚠️');
      }
    }
  };

  return (
    <div className="flex h-full flex-col bg-paper md:grid md:grid-cols-2">
      {/* ── Hero — full-bleed art, floating back/share, white pill ── */}
      <div className="relative h-60 shrink-0 overflow-hidden md:h-full md:min-h-[420px]">
        <img src={place.image} alt={place.imageAlt} className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
        <button onClick={app.closeOverlay} aria-label="Back" className="tap absolute left-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-paper text-ink shadow-md">
          <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button onClick={share} aria-label="Share this place" className="tap absolute right-4 top-4 grid h-11 w-11 place-items-center rounded-full bg-paper text-ink shadow-md">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 15V4" /><path d="m7.5 8.5 4.5-4.5 4.5 4.5" /><path d="M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13" /></svg>
        </button>
        <span className="absolute bottom-4 left-4 rounded-full bg-paper px-4 py-2 text-[9px] font-extrabold uppercase tracking-[0.18em] text-ink shadow-sm">
          {CATEGORY_META[place.categories[0]].label} · Chosen for you
        </span>
      </div>

      {/* ── Body — right column: scroll area + sticky footer ── */}
      <div className="flex min-h-0 flex-1 flex-col md:h-full">
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-6 pt-5">
        <h1 className="font-display text-[30px] font-bold leading-[1.08] tracking-[-0.02em] text-ink lg:text-[40px]">{place.name}</h1>
        <p className="mt-1 text-[12px] font-medium text-ink-soft">{place.area}</p>
        <p className="mt-1 text-[10.5px] font-medium uppercase tracking-[0.08em] text-ink-soft">{formatDistance(km)} away&nbsp;&nbsp;·&nbsp;&nbsp;{estimateDrive(km)} drive</p>

        {/* Lexo — sage speech bubble, like frame 05 */}
        <div className="mt-4 rounded-3xl bg-figma-sage p-4">
          <p className="flex items-start gap-2 text-[12.5px] font-bold leading-snug text-ink">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden className="mt-0.5 shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
            Hey, I think you’d like this one.
          </p>
          {intro ? (
            <>
              <p className="mt-1.5 pl-6 text-[13px] font-medium leading-snug text-ink">{intro.text}</p>
              <div className="mt-2 pl-6"><InferenceTag source={intro.source} /></div>
            </>
          ) : (
            <div className="mt-2 space-y-2 pl-6 py-1"><div className="skeleton h-3.5 w-11/12 rounded-full" /><div className="skeleton h-3.5 w-7/12 rounded-full" /></div>
          )}
        </div>

        {/* Why it's worth visiting */}
        <Section title="Worth slowing down for">
          <p className="text-[13.5px] font-medium leading-relaxed text-ink">{place.why}</p>
        </Section>

        {/* The story behind this place — peach expandable row, like frame 05 */}
        <section className="mt-4">
          <button onClick={() => setStoryOpen((v) => !v)} aria-expanded={storyOpen} className="tap flex w-full items-center gap-3 rounded-3xl bg-apricot-soft p-3.5 text-left">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d="M5 20V11a7 7 0 0 1 14 0v9" /><path d="M9.5 20v-5.5a2.5 2.5 0 0 1 5 0V20" stroke="var(--color-ember)" /><path d="M3 20h18" /></svg>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-bold leading-snug text-ink">The story behind this place.</span>
              <span className="mt-0.5 block text-[11px] font-medium text-ink-soft">{storyOpen ? 'Tap to fold it away' : 'Discover the story behind this place'}</span>
            </span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className={`shrink-0 text-ink transition-transform ${storyOpen ? 'rotate-90' : ''}`}><path d="m9 6 6 6-6 6" /></svg>
          </button>
          {storyOpen && (
            <div className="mt-2 rounded-3xl border border-ink/8 bg-cream p-4">
              {storyLoading ? (
                <div className="space-y-2.5 py-1">
                  <div className="skeleton h-3.5 w-full rounded-full" />
                  <div className="skeleton h-3.5 w-11/12 rounded-full" />
                  <div className="skeleton h-3.5 w-10/12 rounded-full" />
                  <div className="skeleton h-3.5 w-9/12 rounded-full" />
                </div>
              ) : (
                <>
                  <p className="text-[13.5px] font-medium leading-relaxed text-ink">{story?.text}</p>
                  {story && <div className="mt-2"><InferenceTag source={story.source} /></div>}
                </>
              )}
              <p className="mt-2 text-[9.5px] font-semibold text-ink-soft/80">Documented history is well-checked; hours, prices and access rules change — where Lexo isn’t sure, it says so.</p>
            </div>
          )}
        </section>

        {/* What you might find */}
        <Section title="What you might find here">
          <ul className="space-y-1.5">
            {place.whatYouMightFind.map((item, i) => (
              <li key={i} className="flex items-start gap-2 text-[13px] font-medium leading-snug text-ink">
                <span aria-hidden className="mt-0.5 text-tangerine">◆</span>
                {item}
              </li>
            ))}
          </ul>
        </Section>

        {/* Before you go — flat rows, like frame 05 */}
        <Section title="Before you go">
          <ul className="space-y-2.5">
            <li className="flex items-start gap-2.5 text-[12.5px] font-medium leading-snug text-ink">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" aria-hidden className="mt-0.5 shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 7.5V12l3 2" /></svg>
              <span><span className="font-bold">{place.hours}</span> <span className="mt-0.5 inline-block align-middle"><ConfidenceChip level={place.hoursConfidence} /></span><span className="block text-ink-soft">{place.goodToKnow}</span></span>
            </li>
            <li className="flex items-start gap-2.5 text-[12.5px] font-medium leading-snug text-ink">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0"><circle cx="12" cy="12" r="9" /><path d="M12 11.5v4M12 8.2v.1" /></svg>
              <span><span className="font-bold">Worth knowing:</span> <span className="text-ink-soft">{place.accessibility}</span></span>
            </li>
            <li className="flex items-start gap-2.5 text-[12.5px] font-medium leading-snug text-ink">
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="mt-0.5 shrink-0"><path d="M12 3 5.5 6v5.5c0 4.4 2.8 7.6 6.5 9.5 3.7-1.9 6.5-5.1 6.5-9.5V6z" /></svg>
              <span><span className="font-bold">Safety:</span> <span className="text-ink-soft">{place.safety}</span></span>
            </li>
          </ul>
        </Section>

        {/* Community — field notes & Lexo community grade */}
        {(() => {
          const tally = placeTally(place.id);
          const grade = communityGrade(tally);
          const rating = placeRating(place.id);
          const recent = loadNotes().filter((n) => n.placeId === place.id).slice(0, 2);
          return (
            <Section title="Community notes" aside={tally.total > 0 ? <span className="rounded-full bg-sage-100 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-sage-800">{tally.total} note{tally.total === 1 ? '' : 's'}</span> : undefined}>
              {tally.total === 0 ? (
                <div className="rounded-2xl border border-dashed border-ink/15 bg-cream/60 p-4 text-[12px] font-semibold text-ink-soft">
                  No field notes yet — be the first explorer to report back. Honest notes earn Lexo points and help everyone after you.
                </div>
              ) : (
                <div className="rounded-2xl border border-ink/10 bg-cream p-3.5">
                  <div className="flex items-center gap-3">
                    <p className="font-display text-[30px] font-black leading-none text-sage-900">{grade.score}<span className="text-[15px] text-ink-soft">/10</span></p>
                    <div>
                      <p className="text-[11px] font-extrabold text-sage-800">{grade.label}</p>
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink-soft">{tally.helpful} helpful · {tally.unverified} not confirmed{tally.misleading ? ` · ${tally.misleading} flagged` : ''} · AI-checked</p>
                      {rating.avg != null && (
                        <p className="mt-0.5 text-[11px] font-extrabold text-tangerine-deep">★ {rating.avg.toFixed(1)}/5 <span className="font-bold text-ink-soft">from {rating.count} rating{rating.count === 1 ? '' : 's'}</span></p>
                      )}
                    </div>
                  </div>
                  {recent.length > 0 && (
                    <ul className="mt-2.5 space-y-2 border-t border-ink/10 pt-2.5">
                      {recent.map((n) => (
                        <li key={n.id} className="flex items-start gap-2 text-[11px] font-medium leading-snug text-ink-soft">
                          {n.photo && <img src={n.photo} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />}
                          <span className="line-clamp-2">{n.rating != null && <span className="mr-1 font-extrabold text-tangerine-deep">★{n.rating}</span>}{n.text ? `“${n.text}”` : 'Rating review.'} {n.aiVerdict === 'helpful' && <span className="font-extrabold text-sage-700">✓</span>}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
              <button onClick={() => app.openOverlay({ kind: 'fieldnote', placeId: place.id })} className="tap mt-2 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-sage-800 py-3.5 font-display text-[14px] font-bold text-sage-900">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L11 15l-4 1 1-4z" /></svg>
                Leave a field note · +10 pts
              </button>
            </Section>
          );
        })()}

        {/* Getting there */}
        <Section title="Getting there">
          <div className="rounded-3xl border border-ink/10 bg-cream p-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="font-display text-2xl font-bold text-ink">{formatDistance(km)}</p>
                <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-ink-soft">Straight line</p>
              </div>
              <div className="text-right">
                <p className="font-display text-[15px] font-bold text-ink">{estimateDrive(km).replace('≈ ', '')}</p>
                <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-ink-soft">Traffic-padded</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <ScheduleVisit placeId={place.id} compact />
              <button onClick={() => app.openChat(place.id)} className="tap rounded-2xl border-2 border-ink/15 px-3 py-3.5 font-display text-[12.5px] font-bold text-ink">Ask Lexo about it</button>
            </div>
            <p className="mt-2.5 text-[9.5px] font-semibold text-ink-soft/80">Navigation handoff goes to Google Maps — Lexo doesn’t pretend to be a sat-nav. Suggested time here: {place.suggestedDuration}.</p>
          </div>
        </Section>

        <p className="mt-4 text-center text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-soft/60">Photo: {place.imageCredit} · Coordinates approximate</p>
      </main>

      {/* Sticky footer — ink CTA + sage bookmark, like frame 05 */}
      <footer className="shrink-0 border-t border-ink/10 bg-paper px-4 pb-5 pt-2.5">
        <div className="flex items-stretch gap-2.5">
          <button onClick={() => app.openOverlay({ kind: 'journey', destId: place.id })} className="tap flex h-14 flex-1 items-center justify-center gap-3 rounded-2xl bg-ink font-display text-[16px] font-bold text-paper">
            Let’s go
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
          </button>
          <button onClick={() => toggleSave(place.id)} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save this place'} className="tap grid h-14 w-14 place-items-center rounded-2xl bg-figma-sage text-ink">
            <svg width="22" height="22" viewBox="0 0 24 24" fill={saved ? 'var(--color-ink)' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg>
          </button>
        </div>
      </footer>
      </div>
    </div>
  );
}

function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="mt-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-[17px] font-bold tracking-[-0.01em] text-ink">{title}</h2>
        {aside}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}


