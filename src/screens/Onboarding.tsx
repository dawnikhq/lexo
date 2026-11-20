import { useEffect, useMemo, useState } from 'react';
import Mascot, { LexoLoading } from '../components/Mascot';
import { useApp } from '../state/AppContext';
import { OPTIONS, PART_META, optionLabel, adventureStyle, DISTANCE_LABEL, companyLabel, type PartKey } from '../data/onboarding';
import type { DiscoveryProfile } from '../types';

type Step =
  | 'welcome'
  | 'intro'
  | 'companion'
  | PartKey
  | 'style'
  | 'practicals'
  | 'note'
  | 'reveal'
  | 'account'
  | 'location'
  | 'notifications'
  | 'entering';

const ORDER: Step[] = [
  'welcome', 'intro', 'companion',
  'attention', 'experiencesWanted', 'placeTypes', 'style', 'practicals',
  'note', 'reveal', 'account', 'location', 'notifications', 'entering',
];

const QUESTION_STEPS: Step[] = ['attention', 'experiencesWanted', 'placeTypes', 'style', 'practicals'];

export default function Onboarding() {
  const app = useApp();
  const [step, setStep] = useState<Step>('welcome');
  const [error, setError] = useState<string | null>(null);
  const [locState, setLocState] = useState<'idle' | 'busy' | 'granted' | 'denied' | 'unsupported'>('idle');
  const [account, setAccount] = useState({ name: app.profile.name || '', email: '', password: '' });

  const stepIndex = ORDER.indexOf(step);
  const questionCount = QUESTION_STEPS.length + 1 + 1; // questions + note + reveal
  const questionProgress = useMemo(() => {
    if (step === 'note') return QUESTION_STEPS.length + 1;
    if (step === 'reveal') return QUESTION_STEPS.length + 2;
    const qi = QUESTION_STEPS.indexOf(step);
    return qi >= 0 ? qi + 1 : 0;
  }, [step]);

  const go = (s: Step) => { setError(null); setStep(s); };
  const next = () => go(ORDER[Math.min(stepIndex + 1, ORDER.length - 1)]);
  const back = () => go(ORDER[Math.max(stepIndex - 1, 0)]);

  const draft = app.profile;
  const patchProfile = (patch: Partial<DiscoveryProfile>) =>
    app.setProfile({ ...draft, ...patch, updatedAt: Date.now(), createdAt: draft.createdAt || Date.now() });

  const toggleMulti = (key: PartKey, id: string) => {
    const multi = PART_META[key].multi;
    if (multi) {
      const current = (draft[key] as unknown as string[]) ?? [];
      const nextVal = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
      patchProfile({ [key]: nextVal } as Partial<DiscoveryProfile>);
    } else {
      patchProfile({ [key]: id } as Partial<DiscoveryProfile>);
    }
  };

  const selectedFor = (key: PartKey): string[] => {
    if (PART_META[key].multi) return (draft[key] as unknown as string[]) ?? [];
    const v = draft[key] as unknown as string;
    return v ? [v] : [];
  };

  /* ── Entering → complete onboarding ─────────────────────────────────── */
  useEffect(() => {
    if (step !== 'entering') return;
    const t = window.setTimeout(() => app.completeOnboarding(), 2900);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step === 'entering') {
    return (
      <LexoLoading
        lines={[
          'Having a little look around…',
          'Let’s see what this neighbourhood is hiding.',
          'I have a feeling there’s something interesting nearby.',
          'Just putting a few discoveries together.',
        ]}
      />
    );
  }

  /* ── 01 Welcome ─────────────────────────────────────────────────────── */
  if (step === 'welcome') {
    return (
      <div className="relative flex h-full flex-col overflow-hidden bg-sage-900 text-honey">
        <div aria-hidden className="pointer-events-none absolute -left-24 top-16 h-64 w-64 rounded-full bg-sage-700/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-20 bottom-40 h-72 w-72 rounded-full bg-tangerine/20 blur-3xl" />
        <div className="relative flex flex-1 flex-col items-center justify-center px-8 text-center">
          <div className="anim-fade-up"><Mascot mood="happy" size={190} className="anim-bob" /></div>
          <p className="anim-fade-up delay-1 mt-6 font-display text-[64px] font-black leading-none tracking-tight text-honey">LEXO</p>
          <p className="anim-fade-up delay-2 mt-2 font-display text-lg font-medium italic text-apricot-soft">A more human way to experience the world.</p>
          <p className="anim-fade-up delay-3 mt-6 max-w-[30ch] text-[15px] font-semibold leading-relaxed text-honey/85">
            There’s probably something interesting around you that you’ve never noticed — a beautiful place, an unusual landmark,
            a little piece of history, or somewhere lovely you’d enjoy.
          </p>
          <p className="anim-fade-up delay-3 mt-3 max-w-[32ch] text-[13px] font-medium text-honey/60">
            Lexo helps you find these things, understand the places around you, and discover experiences worth having.
          </p>
        </div>
        <div className="relative shrink-0 px-6 pb-10 pt-2">
          <button onClick={next} className="tap w-full rounded-2xl bg-tangerine py-4 font-display text-lg font-bold text-sage-950 shadow-[0_10px_30px_-8px_rgba(226,112,58,0.65)] transition-colors hover:bg-apricot">
            Let’s explore
          </button>
          <button onClick={() => go('account')} className="tap mx-auto mt-3 block py-2 text-[13px] font-bold text-honey/75 underline underline-offset-4 decoration-honey/30 hover:text-honey">
            I already have an account
          </button>
        </div>
      </div>
    );
  }

  /* ── 02 The introduction ─────────────────────────────────────────────── */
  if (step === 'intro') {
    return (
      <div className="relative flex h-full flex-col overflow-hidden bg-paper">
        <div className="flex flex-1 flex-col items-center justify-center gap-6 px-8 text-center">
          <Mascot mood="curious" size={140} className="anim-drift" />
          <h1 className="font-display text-[34px] font-bold leading-[1.15] text-sage-900">
            You don’t always need a destination.
          </h1>
          <p className="max-w-[34ch] text-[16px] font-semibold leading-relaxed text-ink-soft">
            Sometimes, you just need a good reason to go somewhere.
          </p>
          <p className="max-w-[36ch] text-[14px] leading-relaxed text-ink-soft">
            Lexo finds interesting places around you, introduces you to experiences you might enjoy, and shares the stories behind the places you encounter.
          </p>
          <p className="max-w-[36ch] text-[14px] font-bold leading-relaxed text-sage-800">
            And occasionally — it might just tell you about somewhere lovely you really ought to visit.
          </p>
        </div>
        <div className="shrink-0 px-6 pb-12">
          <button onClick={next} className="tap w-full rounded-2xl bg-sage-800 py-4 font-display text-lg font-bold text-honey hover:bg-sage-700">
            Sounds good
          </button>
        </div>
      </div>
    );
  }

  /* ── 03 Introducing the companion ────────────────────────────────────── */
  if (step === 'companion') {
    return (
      <div className="relative flex h-full flex-col overflow-hidden bg-paper">
        <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
          <Mascot mood="happy" size={170} className="anim-bob" />
          <p className="font-display text-[22px] font-semibold leading-snug text-sage-900">
            Oh, hello there. I’m <span className="text-tangerine-deep">Lexo</span>.
          </p>
          <div className="max-w-[40ch] space-y-3 text-[15px] font-medium leading-relaxed text-ink-soft">
            <p>I’ll help you find interesting places, discover things you might have missed, and occasionally tell you something fascinating about wherever we happen to be.</p>
            <p>I promise not to make every little thing a geography lesson.</p>
            <p className="font-bold text-sage-800">Well — unless you’re into that, haha.</p>
          </div>
        </div>
        <div className="shrink-0 px-6 pb-12">
          <button onClick={next} className="tap w-full rounded-2xl bg-tangerine py-4 font-display text-lg font-bold text-sage-950 hover:bg-apricot">
            Nice to meet you, Lexo
          </button>
        </div>
      </div>
    );
  }

  /* ── The quick getting-to-know-you questions ─────────────────────────── */
  if ((['attention', 'experiencesWanted', 'placeTypes'] as Step[]).includes(step)) {
    const key = step as PartKey;
    const meta = PART_META[key];
    const options = OPTIONS[key];
    const selected = selectedFor(key);
    const isMulti = meta.multi;
    const canContinue = isMulti ? selected.length > 0 : true;

    return (
      <div className="flex h-full flex-col bg-paper">
        {/* header w/ progress */}
        <div className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-4">
          <button onClick={back} aria-label="Go back" className="tap grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-cream text-sage-900">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-sage-200">
            <div className="onboard-progress h-full rounded-full bg-tangerine" style={{ width: `${(questionProgress / questionCount) * 100}%` }} />
          </div>
          <button onClick={next} className="text-[11px] font-extrabold uppercase tracking-widest text-ink-soft/80 underline underline-offset-2">Skip</button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-tangerine-deep">{meta.kicker}</p>
          <h2 className="mt-1.5 font-display text-[22px] font-bold leading-snug text-sage-900">{meta.title}</h2>
          <p className="mt-1 text-[12px] font-semibold text-ink-soft">{meta.sub}</p>

          <div className="mt-4 grid grid-cols-1 gap-2">
            {options.map((o) => {
              const active = selected.includes(o.id);
              return (
                <button
                  key={o.id}
                  onClick={() => toggleMulti(key, o.id)}
                  role={isMulti ? 'checkbox' : 'radio'}
                  aria-checked={active}
                  className={`tap flex items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-colors ${
                    active ? 'border-sage-700 bg-sage-100 shadow-sm' : 'border-ink/10 bg-cream hover:border-sage-400'
                  }`}
                >
                  <span aria-hidden className="text-xl leading-none">{o.icon}</span>
                  <span className="flex-1 text-[13.5px] font-bold leading-snug text-sage-900">{o.label}</span>
                  <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 transition-colors ${active ? 'border-sage-700 bg-sage-700 text-honey' : 'border-ink/20 text-transparent'}`}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9.5 18 20 6" /></svg>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="shrink-0 border-t border-ink/10 bg-cream px-5 pb-8 pt-3">
          <button
            onClick={next}
            disabled={!canContinue && isMulti}
            className="tap w-full rounded-2xl bg-sage-800 py-4 font-display text-lg font-bold text-honey transition-opacity enabled:hover:bg-sage-700 disabled:opacity-35"
          >
            {meta.cta}
          </button>
          {isMulti && <p className="mt-2 text-center text-[10.5px] font-semibold text-ink-soft/80">Pick at least one — you can always change these later.</p>}
        </div>
      </div>
    );
  }


  /* ── Part D+E — Your style: how adventurous, and how far ─────────────── */
  if (step === 'style') {
    const adventure = draft.adventurousness;
    const distance = draft.distancePref;
    return (
      <div className="flex h-full flex-col bg-paper">
        <div className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-4">
          <button onClick={back} aria-label="Go back" className="tap grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-cream text-sage-900">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-sage-200"><div className="onboard-progress h-full rounded-full bg-tangerine" style={{ width: `${(questionProgress / questionCount) * 100}%` }} /></div>
          <button onClick={next} className="text-[11px] font-extrabold uppercase tracking-widest text-ink-soft/80 underline underline-offset-2">Skip</button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-tangerine-deep">Your style</p>
          <h2 className="mt-1.5 font-display text-[22px] font-bold leading-snug text-sage-900">How adventurous are you, and how far will you go?</h2>
          <p className="mt-1 text-[12px] font-semibold text-ink-soft">Two quick ones — tap the closest answer in each.</p>

          <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.18em] text-sage-800">How adventurous are you?</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2">
            {OPTIONS.adventurousness.map((o) => (
              <ChipRow key={o.id} icon={o.icon} label={o.label} active={adventure === o.id} onClick={() => patchProfile({ adventurousness: o.id })} />
            ))}
          </div>

          <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.18em] text-sage-800">How far is worth it?</p>
          <div className="mt-1.5 grid grid-cols-1 gap-2">
            {OPTIONS.distancePref.map((o) => (
              <ChipRow key={o.id} icon={o.icon} label={o.label} active={distance === o.id} onClick={() => patchProfile({ distancePref: o.id })} />
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-ink/10 bg-cream px-5 pb-8 pt-3">
          <button onClick={next} className="tap w-full rounded-2xl bg-sage-800 py-4 font-display text-lg font-bold text-honey hover:bg-sage-700">Continue</button>
        </div>
      </div>
    );
  }

  /* ── Part F+G — Practicals: who with, and the little things ───────────── */
  if (step === 'practicals') {
    const company = selectedFor('company');
    const needs = selectedFor('needs');
    const toggle = (key: 'company' | 'needs', id: string) => {
      const current = (draft[key] as unknown as string[]) ?? [];
      patchProfile({ [key]: current.includes(id) ? current.filter((x) => x !== id) : [...current, id] } as Partial<DiscoveryProfile>);
    };
    return (
      <div className="flex h-full flex-col bg-paper">
        <div className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-4">
          <button onClick={back} aria-label="Go back" className="tap grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-cream text-sage-900">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-sage-200"><div className="onboard-progress h-full rounded-full bg-tangerine" style={{ width: `${(questionProgress / questionCount) * 100}%` }} /></div>
          <button onClick={next} className="text-[11px] font-extrabold uppercase tracking-widest text-ink-soft/80 underline underline-offset-2">Skip</button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-4">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.22em] text-tangerine-deep">The little things</p>
          <h2 className="mt-1.5 font-display text-[22px] font-bold leading-snug text-sage-900">Usually out on your own, or with company?</h2>
          <p className="mt-1 text-[12px] font-semibold text-ink-soft">And anything worth keeping in mind when I suggest places. Pick all that apply.</p>

          <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.18em] text-sage-800">Who comes along?</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {OPTIONS.company.map((o) => (
              <Chip key={o.id} icon={o.icon} label={o.label} active={company.includes(o.id)} onClick={() => toggle('company', o.id)} />
            ))}
          </div>

          <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.18em] text-sage-800">Anything I should keep in mind?</p>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {OPTIONS.needs.map((o) => (
              <Chip key={o.id} icon={o.icon} label={o.label} active={needs.includes(o.id)} onClick={() => toggle('needs', o.id)} />
            ))}
          </div>
        </div>

        <div className="shrink-0 border-t border-ink/10 bg-cream px-5 pb-8 pt-3">
          <button onClick={next} className="tap w-full rounded-2xl bg-sage-800 py-4 font-display text-lg font-bold text-honey hover:bg-sage-700">Almost done</button>
        </div>
      </div>
    );
  }

  /* ── Part I — the final question (now optional flavour) ───────────────── */
  if (step === 'note') {
    return (
      <div className="flex h-full flex-col bg-paper">
        <div className="flex shrink-0 items-center gap-3 px-4 pb-2 pt-4">
          <button onClick={back} aria-label="Go back" className="tap grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-cream text-sage-900">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <div className="h-2 flex-1 overflow-hidden rounded-full bg-sage-200"><div className="h-full rounded-full bg-tangerine" style={{ width: '92%' }} /></div>
        </div>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 px-7 text-center">
          <Mascot mood="thinking" size={120} />
          <h2 className="font-display text-[24px] font-bold leading-snug text-sage-900">
            I think I’m getting a picture of where you’d like to go…
          </h2>
          <p className="max-w-[36ch] text-[14px] font-medium leading-relaxed text-ink-soft">
            Before we go exploring — is there anything else you’d like me to know? Perhaps you love quiet places, enjoy learning about wildlife, prefer beautiful landscapes, or simply like finding places most people haven’t heard about.
          </p>
          <textarea
            value={draft.note}
            onChange={(e) => patchProfile({ note: e.target.value })}
            placeholder="Tell me what you enjoy…"
            rows={4}
            maxLength={400}
            className="w-full resize-none rounded-2xl border-2 border-ink/10 bg-cream p-4 text-[14px] font-medium leading-relaxed text-sage-900 placeholder:text-ink/35 focus:border-sage-600"
          />
          <p className="text-[10px] font-semibold text-ink-soft/70">{draft.note.length}/400 — completely optional</p>
        </div>
        <div className="shrink-0 px-6 pb-10">
          <button onClick={() => go('reveal')} className="tap w-full rounded-2xl bg-tangerine py-4 font-display text-lg font-bold text-sage-950 hover:bg-apricot">
            Let’s discover something
          </button>
          <button onClick={() => go('reveal')} className="tap mt-2 block w-full py-2 text-[12px] font-bold text-ink-soft underline underline-offset-4 decoration-ink/20">
            I’ll tell you later
          </button>
        </div>
      </div>
    );
  }

  /* ── 13 — Your world, your interests (profile reveal) ────────────────── */
  if (step === 'reveal') {
    const interests = (draft.attention.length ? draft.attention : ['landscapes', 'history', 'culture']).slice(0, 3).map(optionLabel);
    const wanted = (draft.experiencesWanted.length ? draft.experiencesWanted : ['beautiful-view', 'learn']).slice(0, 2).map(optionLabel);
    const style = adventureStyle(draft.adventurousness);
    return (
      <div className="flex h-full flex-col bg-sage-900 text-honey">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 overflow-y-auto no-scrollbar px-7 py-6 text-center">
          <Mascot mood="happy" size={130} className="anim-bob" />
          <p className="font-display text-[26px] font-bold leading-snug">
            Well, this is interesting. I’ve got a little idea of what catches your attention.
          </p>
          <p className="max-w-[34ch] text-[13px] font-semibold text-honey/70">And I think we’re going to find some lovely places together. Here’s what I’ve picked up so far.</p>

          <div className="w-full space-y-3 rounded-3xl border border-honey/15 bg-sage-800/60 p-5 text-left">
            <ProfileRow label="Your discovery interests">{interests.join(' · ')}</ProfileRow>
            <ProfileRow label="Your preferred experiences">{wanted.join(' · ')} {DISTANCE_LABEL[draft.distancePref] ? `· Happy travelling ${DISTANCE_LABEL[draft.distancePref].toLowerCase()}` : ''}</ProfileRow>
            <ProfileRow label="Your exploration style">{style}</ProfileRow>
            {draft.company.length > 0 && <ProfileRow label="Usually exploring">{draft.company.map(companyLabel).join(' · ')}</ProfileRow>}
            {draft.note.trim() && <ProfileRow label="In your own words">“{draft.note.trim()}”</ProfileRow>}
          </div>
          <p className="text-[10.5px] font-semibold text-honey/50">This stays editable forever — I’ll keep learning as we discover more together.</p>
        </div>
        <div className="shrink-0 px-6 pb-10">
          <button onClick={next} className="tap w-full rounded-2xl bg-tangerine py-4 font-display text-lg font-bold text-sage-950 hover:bg-apricot">
            That sounds about right
          </button>
          <button onClick={() => go('attention')} className="tap mt-2 block w-full py-2 text-[12px] font-bold text-honey/70 underline underline-offset-4 decoration-honey/25">
            Let me change something
          </button>
        </div>
      </div>
    );
  }

  /* ── 14/15 — Account (local in this build) ───────────────────────────── */
  if (step === 'account') {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(account.email);
    const nameOk = account.name.trim().length >= 2;
    const passOk = account.password.length >= 6;
    const ready = emailOk && nameOk && passOk;

    const create = async () => {
      if (!ready) { setError('Give me a name, a real email and a 6+ character password, and we’re in.'); return; }
      // Hash locally (SHA-256) so we never store plaintext — real auth ships with Firebase in the submission build.
      try {
        const bytes = new TextEncoder().encode(account.password);
        const digest = await crypto.subtle.digest('SHA-256', bytes);
        const hash = Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem('lexo:credential', JSON.stringify({ email: account.email.trim().toLowerCase(), hash, ts: Date.now() }));
      } catch { /* subtle crypto unavailable — the account is still local-only */ }
      patchProfile({ name: account.name.trim() });
      go('location');
    };

    return (
      <div className="flex h-full flex-col bg-paper">
        <button onClick={back} aria-label="Go back" className="tap absolute left-4 top-4 z-10 grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-cream text-sage-900">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-4 overflow-y-auto no-scrollbar px-8 py-8 text-center">
          <Mascot mood="welcome" size={110} />
          <h2 className="font-display text-[28px] font-bold leading-tight text-sage-900">Let’s make this official.</h2>
          <p className="max-w-[36ch] text-[13px] font-medium leading-relaxed text-ink-soft">
            Create an account so your saved places, interests and discoveries stay with you wherever you go.
          </p>
          <form className="w-full max-w-sm space-y-3 text-left" onSubmit={(e) => { e.preventDefault(); void create(); }}>
            <Field label="Full name" value={account.name} onChange={(v) => setAccount({ ...account, name: v })} placeholder="Ada Okafor" autoComplete="name" autoFocus />
            <Field label="Email address" type="email" value={account.email} onChange={(v) => setAccount({ ...account, email: v })} placeholder="you@example.com" autoComplete="email" />
            <Field label="Password" type="password" value={account.password} onChange={(v) => setAccount({ ...account, password: v })} placeholder="6+ characters" autoComplete="new-password" />
            {error && <p className="rounded-xl bg-tangerine/15 px-3 py-2 text-[12px] font-bold text-tangerine-deep">{error}</p>}
            <button type="submit" disabled={!ready} className="tap w-full rounded-2xl bg-sage-800 py-4 font-display text-lg font-bold text-honey transition-opacity enabled:hover:bg-sage-700 disabled:opacity-40">
              Create my account
            </button>
          </form>
          <p className="max-w-[38ch] text-[10.5px] font-semibold leading-relaxed text-ink-soft/80">
            Demo build: your account lives only in this browser — nothing is transmitted. The submission build signs in with Firebase Authentication.
          </p>
        </div>
      </div>
    );
  }

  /* ── 17 — Location primer ────────────────────────────────────────────── */
  if (step === 'location') {
    const allow = () => {
      if (!navigator.geolocation) { setLocState('unsupported'); return; }
      setLocState('busy');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          app.setPrefs({ ...app.prefs, locationUsed: 'device', deviceCoords: { lat: pos.coords.latitude, lng: pos.coords.longitude } });
          setLocState('granted');
          window.setTimeout(next, 900);
        },
        () => setLocState('denied'),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
      );
    };
    return (
      <div className="flex h-full flex-col bg-paper">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
          <Mascot mood="curious" size={150} />
          <h2 className="font-display text-[26px] font-bold leading-snug text-sage-900">Now this is where things get interesting.</h2>
          <p className="max-w-[38ch] text-[14px] font-medium leading-relaxed text-ink-soft">
            I’d love to know what’s around you — your location helps me find relevant recommendations, understand your surroundings, and share interesting things when you’re nearby.
          </p>
          <p className="max-w-[36ch] rounded-2xl border border-sage-300 bg-sage-50 px-4 py-2.5 text-[12px] font-bold text-sage-800">
            You remain in control of when and how your location is used. It never leaves this device.
          </p>
          {locState === 'granted' && <p className="anim-fade-up text-[15px] font-extrabold text-sage-700">Lovely. Precise discovery is on. ✓</p>}
          {locState === 'denied' && (
            <div className="anim-fade-up space-y-1">
              <p className="text-[14px] font-extrabold text-tangerine-deep">No stress — I work fine without it.</p>
              <p className="text-[11px] font-semibold text-ink-soft">I’ll use a chosen area instead. Change it any time on the home screen.</p>
            </div>
          )}
          {locState === 'unsupported' && <p className="text-[13px] font-bold text-tangerine-deep">This browser can’t share location — pick an area instead.</p>}
        </div>
        <div className="shrink-0 px-6 pb-10">
          {locState === 'denied' || locState === 'unsupported' ? (
            <button onClick={next} className="tap w-full rounded-2xl bg-sage-800 py-4 font-display text-lg font-bold text-honey hover:bg-sage-700">Continue with an area</button>
          ) : (
            <button onClick={allow} disabled={locState === 'busy'} className="tap w-full rounded-2xl bg-tangerine py-4 font-display text-lg font-bold text-sage-950 enabled:hover:bg-apricot disabled:opacity-60">
              {locState === 'busy' ? 'Asking your browser…' : 'Allow location access'}
            </button>
          )}
          <button onClick={next} className="tap mt-2 block w-full py-2 text-[12px] font-bold text-ink-soft underline underline-offset-4 decoration-ink/20">Maybe later</button>
        </div>
      </div>
    );
  }

  /* ── 18 — Notification preferences ───────────────────────────────────── */
  if (step === 'notifications') {
    const enable = () => {
      app.setPrefs({ ...app.prefs, notifications: { ...app.prefs.notifications, enabled: true } });
      try { Notification?.requestPermission?.(); } catch { /* not fatal */ }
      go('entering');
    };
    const later = () => {
      app.setPrefs({ ...app.prefs, notifications: { ...app.prefs.notifications, enabled: false } });
      go('entering');
    };
    return (
      <div className="flex h-full flex-col bg-paper">
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
          <div className="anim-bell"><Mascot mood="curious" size={150} /></div>
          <h2 className="font-display text-[26px] font-bold leading-snug text-sage-900">I occasionally come across places I think you’d enjoy…</h2>
          <p className="max-w-[36ch] text-[14px] font-medium leading-relaxed text-ink-soft">
            Would you like me to let you know when something interesting is nearby? I’ll try not to become that friend who messages every five minutes.
          </p>
        </div>
        <div className="shrink-0 space-y-2 px-6 pb-10">
          <button onClick={enable} className="tap w-full rounded-2xl bg-tangerine py-4 font-display text-lg font-bold text-sage-950 hover:bg-apricot">Yes, let me know</button>
          <button onClick={later} className="tap w-full rounded-2xl border-2 border-sage-800 bg-cream py-4 font-display text-lg font-bold text-sage-900 hover:bg-sage-50">I’ll decide later</button>
        </div>
      </div>
    );
  }

  return null;
}

function ChipRow({ icon, label, active, onClick }: { icon?: string; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      role="radio"
      aria-checked={active}
      className={`tap flex items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left transition-colors ${active ? 'border-sage-700 bg-sage-100 shadow-sm' : 'border-ink/10 bg-cream hover:border-sage-400'}`}
    >
      <span aria-hidden className="text-lg leading-none">{icon}</span>
      <span className="flex-1 text-[12.5px] font-bold leading-snug text-sage-900">{label}</span>
      <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border-2 transition-colors ${active ? 'border-sage-700 bg-sage-700 text-honey' : 'border-ink/20 text-transparent'}`}>
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9.5 18 20 6" /></svg>
      </span>
    </button>
  );
}

function Chip({ icon, label, active, onClick }: { icon?: string; label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`tap inline-flex items-center gap-2 rounded-full border-2 px-3.5 py-2 text-[12px] font-bold transition-colors ${active ? 'border-sage-700 bg-sage-100 text-sage-900' : 'border-ink/10 bg-cream text-ink-soft hover:border-sage-400'}`}
    >
      {icon && <span aria-hidden>{icon}</span>}
      {label}
    </button>
  );
}

function ProfileRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[9.5px] font-extrabold uppercase tracking-[0.18em] text-apricot-soft">{label}</p>
      <p className="mt-0.5 text-[13px] font-semibold leading-snug text-honey">{children}</p>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, type = 'text', autoComplete, autoFocus }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; type?: string; autoComplete?: string; autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="mb-1 block text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">{label}</span>
      <input
        type={type}
        value={value}
        autoFocus={autoFocus}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-2xl border-2 border-ink/10 bg-cream px-4 py-3 text-[14px] font-semibold text-sage-900 placeholder:text-ink/35 focus:border-sage-600"
      />
    </label>
  );
}
