import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { OPTIONS, optionLabel, adventureStyle, DISTANCE_LABEL, companyLabel } from '../data/onboarding';
import { PLACE_MAP } from '../data/places';
import { loadHistory } from '../lib/storage';
import Mascot from '../components/Mascot';
import { aiModeLabel } from '../lib/storage';
import { isFirebaseConfigured } from '../lib/firebase';
import type { AiMode } from '../types';

export default function Profile() {
  const app = useApp();
  const { profile, setProfile, prefs, setPrefs, saved, resetPersonalization, deleteAllData, toast } = app;
  const [editingInterests, setEditingInterests] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const initials = profile.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('') || 'L';

  const history = useMemo(() => loadHistory().slice(0, 4), []);
  const attentionLabels = profile.attention.map(optionLabel);
  const wantedLabels = profile.experiencesWanted.map(optionLabel);

  const toggleInterest = (id: string) => {
    const next = profile.attention.includes(id) ? profile.attention.filter((x) => x !== id) : [...profile.attention, id];
    setProfile({ ...profile, attention: next, updatedAt: Date.now() });
  };

  const memberSince = profile.createdAt ? new Date(profile.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' }) : 'just now';

  return (
    <div className="flex h-full flex-col bg-paper">
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar pb-8">
        {/* Identity header */}
        <div className="flex items-center gap-4 bg-sage-900 px-5 pb-5 pt-6 text-honey">
          <div className="grid h-[72px] w-[72px] shrink-0 place-items-center rounded-[1.6rem] border border-honey/20 bg-sage-800 font-display text-2xl font-black text-apricot-soft">{initials}</div>
          <div className="min-w-0">
            <h1 className="font-display text-[22px] font-bold leading-tight">{profile.name || 'Curious Explorer'}</h1>
            <p className="mt-0.5 text-[10px] font-extrabold uppercase tracking-[0.2em] text-apricot-soft">Discovering since {memberSince}</p>
            <p className="mt-1 text-[10.5px] font-semibold text-honey/60">{saved.length} place{saved.length === 1 ? '' : 's'} saved · {history.length} recently explored</p>
          </div>
        </div>

        <div className="px-5">
          {/* What Lexo has learned */}
          <section className="mt-5 rounded-3xl border border-sage-200 bg-cream p-4 card-shadow">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-sage-800">What I’ve learned about you</p>
              <button onClick={() => setEditingInterests((v) => !v)} className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-tangerine-deep">{editingInterests ? 'Done' : 'Edit'}</button>
            </div>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {attentionLabels.length === 0 && <p className="text-[12px] font-semibold text-ink-soft">No interests picked yet — tap Edit.</p>}
              {attentionLabels.map((label, i) => (
                <span key={i} className="inline-flex items-center gap-1.5 rounded-full bg-sage-100 py-1.5 pl-3 pr-2 text-[10.5px] font-bold text-sage-900">
                  {label}
                  {editingInterests && (
                    <button onClick={() => toggleInterest(profile.attention[i])} aria-label={`Remove ${label}`} className="grid h-5 w-5 place-items-center rounded-full bg-sage-200 text-[10px] text-sage-800">✕</button>
                  )}
                </span>
              ))}
            </div>
            {editingInterests && (
              <div className="mt-3 border-t border-ink/10 pt-3">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Add more</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {OPTIONS.attention.filter((o) => !profile.attention.includes(o.id)).map((o) => (
                    <button key={o.id} onClick={() => toggleInterest(o.id)} className="tap rounded-full border border-sage-300 bg-paper px-3 py-1.5 text-[10.5px] font-bold text-sage-800">+ {o.label}</button>
                  ))}
                </div>
              </div>
            )}
            <dl className="mt-3 space-y-1.5 border-t border-ink/10 pt-3 text-[11px] font-semibold text-ink-soft">
              {wantedLabels.length > 0 && <div><dt className="inline font-extrabold text-sage-900">You’d love: </dt><dd className="inline">{wantedLabels.slice(0, 3).join(' · ')}</dd></div>}
              <div><dt className="inline font-extrabold text-sage-900">Your style: </dt><dd className="inline">{adventureStyle(profile.adventurousness)}</dd></div>
              <div><dt className="inline font-extrabold text-sage-900">Range: </dt><dd className="inline">{DISTANCE_LABEL[profile.distancePref] ?? 'It depends'}</dd></div>
              {profile.company.length > 0 && <div><dt className="inline font-extrabold text-sage-900">Usually with: </dt><dd className="inline">{profile.company.map(companyLabel).join(', ')}</dd></div>}
              {profile.note && <div><dt className="inline font-extrabold text-sage-900">Your words: </dt><dd className="inline">“{profile.note}”</dd></div>}
            </dl>
            <button onClick={() => { setProfile({ ...profile, onboardingCompleted: false, updatedAt: Date.now() }); }} className="tap mt-3 text-[10px] font-extrabold uppercase tracking-[0.18em] text-tangerine-deep underline underline-offset-4">Retake the questions →</button>
          </section>

          {/* Discovery history */}
          {history.length > 0 && (
            <section className="mt-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Recently explored</p>
              <div className="mt-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {history.map((h) => {
                  const p = PLACE_MAP[h.id];
                  if (!p) return null;
                  return (
                    <button key={h.at} onClick={() => app.openOverlay({ kind: 'place', id: p.id })} className="tap flex w-36 shrink-0 items-center gap-2 rounded-2xl border border-ink/10 bg-cream p-1.5 text-left">
                      <img src={p.image} alt="" loading="lazy" className="h-11 w-11 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} />
                      <span className="min-w-0 flex-1 truncate text-[10px] font-bold leading-tight text-sage-900">{p.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Notifications row */}
          <button onClick={() => app.openOverlay({ kind: 'notifications' })} className="tap mt-4 flex w-full items-center gap-3 rounded-3xl border border-ink/10 bg-cream p-4 text-left">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-100 text-lg">🔔</span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13px] font-extrabold text-sage-900">Nudges & quiet hours</span>
              <span className="block text-[10.5px] font-semibold text-ink-soft">{prefs.notifications.enabled ? 'On · respecting your quiet hours' : 'Off — you won’t hear from me'} · {prefs.notifications.drivingMode ? 'Driving mode on' : 'Driving mode off'}</span>
            </span>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className="text-ink-soft"><path d="m9 6 6 6-6 6" /></svg>
          </button>

          {/* AI inference — the hybrid control */}
          <section className="mt-4 rounded-3xl border border-apricot/50 bg-apricot-soft/15 p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">🧠 How Lexo thinks</p>
            <p className="mt-1 text-[11px] font-semibold leading-snug text-ink-soft">Lexo runs on <span className="font-extrabold text-sage-900">Firebase AI Logic hybrid inference</span> — Gemini Nano on this device when Chrome supports it, Gemini in the cloud when it doesn’t (or when a story needs more room).</p>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Inference mode">
              {([
                { id: 'auto', label: 'Auto', sub: 'On-device first' },
                { id: 'on_device', label: 'On-device', sub: 'Never leaves' },
                { id: 'cloud', label: 'Cloud', sub: 'Bigger brain' },
              ] as { id: AiMode; label: string; sub: string }[]).map((o) => (
                <button
                  key={o.id}
                  role="radio"
                  aria-checked={prefs.aiMode === o.id}
                  onClick={() => setPrefs({ ...prefs, aiMode: o.id })}
                  className={`tap rounded-2xl border-2 px-2 py-2.5 text-center ${prefs.aiMode === o.id ? 'border-tangerine bg-cream shadow-sm' : 'border-ink/10 bg-cream/60'}`}
                >
                  <span className="block text-[12px] font-extrabold text-sage-900">{o.label}</span>
                  <span className="block text-[8.5px] font-bold uppercase tracking-wide text-ink-soft">{o.sub}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[9px] font-semibold text-ink-soft/85">{aiModeLabel(prefs.aiMode)} · {isFirebaseConfigured ? 'Firebase AI Logic connected via env config' : 'No Firebase config in this build — curated offline brain active'}</p>
          </section>

          {/* Privacy & data */}
          <section className="mt-4 rounded-3xl border border-ink/10 bg-cream p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-sage-800">Privacy & data</p>
            <ul className="mt-2 space-y-1.5 text-[11px] font-semibold leading-snug text-ink-soft">
              <li>◆ Your location never leaves this device — discovery runs on-device.</li>
              <li>◆ Facts I’m sure of are <b>✓ Verified</b>; changing details (hours, prices) are marked <b>≈ Estimated</b> — I’d rather say “check” than invent.</li>
              <li>◆ Saves, interests, history and chats live in this browser only. Nothing is transmitted in this build.</li>
            </ul>
            <div className="mt-3 space-y-2 border-t border-ink/10 pt-3">
              {confirmReset ? (
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-[11px] font-bold text-tangerine-deep">Forget everything I’ve learned and start onboarding again?</p>
                  <button onClick={() => { resetPersonalization(); setConfirmReset(false); toast('Fresh start — ask me anything again', '🌱'); }} className="tap rounded-xl bg-tangerine px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-sage-950">Yes</button>
                  <button onClick={() => setConfirmReset(false)} className="tap rounded-xl border border-ink/15 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">No</button>
                </div>
              ) : (
                <button onClick={() => setConfirmReset(true)} className="tap text-[11px] font-extrabold uppercase tracking-[0.16em] text-tangerine-deep underline underline-offset-4">Reset personalization</button>
              )}
              {confirmDelete ? (
                <div className="flex items-center gap-2">
                  <p className="flex-1 text-[11px] font-bold text-red-800">Delete profile, saved places, collections, history and chats from this device?</p>
                  <button onClick={() => { deleteAllData(); setConfirmDelete(false); }} className="tap rounded-xl bg-red-800 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-honey">Delete</button>
                  <button onClick={() => setConfirmDelete(false)} className="tap rounded-xl border border-ink/15 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-ink-soft">Keep</button>
                </div>
              ) : (
                <button onClick={() => setConfirmDelete(true)} className="tap block text-[11px] font-extrabold uppercase tracking-[0.16em] text-red-800 underline underline-offset-4">Delete all my data</button>
              )}
            </div>
          </section>

          <footer className="mt-5 flex flex-col items-center gap-1.5 text-center">
            <Mascot mood="welcome" size={44} still />
            <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-ink-soft/60">Lexo v0.1 · A more human way to experience the world</p>
            <p className="max-w-[38ch] text-[9px] font-semibold leading-relaxed text-ink-soft/60">Built for the BuildHybrid AI Hackathon. Firebase AI Logic hybrid inference — Gemini Nano on-device, Gemini in the cloud. Imagery © respective owners; see docs/CREDITS.md.</p>
          </footer>
        </div>
      </main>
    </div>
  );
}
