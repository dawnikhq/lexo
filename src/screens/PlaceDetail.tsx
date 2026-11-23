import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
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
      {/* ── Hero ── */}
      <div className="relative h-56 shrink-0 overflow-hidden md:h-full md:min-h-[420px]">
        <img src={place.image} alt={place.imageAlt} className="h-full w-full object-cover" onError={(e) => { (e.target as HTMLImageElement).src = '/icon.svg'; }} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/30" />
        <button onClick={app.closeOverlay} aria-label="Back" className="tap absolute left-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-black/40 text-honey backdrop-blur-md">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <button onClick={() => toggleSave(place.id)} aria-pressed={saved} aria-label={saved ? 'Remove from saved' : 'Save this place'} className="tap absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-black/40 text-honey backdrop-blur-md">
          <svg width="19" height="19" viewBox="0 0 24 24" fill={saved ? '#233D32' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round"><path d="M6.5 4h11a.8.8 0 0 1 .8.8V21l-6.3-4.1L5.7 21V4.8a.8.8 0 0 1 .8-.8z" /></svg>
        </button>
        <div className="absolute inset-x-0 bottom-0 p-4">
          <h1 className="font-display text-[26px] font-bold leading-[1.12] text-honey">{place.name}</h1>
          <p className="mt-1 text-[11px] font-extrabold uppercase tracking-[0.18em] text-apricot-soft">{place.area} · {formatDistance(km)}</p>
        </div>
      </div>

      {/* ── Body ── */}
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-6 pt-4">
        {/* Lexo's intro */}
        <div className="flex items-start gap-3 rounded-3xl border border-sage-200 bg-cream p-4 card-shadow">
          <Mascot mood="happy" size={48} className="mt-0.5 shrink-0" />
          <div className="min-w-0">
            {intro ? (
              <>
                <p className="text-[13px] font-semibold leading-snug text-sage-900">{intro.text}</p>
                <div className="mt-2"><InferenceTag source={intro.source} /></div>
              </>
            ) : (
              <div className="space-y-2 py-1"><div className="skeleton h-3.5 w-11/12 rounded-full" /><div className="skeleton h-3.5 w-7/12 rounded-full" /></div>
            )}
          </div>
        </div>

        {/* Why it's worth visiting */}
        <Section title="Why it’s worth visiting">
          <p className="text-[13.5px] font-medium leading-relaxed text-ink">{place.why}</p>
        </Section>

        {/* A little story behind this place */}
        <Section title="A little story behind this place" aside={story && !storyLoading ? <InferenceTag source={story.source} /> : undefined}>
          {storyLoading ? (
            <div className="space-y-2.5 py-1">
              <div className="skeleton h-3.5 w-full rounded-full" />
              <div className="skeleton h-3.5 w-11/12 rounded-full" />
              <div className="skeleton h-3.5 w-10/12 rounded-full" />
              <div className="skeleton h-3.5 w-9/12 rounded-full" />
            </div>
          ) : (
            <p className="text-[13.5px] font-medium leading-relaxed text-ink">{story?.text}</p>
          )}
          <p className="mt-2 text-[9.5px] font-semibold text-ink-soft/80">Documented history is well-checked; hours, prices and access rules change — where Lexo isn’t sure, it says so.</p>
        </Section>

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

        {/* Before you go */}
        <Section title="Before you go">
          <div className="space-y-2.5">
            <InfoRow icon="🕘" label="Hours">
              <span className="block">{place.hours}</span>
              <span className="mt-1 inline-block"><ConfidenceChip level={place.hoursConfidence} /></span>
            </InfoRow>
            <InfoRow icon="♿" label="Accessibility"><span>{place.accessibility}</span></InfoRow>
            <InfoRow icon="🛡️" label="Safety"><span>{place.safety}</span></InfoRow>
            <InfoRow icon="💡" label="Good to know"><span>{place.goodToKnow}</span></InfoRow>
          </div>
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
                      <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink-soft">{tally.helpful} helpful · {tally.unverified} unverified{tally.misleading ? ` · ${tally.misleading} flagged` : ''} · AI-graded</p>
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
          <div className="rounded-2xl border border-ink/10 bg-cream p-4">
            <div className="flex items-baseline justify-between gap-3">
              <div>
                <p className="font-display text-2xl font-bold text-sage-900">{formatDistance(km)}</p>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Straight line</p>
              </div>
              <div className="text-right">
                <p className="font-display text-[15px] font-bold text-sage-900">{estimateDrive(km).replace('≈ ', '')}</p>
                <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Traffic-padded</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button onClick={() => app.openOverlay({ kind: 'journey', destId: place.id })} className="tap rounded-2xl bg-tangerine px-3 py-3.5 font-display text-[13px] font-bold text-sage-950">Let’s go</button>
              <ScheduleVisit placeId={place.id} compact />
              <button onClick={() => app.openChat(place.id)} className="tap rounded-2xl border-2 border-sage-800 px-3 py-3.5 font-display text-[12px] font-bold text-sage-900">Tell me more</button>
              <button onClick={share} className="tap rounded-2xl border-2 border-ink/15 px-3 py-3.5 font-display text-[12px] font-bold text-ink-soft">Share</button>
            </div>
            <p className="mt-2.5 text-[9.5px] font-semibold text-ink-soft/80">Navigation handoff goes to Google Maps — Lexo doesn’t pretend to be a sat-nav. Suggested time here: {place.suggestedDuration}.</p>
          </div>
        </Section>

        <p className="mt-4 text-center text-[9px] font-semibold uppercase tracking-[0.18em] text-ink-soft/60">Photo: {place.imageCredit} · Coordinates approximate</p>
      </main>
    </div>
  );
}

function Section({ title, children, aside }: { title: string; children: React.ReactNode; aside?: React.ReactNode }) {
  return (
    <section className="mt-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-sage-800">{title}</h2>
        {aside}
      </div>
      <div className="mt-2">{children}</div>
    </section>
  );
}

function InfoRow({ icon, label, children }: { icon: string; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-ink/8 bg-cream px-3.5 py-2.5">
      <span aria-hidden className="mt-0.5 text-base">{icon}</span>
      <div className="min-w-0 flex-1 text-[12px] font-medium leading-snug text-ink">
        <span className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">{label}</span>
        <div className="mt-0.5">{children}</div>
      </div>
    </div>
  );
}

