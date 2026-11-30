import { useMemo, useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { OPTIONS, optionLabel, DISTANCE_LABEL } from '../data/onboarding';
import { PLACE_MAP } from '../data/places';
import { loadHistory, creatorStats, loadNotes, loadScheduled, removeScheduled } from '../lib/storage';
import { useEffect } from 'react';
import Mascot from '../components/Mascot';
import { aiModeLabel } from '../lib/storage';
import { isFirebaseConfigured } from '../lib/firebase';
import { signInWithEmail, signUpWithEmail, signInWithGoogle, signInWithApple, authConfigured, authErrorMessage } from '../lib/auth';
import LocationSheet from '../components/LocationSheet';
import type { AiMode } from '../types';

export default function Profile() {
  const app = useApp();
  const { profile, setProfile, prefs, setPrefs, resetPersonalization, deleteAllData, toast, saved, collections } = app;
  const [editingInterests, setEditingInterests] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [scheduledVisits, setScheduledVisits] = useState(() => loadScheduled());
  useEffect(() => { setScheduledVisits(loadScheduled()); }, []);
  const [authView, setAuthView] = useState<'closed' | 'signin' | 'signup'>('closed');
  const [showLocation, setShowLocation] = useState(false);
  const [authForm, setAuthForm] = useState({ name: '', email: '', password: '' });
  const [authBusy, setAuthBusyLocal] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const history = useMemo(() => loadHistory().slice(0, 4), []);
  const attentionLabels = profile.attention.map(optionLabel);

  const toggleInterest = (id: string) => {
    const next = profile.attention.includes(id) ? profile.attention.filter((x) => x !== id) : [...profile.attention, id];
    setProfile({ ...profile, attention: next, updatedAt: Date.now() });
  };

  const firstName = profile.name.trim().split(/\s+/)[0] || 'Curious';
  const STYLE_TITLE: Record<string, string> = {
    spontaneous: 'A little spontaneous',
    'enjoy-expect': 'A planner with curiosity',
    'prefer-familiar': 'Comfort first, novelty second',
    'open-when-catches': 'Open when something catches me',
  };
  const styleTitle = STYLE_TITLE[profile.adventurousness] ?? 'Still figuring it out';
  const distanceLabel = DISTANCE_LABEL[profile.distancePref] ?? 'It depends';
  const wantLabel = profile.experiencesWanted.length > 0 ? optionLabel(profile.experiencesWanted[0]).toLowerCase() : null;
  const quietStart = prefs.notifications.quietStart ?? '22:00';
  const quietEnd = prefs.notifications.quietEnd ?? '08:00';
  const locationLine = prefs.locationUsed === 'device' ? 'While using the app · background off' : `Anchored around ${(app.refLabel ?? 'a place you chose').split(',')[0]} · background off`;
  const scrollToPrivacy = () => document.getElementById('privacy-data')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <div className="flex h-full flex-col bg-paper">
      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar pb-8">
        {/* Nav row — frame 09: “Your world” + sage sun (nudges) */}
        <div className="flex items-center justify-between px-5 pt-5 md:mx-auto md:w-full md:max-w-3xl lg:hidden">
          <h1 className="font-display text-[34px] font-bold leading-none tracking-[-0.03em] text-ink">Your world</h1>
          <button onClick={() => app.openOverlay({ kind: 'notifications' })} aria-label="Lexo’s nudges and quiet hours" title="Lexo’s nudges and quiet hours" className="tap grid h-11 w-11 place-items-center rounded-full bg-figma-sage text-ink">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round"><circle cx="12" cy="12" r="4.2" /><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" /></svg>
          </button>
        </div>

        <div className="px-5 md:mx-auto md:w-full md:max-w-3xl lg:max-w-6xl lg:px-8">
          {/* ── Desktop frame — Your world, on the big screen ── */}
          <div className="hidden lg:block lg:pt-2">
            <h1 className="font-display text-[44px] font-bold leading-[1.0] tracking-[-0.03em] text-ink">Your world</h1>
            <p className="mt-2 text-[13px] font-medium text-ink-soft">Here’s what I’ve learned about your world so far. Your interests are always yours.</p>

            <div className="mt-5 grid grid-cols-[1.35fr_1fr] gap-5">
              {/* Sage profile card */}
              <div className="rounded-[28px] bg-figma-sage p-7">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="font-display text-[38px] font-bold leading-none tracking-[-0.02em] text-ink">{firstName}</p>
                    <p className="mt-1.5 text-[13px] font-medium text-ink-soft">Curious by nature.</p>
                  </div>
                  <Mascot mood="welcome" size={96} className="shrink-0" />
                </div>
                <p className="mt-6 text-[9px] font-bold uppercase tracking-[0.24em] text-ink-soft">Your discovery interests</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {attentionLabels.length === 0 && <p className="text-[12px] font-semibold text-ink-soft">Nothing picked yet — edit below.</p>}
                  {attentionLabels.slice(0, 6).map((label, i) => (
                    <span key={i} className="rounded-full bg-cream px-4 py-2 text-[11px] font-semibold text-ink">{label}</span>
                  ))}
                </div>
                <button onClick={() => setEditingInterests((v) => !v)} className="tap mt-5 h-13 w-full rounded-2xl bg-ink py-4 font-display text-[14px] font-bold text-paper">
                  {editingInterests ? 'Done editing' : 'Edit my discovery profile'}
                </button>
                {editingInterests && (
                  <div className="mt-3 border-t border-ink/10 pt-3">
                    <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Add or remove</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {OPTIONS.attention.map((o) => {
                        const active = profile.attention.includes(o.id);
                        return (
                          <button key={o.id} onClick={() => toggleInterest(o.id)} aria-pressed={active} className={`tap rounded-full px-3 py-1.5 text-[10.5px] font-bold ${active ? 'bg-ink text-paper' : 'border border-ink/15 bg-cream text-ink'}`}>
                            {active ? '✓ ' : '+ '}{o.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Right rail — discoveries kept close + data rules */}
              <div className="flex flex-col gap-5">
                <div className="rounded-[28px] bg-cream p-7 card-shadow">
                  <p className="font-display text-[21px] font-bold leading-snug text-ink">Your discoveries,<br />kept close.</p>
                  <div className="mt-5 grid grid-cols-2 gap-4">
                    <div>
                      <p className="font-display text-[40px] font-bold leading-none text-ink">{saved.length}</p>
                      <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-ink-soft">Saved places</p>
                    </div>
                    <div>
                      <p className="font-display text-[40px] font-bold leading-none text-ink">{collections.length}</p>
                      <p className="mt-1 text-[9px] font-bold uppercase tracking-[0.18em] text-ink-soft">Collections</p>
                    </div>
                  </div>
                </div>
                <div className="rounded-[28px] bg-apricot-soft p-6">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M12 3 5.5 6v5.5c0 4.4 2.8 7.6 6.5 9.5 3.7-1.9 6.5-5.1 6.5-9.5V6z" /><path d="m9.5 12 2 2 3.5-3.5" stroke="var(--color-ember)" /></svg>
                  <p className="mt-2 font-display text-[19px] font-bold leading-snug text-ink">Your data, your rules.</p>
                  <p className="mt-1 text-[11px] font-medium leading-snug text-ink-soft">See, reset or delete what Lexo learns about the things you enjoy.</p>
                  <button onClick={scrollToPrivacy} className="tap mt-3 flex w-full items-center justify-between text-[12px] font-bold text-ink">
                    Manage my data
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:hidden">
          {/* Sage identity card — frame 09 */}
          <div className="mt-3 flex items-center gap-4 rounded-[28px] bg-figma-sage p-4">
            <div className="min-w-0 flex-1">
              <p className="font-display text-[27px] font-bold leading-tight tracking-[-0.01em] text-ink">{firstName}</p>
              <p className="mt-0.5 text-[12px] font-medium text-ink-soft">Curious by nature.</p>
              <p className="mt-5 text-[12.5px] font-medium leading-snug text-ink">Your world, your interests.<br /><span className="text-ink-soft">Always a little room for something new.</span></p>
            </div>
            <Mascot mood="welcome" size={92} className="shrink-0" />
          </div>
          <p className="mt-2 text-center text-[9px] font-bold uppercase tracking-[0.18em] text-ink-soft/70">{saved.length} place{saved.length === 1 ? '' : 's'} saved · with Lexo since {new Date(profile.createdAt || Date.now()).getFullYear()}</p>

          {/* What draws you in */}
          <div className="mt-5 flex items-end justify-between">
            <h2 className="font-display text-[19px] font-bold tracking-[-0.01em] text-ink">What draws you in</h2>
            <button onClick={() => setEditingInterests((v) => !v)} className="text-[12px] font-medium text-ink-soft">{editingInterests ? 'Done' : 'Edit'}</button>
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {attentionLabels.length === 0 && <p className="text-[12px] font-semibold text-ink-soft">No interests picked yet — tap Edit.</p>}
            {attentionLabels.map((label, i) => (
              <span key={i} className="inline-flex items-center gap-1.5 rounded-full bg-figma-sage py-2 pl-4 pr-3 text-[11px] font-semibold text-ink">
                {label}
                {editingInterests && (
                  <button onClick={() => toggleInterest(profile.attention[i])} aria-label={`Remove ${label}`} className="grid h-5 w-5 place-items-center rounded-full bg-ink/10 text-[10px] text-ink">✕</button>
                )}
              </span>
            ))}
          </div>
          {editingInterests && (
            <div className="mt-3 border-t border-ink/10 pt-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">Add more</p>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {OPTIONS.attention.filter((o) => !profile.attention.includes(o.id)).map((o) => (
                  <button key={o.id} onClick={() => toggleInterest(o.id)} className="tap rounded-full border border-ink/12 bg-cream px-3 py-1.5 text-[10.5px] font-bold text-ink">+ {o.label}</button>
                ))}
              </div>
            </div>
          )}

          {/* Your exploration style */}
          <h2 className="mt-5 font-display text-[19px] font-bold tracking-[-0.01em] text-ink">Your exploration style</h2>
          <button onClick={() => setProfile({ ...profile, onboardingCompleted: false, updatedAt: Date.now() })} className="tap mt-2 flex w-full items-center gap-3 rounded-3xl border border-ink/8 bg-cream p-4 text-left card-shadow" aria-label="Retake your style questions">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden className="shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-bold leading-snug text-ink">{styleTitle}</span>
              <span className="mt-0.5 block text-[11px] font-medium text-ink-soft">{distanceLabel}{wantLabel ? ` · ${wantLabel}` : ''}</span>
            </span>
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink"><path d="m9 6 6 6-6 6" /></svg>
          </button>

          {/* On your terms — flat rows, duotone icons, like frame 09 */}
          <h2 className="mt-5 font-display text-[19px] font-bold tracking-[-0.01em] text-ink">On your terms</h2>
          <div className="mt-2 overflow-hidden rounded-3xl border border-ink/8 bg-cream">
            <button onClick={() => setShowLocation(true)} className="tap flex w-full items-center gap-3 px-4 py-3.5 text-left">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.3" fill="var(--color-azure)" stroke="none" /></svg>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-ink">Location access</span>
                <span className="block text-[10.5px] font-medium text-ink-soft">{locationLine}</span>
              </span>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink-soft"><path d="m9 6 6 6-6 6" /></svg>
            </button>
            <button onClick={() => app.openOverlay({ kind: 'notifications' })} className="tap flex w-full items-center gap-3 border-t border-ink/8 px-4 py-3.5 text-left">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" stroke="var(--color-ember)" /></svg>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-ink">Notifications</span>
                <span className="block text-[10.5px] font-medium text-ink-soft">{prefs.notifications.enabled ? `Thoughtful nudges · quiet ${quietStart}–${quietEnd}` : 'Off — you won’t hear from me'}</span>
              </span>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink-soft"><path d="m9 6 6 6-6 6" /></svg>
            </button>
            <button onClick={() => app.setVoiceOn(!app.voiceOn)} role="switch" aria-checked={app.voiceOn} className="tap flex w-full items-center gap-3 border-t border-ink/8 px-4 py-3.5 text-left">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d="M11 5 6.5 9H3v6h3.5L11 19V5z" /><path d="M15.5 8.5a5 5 0 0 1 0 7M18.4 5.6a9 9 0 0 1 0 12.8" stroke="var(--color-ember)" /></svg>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-ink">Voice answers</span>
                <span className="block text-[10.5px] font-medium text-ink-soft">{app.voiceOn ? 'Lexo reads answers aloud' : 'Silent — text only'}</span>
              </span>
              <span className={`grid h-6 w-11 shrink-0 items-center rounded-full px-1 transition-colors ${app.voiceOn ? 'bg-ink' : 'bg-ink/15'}`}>
                <span className={`h-4 w-4 rounded-full bg-paper shadow transition-transform ${app.voiceOn ? 'translate-x-5' : ''}`} />
              </span>
            </button>
            <button onClick={scrollToPrivacy} className="tap flex w-full items-center gap-3 border-t border-ink/8 px-4 py-3.5 text-left">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-ink)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0"><path d="M12 3 5.5 6v5.5c0 4.4 2.8 7.6 6.5 9.5 3.7-1.9 6.5-5.1 6.5-9.5V6z" /><path d="m9.5 12 2 2 3.5-3.5" stroke="var(--color-ember)" /></svg>
              <span className="min-w-0 flex-1">
                <span className="block text-[13px] font-bold text-ink">Your data &amp; personalization</span>
                <span className="block text-[10.5px] font-medium text-ink-soft">View, reset or delete what Lexo learns</span>
              </span>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="shrink-0 text-ink-soft"><path d="m9 6 6 6-6 6" /></svg>
            </button>
          </div>
          <p className="mt-3 text-center text-[10px] font-medium text-ink-soft">Location is yours. You’re always in control.</p>
          </div>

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

          {/* Creator studio — field notes & points */}
          {(() => {
            const stats = creatorStats();
            const recent = loadNotes().slice(0, 3);
            return (
              <section className="mt-4 overflow-hidden rounded-3xl border border-sage-800/60 bg-sage-950 text-honey card-shadow">
                <div className="flex items-center justify-between gap-3 border-b border-honey/10 px-4 py-3">
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-apricot-soft">✦ Creator studio</p>
                  <div className="rounded-2xl bg-tangerine px-3 py-1.5 text-center">
                    <p className="font-display text-[17px] font-black leading-none text-paper">{stats.points}</p>
                    <p className="text-[7.5px] font-extrabold uppercase tracking-[0.16em] text-paper/75">Lexo pts</p>
                  </div>
                </div>
                <div className="grid grid-cols-3 divide-x divide-honey/10 border-b border-honey/10 text-center">
                  <div className="px-2 py-2.5"><p className="font-display text-lg font-bold">{stats.notes}</p><p className="text-[8.5px] font-extrabold uppercase tracking-wider text-honey/60">Notes</p></div>
                  <div className="px-2 py-2.5"><p className="font-display text-lg font-bold">{stats.helped}</p><p className="text-[8.5px] font-extrabold uppercase tracking-wider text-honey/60">Helpful</p></div>
                  <div className="px-2 py-2.5"><p className="font-display text-lg font-bold">{stats.notes > 0 ? Math.round((stats.helped / stats.notes) * 100) : 0}%</p><p className="text-[8.5px] font-extrabold uppercase tracking-wider text-honey/60">Accuracy</p></div>
                </div>
                <div className="px-4 py-3">
                  {recent.length === 0 ? (
                    <p className="text-[11.5px] font-semibold leading-snug text-honey/75">You haven’t left a field note yet. Visit a place, drop a photo and a few honest words — <span className="text-apricot-soft">+10 points</span> per note, <span className="text-apricot-soft">+15 more</span> when the AI marks it helpful.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {recent.map((n) => {
                        const place = PLACE_MAP[n.placeId];
                        return (
                          <li key={n.id} className="flex items-center gap-2 text-[10.5px] font-semibold text-honey/85">
                            <span aria-hidden>{n.aiVerdict === 'helpful' ? '✅' : n.aiVerdict === 'misleading' ? '⚠️' : '≈'}</span>
                            <span className="min-w-0 flex-1 truncate">{place?.name ?? 'Somewhere'} — “{n.text.slice(0, 64)}{n.text.length > 64 ? '…' : ''}”</span>
                            <span className="shrink-0 font-extrabold text-apricot-soft">+{n.points}</span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <p className="mt-2 text-[8.5px] font-semibold leading-relaxed text-honey/45">Rewards for the most helpful creators arrive with Lexo’s creator program — DAWNIK is designing the reward plan. Your points are yours to keep either way. Open any place → Leave a field note.</p>
                </div>
              </section>
            );
          })()}

          {/* Planned visits */}
          {scheduledVisits.length > 0 && (
            <section className="mt-4 rounded-3xl border border-ink/10 bg-cream p-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-sage-800">Planned visits</p>
              <ul className="mt-2 space-y-2">
                {scheduledVisits.map((v) => {
                  const place = PLACE_MAP[v.placeId];
                  if (!place) return null;
                  const d = new Date(v.at);
                  const past = v.at < Date.now() - 6 * 3600_000;
                  return (
                    <li key={v.id} className="flex items-center gap-3 rounded-2xl border border-ink/10 bg-paper p-2">
                      <button onClick={() => app.openOverlay({ kind: 'place', id: place.id })} className="tap shrink-0">
                        <img src={place.image} alt="" loading="lazy" className="h-12 w-12 rounded-xl object-cover" onError={(e) => { (e.target as HTMLImageElement).style.visibility = 'hidden'; }} />
                      </button>
                      <div className="min-w-0 flex-1">
                        <button onClick={() => app.openOverlay({ kind: 'place', id: place.id })} className="block text-left text-[12px] font-extrabold leading-tight text-sage-900 hover:underline">{place.name}</button>
                        <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink-soft">
                          {past ? 'Was due' : 'Planned'} · {d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · {d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                      </div>
                      {past ? (
                        <button onClick={() => app.openOverlay({ kind: 'fieldnote', placeId: place.id })} className="tap shrink-0 rounded-xl bg-tangerine px-3 py-2 text-[9px] font-extrabold uppercase tracking-wider text-honey">Leave a note?</button>
                      ) : (
                        <button onClick={() => setScheduledVisits(removeScheduled(v.id))} aria-label={`Cancel visit to ${place.name}`} className="tap shrink-0 rounded-xl border border-ink/15 px-3 py-2 text-[9px] font-extrabold uppercase tracking-wider text-ink-soft">Cancel</button>
                      )}
                    </li>
                  );
                })}
              </ul>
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

          {/* Account & cloud sync */}
          <section className="mt-4 rounded-3xl border border-ink/10 bg-cream p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-sage-800">Account & cloud</p>
            {!isFirebaseConfigured ? (
              <p className="mt-2 text-[11px] font-semibold leading-snug text-ink-soft">Demo mode — your account, saved places and field notes live only in this browser. Sign in to carry them across your devices.</p>
            ) : app.authUser ? (
              <div className="mt-2">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="grid h-10 w-10 place-items-center rounded-full bg-sage-100 text-lg">☁️</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] font-extrabold text-sage-900">{app.authUser.email}</p>
                    <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-ink-soft">Synced when online · on-device first</p>
                  </div>
                </div>
                <div className="mt-2.5 flex gap-2">
                  <button onClick={() => { void app.syncNow().then((st) => toast(st === 'failed' ? 'Sync hiccupped — your data is safe locally' : 'Everything’s in the cloud', st === 'failed' ? '⚠️' : '✅')); }} className="tap flex-1 rounded-xl border-2 border-sage-800 py-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-sage-900">Sync now</button>
                  <button onClick={() => { void app.signOut().then(() => toast('Signed out — your world stays on this device', '👋')); }} className="tap flex-1 rounded-xl border border-ink/15 py-2.5 text-[10.5px] font-extrabold uppercase tracking-wider text-ink-soft">Sign out</button>
                </div>
              </div>
            ) : (
              <div className="mt-2">
                <p className="text-[11px] font-semibold leading-snug text-ink-soft">Sign in to keep your saved places, interests, collections and field notes across your phone and laptop.</p>
                <button onClick={() => setAuthView(authView === 'closed' ? 'signin' : 'closed')} className="tap mt-2.5 w-full rounded-xl bg-sage-800 py-3 text-[11px] font-extrabold uppercase tracking-[0.16em] text-honey">{authView === 'closed' ? 'Sign in / create account' : 'Not now'}</button>
                {authView !== 'closed' && (
                  <form className="mt-3 space-y-2 border-t border-ink/10 pt-3" onSubmit={async (e: FormEvent) => {
                    e.preventDefault();
                    setAuthError(null);
                    setAuthBusyLocal(true);
                    try {
                      if (authView === 'signup') {
                        await signUpWithEmail(authForm.name, authForm.email, authForm.password);
                        toast('Account created — welcome to the cloud', '☁️');
                      } else {
                        await signInWithEmail(authForm.email, authForm.password);
                        toast('Welcome back', '☁️');
                      }
                      setAuthView('closed');
                      setAuthForm({ name: '', email: '', password: '' });
                    } catch (err) {
                      setAuthError(authErrorMessage(err));
                    } finally {
                      setAuthBusyLocal(false);
                    }
                  }}>
                    {authView === 'signup' && (
                      <input value={authForm.name} onChange={(e) => setAuthForm({ ...authForm, name: e.target.value })} placeholder="Full name" autoComplete="name" className="w-full rounded-xl border-2 border-ink/10 bg-paper px-3.5 py-2.5 text-[13px] font-semibold focus:border-sage-600" />
                    )}
                    <input type="email" value={authForm.email} onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })} placeholder="Email" autoComplete="email" required className="w-full rounded-xl border-2 border-ink/10 bg-paper px-3.5 py-2.5 text-[13px] font-semibold focus:border-sage-600" />
                    <input type="password" value={authForm.password} onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })} placeholder={authView === 'signup' ? '6+ character password' : 'Password'} autoComplete={authView === 'signup' ? 'new-password' : 'current-password'} required className="w-full rounded-xl border-2 border-ink/10 bg-paper px-3.5 py-2.5 text-[13px] font-semibold focus:border-sage-600" />
                    {authError && <p className="rounded-xl bg-tangerine/15 px-3 py-2 text-[10.5px] font-bold text-tangerine-deep">{authError}</p>}
                    <button type="submit" disabled={authBusy} className="tap w-full rounded-xl bg-tangerine py-3 text-[12px] font-extrabold uppercase tracking-[0.16em] text-honey disabled:opacity-50">{authBusy ? 'One moment…' : authView === 'signup' ? 'Create account' : 'Sign in'}</button>
                    <button type="button" onClick={async () => {
                      setAuthError(null);
                      if (!authConfigured) { setAuthError('This build hasn’t connected an account service yet — email above works locally for now.'); return; }
                      try { await signInWithGoogle(); toast('Welcome back', '☁️'); setAuthView('closed'); }
                      catch (err) { setAuthError(authErrorMessage(err)); }
                    }} className="tap w-full rounded-xl border-2 border-ink/10 bg-paper py-2.5 text-[11px] font-extrabold text-sage-900 hover:border-sage-500">Continue with Google</button>
                    <button type="button" onClick={async () => {
                      setAuthError(null);
                      if (!authConfigured) { setAuthError('This build hasn’t connected an account service yet — email above works locally for now.'); return; }
                      try { await signInWithApple(); toast('Welcome back', '☁️'); setAuthView('closed'); }
                      catch (err) { setAuthError(authErrorMessage(err)); }
                    }} className="tap w-full rounded-xl border-2 border-ink/10 bg-paper py-2.5 text-[11px] font-extrabold text-sage-900 hover:border-sage-500">Continue with Apple</button>
                    <button type="button" onClick={() => setAuthView(authView === 'signin' ? 'signup' : 'signin')} className="block w-full py-1 text-center text-[9.5px] font-bold text-ink-soft underline underline-offset-4 decoration-ink/20">{authView === 'signin' ? 'New to Lexo? Create an account →' : 'Already have one? Sign in →'}</button>
                  </form>
                )}
              </div>
            )}
          </section>

          {/* AI inference — the hybrid control */}
          <section className="mt-4 rounded-3xl border border-apricot/50 bg-apricot-soft/15 p-4">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">🧠 How Lexo thinks</p>
            <p className="mt-1 text-[11px] font-semibold leading-snug text-ink-soft">Lexo thinks on this device whenever it can — your words never leave your phone. When a story needs more room, it asks the cloud instead — and the small badge on every answer tells you which one spoke.</p>
            <div className="mt-2.5 grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Thinking mode">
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
            <p className="mt-2 text-[9px] font-semibold text-ink-soft/85">{aiModeLabel(prefs.aiMode)} · {isFirebaseConfigured ? 'Ready across your devices' : 'Works fully offline — curated Lexo brain'}</p>
          </section>

          {/* Privacy & data */}
          <section id="privacy-data" className="mt-4 rounded-3xl border border-ink/10 bg-cream p-4 scroll-mt-4">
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
                  <button onClick={() => { resetPersonalization(); setConfirmReset(false); toast('Fresh start — ask me anything again', '🌱'); }} className="tap rounded-xl bg-tangerine px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-honey">Yes</button>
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
            <p className="max-w-[38ch] text-[9px] font-semibold leading-relaxed text-ink-soft/60">Built for the BuildHybrid AI Hackathon. Imagery © respective owners; see docs/CREDITS.md.</p>
          </footer>
        </div>
      </main>
      {showLocation && <LocationSheet onClose={() => setShowLocation(false)} />}
    </div>
  );
}
