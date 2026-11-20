import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { saveNote, updateNote, creatorStats } from '../lib/storage';
import { gradeFieldNote, communityGrade } from '../lib/ai';
import { pushFieldNote, pushNotePhoto } from '../lib/sync';
import Mascot from '../components/Mascot';
import type { FieldNote } from '../types';

const TAGS = ['Quiet now', 'Crowded', 'Open as usual', 'Well kept', 'Needs work', 'Beautiful', 'Great value', 'Staff are lovely'];

export default function FieldNote({ placeId }: { placeId: string }) {
  const app = useApp();
  const { closeOverlay, prefs, authUser } = app;
  const place = PLACE_MAP[placeId];

  const [photo, setPhoto] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [rating, setRating] = useState<number | null>(null);
  const [recommend, setRecommend] = useState<'yes' | 'maybe' | 'no' | null>(null);
  const [phase, setPhase] = useState<'compose' | 'grading' | 'done'>('compose');
  const [result, setResult] = useState<{ verdict: string; reason: string; points: number } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const stats = useMemo(() => creatorStats(), [phase]);

  useEffect(() => {
    if (!place) return;
    return () => setPhase('compose');
  }, [place]);

  if (!place) return null;

  const pickPhoto = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        // Downscale to keep localStorage sane — 1024px JPEG ≈ 120–250 KB
        const scale = Math.min(1, 1024 / img.width);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        canvas.getContext('2d')?.drawImage(img, 0, 0, canvas.width, canvas.height);
        setPhoto(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const toggleTag = (t: string) =>
    setTags((prev) => (prev.includes(t) ? prev.filter((x) => x !== t) : [...prev, t]));

  const hasRatingReview = rating != null;
  const canSubmit = text.trim().length >= 12 || (!!photo && text.trim().length >= 4) || hasRatingReview;

  const FACES = [
    { v: 1, glyph: '😠', label: 'Dreadful' },
    { v: 2, glyph: '😕', label: 'Meh' },
    { v: 3, glyph: '🙂', label: 'Decent' },
    { v: 4, glyph: '😄', label: 'Great' },
    { v: 5, glyph: '🤩', label: 'Superb' },
  ];
  const RECOMMEND = [
    { v: 'yes' as const, label: 'Absolutely' },
    { v: 'maybe' as const, label: 'Maybe' },
    { v: 'no' as const, label: 'Not really' },
  ];

  const submit = async () => {
    if (!canSubmit || phase !== 'compose') return;
    setPhase('grading');
    const id = (crypto.randomUUID?.() ?? `note-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
    const base = { id, placeId, text: text.trim(), tags, photo: photo ?? undefined, rating: rating ?? undefined, recommend: recommend ?? undefined, points: 10, createdAt: Date.now() };
    saveNote({ ...base });
    try {
      const verdict = await gradeFieldNote(place, base, prefs.aiMode);
      const bonus = verdict.verdict === 'helpful' ? 15 : 0;
      const finalPoints = 10 + bonus;
      updateNote(id, { aiVerdict: verdict.verdict, points: finalPoints });
      setResult({ verdict: verdict.verdict, reason: verdict.reason, points: finalPoints });
      // Best-effort cloud sync — note is already safe locally.
      if (authUser) {
        let photoURL: string | null = null;
        if (photo) photoURL = await pushNotePhoto(authUser.uid, id, photo);
        void pushFieldNote(authUser.uid, { ...base, photoURL: photoURL ?? undefined, aiVerdict: verdict.verdict, points: finalPoints });
      }
    } catch {
      setResult({ verdict: 'unverified', reason: 'Couldn’t grade it right now — it’s saved either way.', points: 10 });
    } finally {
      setPhase('done');
    }
  };

  const tally = communityGrade({ total: stats.notes, helpful: stats.helped, unverified: stats.notes - stats.helped, misleading: 0 });

  return (
    <div className="flex h-full w-full flex-col bg-paper md:h-[88dvh] md:max-h-[760px] md:w-full md:max-w-lg md:overflow-hidden md:rounded-3xl md:shadow-2xl">
      {/* Header */}
      <div className="flex shrink-0 items-center gap-3 border-b border-ink/10 bg-cream px-4 pb-2.5 pt-3">
        <img src={place.image} alt="" className="h-11 w-11 rounded-2xl object-cover" onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} />
        <div className="min-w-0 flex-1">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">Field note</p>
          <p className="truncate font-display text-[15px] font-bold leading-tight text-sage-900">{place.name}</p>
        </div>
        <button onClick={closeOverlay} aria-label="Close" className="tap grid h-9 w-9 place-items-center rounded-full border border-ink/10 text-ink-soft">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="m6 6 12 12M18 6 6 18" /></svg>
        </button>
      </div>

      {phase === 'compose' && (
        <>
          <main className="min-h-0 flex-1 space-y-4 overflow-y-auto no-scrollbar px-4 py-4">
            <p className="text-[12px] font-semibold leading-snug text-ink-soft">
              What did you actually find? Honest field notes help other explorers — and earn you <span className="font-extrabold text-sage-900">Lexo points</span>.
              Specific, experience-based notes get marked <span className="font-extrabold text-sage-900">helpful</span>.
            </p>

            {/* Photo capture */}
            <div className="flex items-center gap-3">
              {photo ? (
                <div className="relative">
                  <img src={photo} alt="Your photo of this place" className="h-28 w-28 rounded-2xl border border-ink/10 object-cover card-shadow" />
                  <button onClick={() => setPhoto(null)} aria-label="Remove photo" className="tap absolute -right-2 -top-2 grid h-7 w-7 place-items-center rounded-full bg-sage-950 text-xs text-honey">✕</button>
                </div>
              ) : (
                <>
                  <button onClick={() => fileRef.current?.click()} className="tap flex h-28 w-28 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-sage-400 bg-sage-50 text-sage-700 hover:border-sage-600">
                    <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h1.7l1.4-2h5.8l1.4 2h1.7A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z" /><circle cx="12" cy="13" r="3.5" /></svg>
                    <span className="text-[9px] font-extrabold uppercase tracking-wider">Add photo</span>
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => pickPhoto(e.target.files?.[0])}
                  />
                  <p className="max-w-[24ch] text-[10.5px] font-semibold leading-snug text-ink-soft">Optional, but notes with a photo almost always earn more.</p>
                </>
              )}
            </div>

            {/* Tags */}
            <div>
              <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Quick signals</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {TAGS.map((t) => (
                  <button key={t} onClick={() => toggleTag(t)} aria-pressed={tags.includes(t)} className={`tap rounded-full border px-3 py-1.5 text-[10.5px] font-bold ${tags.includes(t) ? 'border-sage-700 bg-sage-100 text-sage-900' : 'border-ink/12 bg-cream text-ink-soft'}`}>{t}</button>
                ))}
              </div>
            </div>

            {/* The two rating questions — a complete, tappable review even with zero prose */}
            <div className="rounded-2xl border-2 border-apricot/60 bg-apricot-soft/15 p-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">Two quick questions <span className="normal-case tracking-normal text-ink-soft">(so Lexo can grade you even if you write nothing)</span></p>
              <p className="mt-2 text-[11px] font-bold text-sage-900">1 · How was it, honestly?</p>
              <div className="mt-1.5 flex items-center justify-between gap-1.5">
                {FACES.map((f) => (
                  <button
                    key={f.v}
                    onClick={() => setRating(f.v === rating ? null : f.v)}
                    aria-pressed={rating === f.v}
                    aria-label={`${f.v} out of 5 — ${f.label}`}
                    className={`tap flex flex-1 flex-col items-center gap-0.5 rounded-2xl border-2 py-2 ${rating === f.v ? 'border-tangerine bg-apricot-soft/50' : 'border-transparent'}`}
                  >
                    <span aria-hidden className="text-[24px] leading-none">{f.glyph}</span>
                    <span className="text-[8px] font-extrabold uppercase tracking-wider text-ink-soft">{f.label}</span>
                  </button>
                ))}
              </div>
              <p className="mt-3 text-[11px] font-bold text-sage-900">2 · Would you send a friend?</p>
              <div className="mt-1.5 flex gap-1.5">
                {RECOMMEND.map((o) => (
                  <button
                    key={o.v}
                    onClick={() => setRecommend(o.v === recommend ? null : o.v)}
                    aria-pressed={recommend === o.v}
                    className={`tap flex-1 rounded-2xl border-2 px-2 py-2.5 text-[10.5px] font-extrabold uppercase tracking-wider ${recommend === o.v ? 'border-tangerine bg-apricot-soft/50 text-tangerine-deep' : 'border-ink/10 bg-cream text-ink-soft'}`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>

            {/* The note */}
            <div>
              <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">What did you find?</p>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
                maxLength={500}
                placeholder="e.g. Went on a Tuesday morning — quiet, peacocks loud, entrance was fine, bring cash…"
                className="mt-1.5 w-full resize-none rounded-2xl border-2 border-ink/10 bg-cream p-3.5 text-[13px] font-medium leading-relaxed text-sage-900 placeholder:text-ink/35 focus:border-sage-600"
              />
              <p className="mt-1 flex items-baseline justify-between text-[9px] font-semibold text-ink-soft/80">
                <span>{text.trim().length < 40 ? 'The more specific, the more helpful — mention what you actually saw.' : 'Solid note.'}</span>
                <span>{text.length}/500</span>
              </p>
            </div>
          </main>

          <footer className="shrink-0 border-t border-ink/10 bg-cream px-4 pb-[max(0.9rem,env(safe-area-inset-bottom))] pt-2.5">
            <button onClick={() => void submit()} disabled={!canSubmit} className="tap w-full rounded-2xl bg-sage-800 py-4 font-display text-[16px] font-bold text-honey transition-opacity enabled:hover:bg-sage-700 disabled:opacity-40">
              Drop the field note · +10 pts
            </button>
          </footer>
        </>
      )}

      {phase === 'grading' && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-8 text-center">
          <Mascot mood="thinking" size={130} />
          <p className="font-display text-[19px] font-bold text-sage-900">Reading what you wrote…</p>
          <p className="max-w-[34ch] text-[12px] font-semibold text-ink-soft">Lexo is checking whether your note is specific, plausible and useful to the next explorer.</p>
          <div className="h-2 w-40 overflow-hidden rounded-full bg-sage-200"><div className="skeleton h-full w-full" /></div>
        </div>
      )}

      {phase === 'done' && result && (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-7 text-center">
          <Mascot mood={result.verdict === 'helpful' ? 'happy' : 'curious'} size={120} />
          <p className="font-display text-[22px] font-bold leading-tight text-sage-900">
            {result.verdict === 'helpful' ? 'That’s a genuinely helpful note.' : 'Noted — logged, honestly labelled.'}
          </p>
          <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] ${
            result.verdict === 'helpful' ? 'border-sage-400/60 bg-sage-100 text-sage-800' : result.verdict === 'misleading' ? 'border-red-300 bg-red-50 text-red-800' : 'border-apricot/70 bg-apricot-soft/40 text-tangerine-deep'
          }`}>
            {result.verdict === 'helpful' ? '✓ Marked helpful' : result.verdict === 'misleading' ? 'Doesn’t match the facts' : '≈ Unverified — but saved'}
          </span>
          <p className="max-w-[36ch] text-[12px] font-semibold text-ink-soft">{result.reason}</p>
          <div className="rounded-2xl border border-apricot/50 bg-apricot-soft/20 px-5 py-3">
            <p className="font-display text-[26px] font-black leading-none text-tangerine-deep">+{result.points}</p>
            <p className="mt-1 text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Lexo points{result.verdict === 'helpful' ? ' · includes the +15 helpful bonus' : ''}</p>
          </div>
          {(rating != null || recommend != null) && (
            <p className="text-[11px] font-bold text-sage-800">Rated {rating != null ? `${rating}/5` : '—'}{recommend ? ` · ${recommend === 'yes' ? 'would send a friend' : recommend === 'maybe' ? 'maybe would' : 'wouldn’t'}` : ''} — counts toward the community score.</p>
          )}
          <p className="max-w-[36ch] text-[9.5px] font-semibold text-ink-soft/80">{tally.label} · community grade grows with honest notes. Rewards for top creators arrive with the creator program — the points are yours either way.</p>
          <div className="flex gap-2">
            <button onClick={() => { setPhoto(null); setText(''); setTags([]); setRating(null); setRecommend(null); setResult(null); setPhase('compose'); }} className="tap rounded-2xl border-2 border-sage-800 px-5 py-3 text-[11px] font-extrabold uppercase tracking-wider text-sage-900">Add another</button>
            <button onClick={closeOverlay} className="tap rounded-2xl bg-sage-800 px-6 py-3 text-[11px] font-extrabold uppercase tracking-wider text-honey">Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
