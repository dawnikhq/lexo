import { useEffect, useState } from 'react';
import Mascot from '../components/Mascot';
import { useApp } from '../state/AppContext';
import { OPTIONS, optionLabel, adventureStyle, DISTANCE_LABEL, companyLabel } from '../data/onboarding';
import { signInWithEmail, signUpWithEmail, signInWithGoogle, signInWithApple, authConfigured, authErrorMessage } from '../lib/auth';
import { navigate } from '../lib/router';
import { createLocalCredential, verifyLocalCredential } from '../lib/localAccount';
import LocationPicker from '../components/LocationPicker';
import type { DiscoveryProfile } from '../types';

type Step =
  | 'welcome'
  | 'account'
  | 'arrived'
  | 'location'
  | 'attention'
  | 'experiencesWanted'
  | 'placeTypes'
  | 'adventurousness'
  | 'distancePref'
  | 'company'
  | 'needs'
  | 'note'
  | 'reveal'
  | 'entering';

// First-time visitors do the whole discovery interview FIRST, then create their
// account at the reveal — signup is the last thing before the app, never a gate.
const ORDER: Step[] = [
  'welcome', 'location',
  'attention', 'experiencesWanted', 'placeTypes', 'adventurousness', 'distancePref', 'company', 'needs', 'note', 'reveal', 'account', 'arrived', 'entering',
];


const IMG = {
  day: '/onboarding/lexi-day.jpg',
  dayRight: '/onboarding/lexi-day-right.jpg',
  night: '/onboarding/lexi-night.jpg',
};

export default function Onboarding() {
  const app = useApp();
  const [step, setStep] = useState<Step>('welcome');
  const [error, setError] = useState<string | null>(null);
  const [locState, setLocState] = useState<'idle' | 'busy' | 'granted' | 'denied' | 'unsupported'>('idle');
  const [account, setAccount] = useState({ name: app.profile.name || '', email: '', password: '', mode: 'signup' as 'signup' | 'signin' });
  const [emailOpen, setEmailOpen] = useState(false);

  const stepIndex = ORDER.indexOf(step);
  const go = (s: Step) => { setError(null); setStep(s); };
  const next = () => go(ORDER[Math.min(stepIndex + 1, ORDER.length - 1)]);
  const back = () => go(ORDER[Math.max(stepIndex - 1, 0)]);

  const draft = app.profile;
  const patchProfile = (patch: Partial<DiscoveryProfile>) =>
    app.setProfile({ ...draft, ...patch, updatedAt: Date.now(), createdAt: draft.createdAt || Date.now() });

  const toggleMulti = (key: 'attention' | 'experiencesWanted' | 'placeTypes' | 'needs', id: string) => {
    const current = (draft[key] as unknown as string[]) ?? [];
    const nextVal = current.includes(id) ? current.filter((x) => x !== id) : [...current, id];
    patchProfile({ [key]: nextVal } as Partial<DiscoveryProfile>);
  };
  const selectedFor = (key: 'attention' | 'experiencesWanted' | 'placeTypes' | 'needs'): string[] =>
    (draft[key] as unknown as string[]) ?? [];

  // 'arrived' follows the account step now — keep the short celebratory beat, then finish.
  useEffect(() => {
    if (step !== 'arrived') return;
    const t = window.setTimeout(() => go('entering'), 2600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  // Already signed in (e.g. arrived via /signin, or Google above)? Don't ask again.
  useEffect(() => {
    if (step !== 'account' || !app.authUser) return;
    const name = app.authUser.displayName?.trim() || draft.name || app.profile.name;
    if (name !== draft.name) patchProfile({ name });
    go('arrived');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, app.authUser]);

  useEffect(() => {
    if (step !== 'entering') return;
    const t = window.setTimeout(() => app.completeOnboarding(), 2600);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step]);

  if (step === 'arrived') {
    return <ArrivalScreen subtitle="I think we’re going to find some interesting things around here." cta="Skip" onCta={() => go('location')} />;
  }
  if (step === 'entering') {
    return <ArrivalScreen subtitle="Just putting the last few discoveries together." cta="Skip" onCta={() => app.completeOnboarding()} final />;
  }

  if (step === 'welcome') {
    return (
      <div className="relative h-full w-full overflow-y-auto no-scrollbar bg-paper">
        {/* Nav row — frame 01: wordmark left · tagline right */}
        <div className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 pt-4 md:px-8">
          <span className="font-display text-[28px] font-extrabold lowercase leading-none tracking-[-0.035em] text-ink">lexo</span>
          <span className="text-[7px] font-bold uppercase tracking-[0.3em] text-ink-soft">A companion for the curious</span>
        </div>

        <div className="mx-auto grid w-full max-w-6xl items-center gap-6 px-5 pb-12 pt-5 md:px-8 lg:grid-cols-2 lg:gap-14 lg:pt-12">
          {/* Photo — Table Mountain, like the frame */}
          <div className="relative order-1 lg:order-2">
            <div className="overflow-hidden rounded-[28px]">
              <img src="/aspen-table-mountain.jpg" alt="Table Mountain rising above Cape Town at golden hour" className="h-60 w-full object-cover object-[62%_38%] sm:h-72 lg:h-[500px]" />
            </div>
            <span className="absolute left-4 top-4 rounded-full bg-paper px-4 py-2 text-[8px] font-bold uppercase tracking-[0.18em] text-ink shadow-sm">A little wonder, everywhere.</span>
            <div className="absolute -bottom-6 right-4 grid h-24 w-24 place-items-center rounded-full border-4 border-paper bg-apricot-soft lg:h-32 lg:w-32">
              <Mascot mood="welcome" size={96} className="h-[72px] w-[72px] lg:h-[104px] lg:w-[104px]" />
            </div>
          </div>

          {/* Copy — the frame-01 lines, verbatim */}
          <div className="order-2 lg:order-1">
            <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">The world is closer than you think</p>
            <h1 className="mt-3 font-display text-[clamp(1.9rem,9.2vw,4rem)] font-bold leading-[1.02] tracking-[-0.03em] text-ink [text-wrap:balance]">
              You don’t always<br />need a destination.
            </h1>
            <p className="mt-4 max-w-md text-[15px] font-medium leading-snug text-ink-soft">Sometimes, you just need a good reason to go somewhere.</p>
            <span aria-hidden className="mt-4 block h-1 w-12 rounded-full bg-ember" />
            <p className="mt-4 text-[12.5px] font-semibold leading-relaxed text-ink">Find lovely places. Hear their stories.<br />Let a little curiosity lead the way.</p>
            <button
              onClick={() => { setAccount((a) => ({ ...a, mode: 'signup' })); setEmailOpen(false); next(); }}
              className="tap mt-6 grid h-14 w-full max-w-xs grid-cols-[1fr_auto_1fr] items-center rounded-2xl bg-ink px-5 font-display text-[16px] font-bold text-paper transition-transform hover:-translate-y-0.5"
            >
              <span />
              <span>Let’s explore</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden className="justify-self-end"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
            </button>
            <button onClick={() => navigate('/signin')} className="tap mt-3 block text-[11px] font-medium text-ink-soft underline underline-offset-4 decoration-ink/20 hover:text-ink">
              I already have an account
            </button>
            <ul className="mt-7 hidden space-y-2.5 text-[12px] font-semibold text-ink-soft lg:block">
              {['Places worth finding', 'Stories worth hearing', 'A little unexpected'].map((line) => (
                <li key={line} className="flex items-center gap-2">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--color-ember)" aria-hidden><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    );
  }

  if (step === 'account') {
    const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(account.email);
    const nameOk = account.mode === 'signin' || account.name.trim().length >= 2;
    const passOk = account.password.length >= 6;
    const ready = emailOk && nameOk && passOk;
    const finish = (displayName?: string | null) => {
      const fallbackName = displayName?.trim() || account.name.trim() || account.email.split('@')[0] || draft.name;
      patchProfile({ name: fallbackName });
      go('arrived');
    };
    const submitEmail = async () => {
      setError(null);
      if (!ready) { setError(account.mode === 'signup' ? 'Give me a name, a real email and a 6+ character password, and we’re in.' : 'Email and a 6+ character password, please.'); return; }
      try {
        if (authConfigured) {
          if (account.mode === 'signup') await signUpWithEmail(account.name, account.email, account.password);
          else await signInWithEmail(account.email, account.password);
          finish(account.name);
          return;
        }
        // Demo build: SHA-256 hash stored locally — never plaintext, never transmitted.
        if (account.mode === 'signup') {
          await createLocalCredential(account.name, account.email, account.password);
          finish(account.name);
        } else {
          const local = await verifyLocalCredential(account.email, account.password);
          if (!local) {
            setError('That doesn’t match the account on this browser. Try again?');
            return;
          }
          finish(local.name);
        }
      } catch (err) {
        setError(authErrorMessage(err));
      }
    };
    const oauth = async (provider: 'google' | 'apple') => {
      setError(null);
      if (!authConfigured) {
        setError(`${provider === 'google' ? 'Google' : 'Apple'} sign-in switches on after the account service is connected. This preview build can use email below.`);
        return;
      }
      try {
        const user = provider === 'google' ? await signInWithGoogle() : await signInWithApple();
        finish(user.displayName);
      } catch (err) {
        setError(authErrorMessage(err));
      }
    };
    return (
      <Screen background={IMG.day} position="62% 25%" overlay="linear-gradient(90deg, rgba(251,247,239,.28) 0%, rgba(251,247,239,.08) 42%, rgba(251,247,239,.82) 100%), linear-gradient(0deg, rgba(251,247,239,.75) 0%, rgba(251,247,239,0) 38%)" tone="light">
        <TopBar right={<SkipButton label="Skip for now" onClick={() => go('location')} />} />
        <div className="flex min-h-0 flex-1 items-center justify-center px-5 py-6 sm:justify-end sm:px-10 lg:px-16">
          <div className="w-full max-w-md rounded-[2rem] border border-white/60 bg-paper/82 p-6 shadow-[0_30px_80px_-35px_rgba(26,43,32,.7)] backdrop-blur-xl sm:p-7">
            <p className="text-[9px] font-extrabold uppercase tracking-[0.28em] text-tangerine-deep">Account</p>
            <h1 className="mt-2 font-display text-4xl font-black leading-[0.98] tracking-tight text-sage-950 sm:text-5xl">I’d love to keep <span className="text-tangerine-deep">discovering</span> things with you.</h1>
            <p className="mt-3 text-[13px] font-semibold leading-snug text-sage-800">Create an account so your saved places, interests and discoveries stay with you wherever you go.</p>

            <div className="mt-5 space-y-2.5">
              <button onClick={() => void oauth('google')} className="tap flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-ink/10 bg-white text-[13px] font-extrabold text-sage-900 shadow-sm hover:border-sage-500"><GoogleMark />Continue with Google</button>
              <button onClick={() => void oauth('apple')} className="tap flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-sage-950 text-[13px] font-extrabold text-white hover:bg-sage-800"><AppleMark />Continue with Apple</button>
              <button onClick={() => setEmailOpen((v) => !v)} aria-expanded={emailOpen} className="tap flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-sage-800 bg-paper text-[13px] font-extrabold text-sage-900 hover:bg-sage-50"><EnvelopeMark />Continue with email</button>
            </div>

            {emailOpen && (
              <form className="mt-4 space-y-2.5" onSubmit={(e) => { e.preventDefault(); void submitEmail(); }}>
                <div className="grid grid-cols-2 rounded-2xl border border-ink/10 bg-parchment p-1" role="tablist" aria-label="Sign up or sign in">
                  {(['signup', 'signin'] as const).map((m) => (
                    <button key={m} type="button" role="tab" aria-selected={account.mode === m} onClick={() => setAccount((a) => ({ ...a, mode: m }))} className={`tap rounded-xl py-2.5 text-[10px] font-extrabold uppercase tracking-[0.18em] ${account.mode === m ? 'bg-sage-950 text-honey' : 'text-ink-soft'}`}>{m === 'signup' ? 'Sign up' : 'Sign in'}</button>
                  ))}
                </div>
                {account.mode === 'signup' && <input value={account.name} onChange={(e) => setAccount({ ...account, name: e.target.value })} placeholder="Full name" autoComplete="name" aria-label="Full name" className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 text-[13px] font-semibold outline-none focus:border-sage-600" />}
                <input type="email" value={account.email} onChange={(e) => setAccount({ ...account, email: e.target.value })} placeholder="Email" autoComplete="email" aria-label="Email" required className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 text-[13px] font-semibold outline-none focus:border-sage-600" />
                <input type="password" value={account.password} onChange={(e) => setAccount({ ...account, password: e.target.value })} placeholder={account.mode === 'signup' ? '6+ character password' : 'Password'} autoComplete={account.mode === 'signup' ? 'new-password' : 'current-password'} aria-label="Password" required className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 text-[13px] font-semibold outline-none focus:border-sage-600" />
                {error && <p role="alert" className="rounded-2xl bg-tangerine/15 px-4 py-2.5 text-[11.5px] font-bold leading-snug text-tangerine-deep">{error}</p>}
                <button type="submit" disabled={!ready} className="tap h-12 w-full rounded-2xl bg-tangerine text-[12px] font-extrabold uppercase tracking-[0.16em] text-honey transition-opacity enabled:hover:bg-tangerine-deep disabled:opacity-40">{account.mode === 'signup' ? 'Create my account' : 'Sign in'}</button>
                <p className="text-center text-[10px] font-semibold text-ink-soft/80">{authConfigured ? 'Secured with your Lexo account.' : 'Preview build: the account lives only in this browser — nothing is transmitted.'}</p>
              </form>
            )}
            {!emailOpen && error && <p role="alert" className="mt-3 rounded-2xl bg-tangerine/15 px-4 py-2.5 text-[11.5px] font-bold leading-snug text-tangerine-deep">{error}</p>}
            <button onClick={() => { setAccount((a) => ({ ...a, mode: a.mode === 'signup' ? 'signin' : 'signup' })); setEmailOpen(true); }} className="tap mt-4 block w-full text-center text-[11.5px] font-bold text-sage-800">{account.mode === 'signup' ? 'Already have an account? ' : 'New to Lexo? '}<span className="font-extrabold underline underline-offset-4 decoration-tangerine/50">{account.mode === 'signup' ? 'Sign in' : 'Create an account'}</span></button>
          </div>
        </div>
      </Screen>
    );
  }

  if (step === 'location') {
    const allow = () => {
      if (!navigator.geolocation) { setLocState('unsupported'); return; }
      setLocState('busy');
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          app.setPrefs({ ...app.prefs, locationUsed: 'device', deviceCoords: { lat: pos.coords.latitude, lng: pos.coords.longitude } });
          setLocState('granted');
          window.setTimeout(() => go('attention'), 750);
        },
        () => setLocState('denied'),
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
      );
    };
    return (
      <Screen background={IMG.dayRight} position="68% 28%" overlay="linear-gradient(90deg, rgba(251,247,239,.95) 0%, rgba(251,247,239,.88) 36%, rgba(251,247,239,.22) 68%, rgba(251,247,239,0) 100%)" tone="light">
        <TopBar right={<SkipButton label="Maybe later" onClick={() => go('attention')} />} />
        <div className="flex min-h-0 flex-1 items-center px-5 py-6 sm:px-10 lg:px-16">
          <div className="max-w-xl">
            <h1 className="font-display text-[40px] font-black leading-[0.98] tracking-tight text-sage-950 sm:text-6xl">Now, this is where things get <span className="relative inline-block italic text-tangerine-deep">interesting.<svg aria-hidden viewBox="0 0 250 18" className="absolute -bottom-2 left-0 h-3 w-full text-tangerine"><path d="M4 12c58-8 184-8 242 0" stroke="currentColor" strokeWidth="6" strokeLinecap="round" fill="none"/></svg></span></h1>
            <p className="mt-4 max-w-[40ch] text-[16px] font-semibold leading-snug text-sage-900">I’d love to know what’s around you so I can introduce you to places worth discovering.</p>
            <div className="mt-5 max-w-md rounded-3xl border border-white/70 bg-paper/85 p-4 shadow-xl backdrop-blur">
              <Reason icon="🧭" title="Your location" body="helps me find relevant recommendations" />
              <Reason icon="🏙️" title="Understand" body="your surroundings and share interesting things when you’re nearby" />
              <Reason icon="🛡️" title="You remain in control" body="of when and how your location is used" last />
            </div>
            {locState === 'denied' && <p className="mt-3 max-w-md text-[12px] font-extrabold text-tangerine-deep">No stress — pick anywhere below and I’ll use that instead.</p>}
            {locState === 'unsupported' && <p className="mt-3 max-w-md text-[12px] font-extrabold text-tangerine-deep">This browser can’t share location — pick anywhere below.</p>}
            <div className="mt-4 flex max-w-md flex-col gap-2 sm:flex-row">
              <button onClick={allow} disabled={locState === 'busy'} className="tap flex h-13 flex-1 items-center justify-center gap-2 rounded-2xl bg-sage-950 px-5 py-4 font-display text-[15px] font-black text-honey disabled:opacity-60"><PinMark />{locState === 'busy' ? 'Asking…' : 'Allow location access'}</button>
              <button onClick={() => go('attention')} className="tap h-13 rounded-2xl border border-sage-800 bg-paper px-6 py-4 font-display text-[15px] font-black text-sage-900">Maybe later</button>
            </div>
            <div className="mt-4 max-w-md">
              <p className="mb-1.5 text-[9px] font-extrabold uppercase tracking-[0.22em] text-sage-800/80">Or choose anywhere in the world</p>
              <LocationPicker compact onPicked={() => go('attention')} />
            </div>
          </div>
        </div>
      </Screen>
    );
  }

  if (step === 'attention') {
    const selected = selectedFor('attention');
    return (
      <QuestionShell index={1} title="What catches your attention?" sub="Pick a few things that feel like you. I’ll take it from there." note="A starting point, not a personality test. Your curiosity can always change." footnote="" cta="That’s me" canContinue={selected.length > 0} onBack={back} onSkip={next} onCta={next} onRight={<Spark />}>
        {OPTIONS.attention.map((o) => <OptionRow key={o.id} icon={o.icon} label={o.label} active={selected.includes(o.id)} onClick={() => toggleMulti('attention', o.id)} />)}
      </QuestionShell>
    );
  }

  if (step === 'experiencesWanted') {
    const selected = selectedFor('experiencesWanted');
    return (
      <QuestionShell index={2} title="Now let’s talk about experiences." sub="Imagine you have a completely free afternoon and nowhere in particular to be. What sounds most appealing?" cta="Let’s keep going" canContinue={selected.length > 0} onBack={back} onSkip={next} onCta={next}>
        {OPTIONS.experiencesWanted.map((o) => <OptionRow key={o.id} icon={o.icon} label={o.label} active={selected.includes(o.id)} onClick={() => toggleMulti('experiencesWanted', o.id)} />)}
      </QuestionShell>
    );
  }

  if (step === 'placeTypes') {
    const selected = selectedFor('placeTypes');
    return (
      <QuestionShell index={3} title="What kind of places attract you?" sub="Some people love the outdoors, others enjoy discovering interesting places within cities, and some are happy to explore just about anything." footnote="Where would you naturally gravitate towards?" cta="These look lovely" canContinue={selected.length > 0} onBack={back} onSkip={next} onCta={next}>
        {OPTIONS.placeTypes.map((o) => <OptionRow key={o.id} icon={o.icon} label={o.label} active={selected.includes(o.id)} onClick={() => toggleMulti('placeTypes', o.id)} compact />)}
      </QuestionShell>
    );
  }

  if (step === 'adventurousness') {
    const selected = draft.adventurousness;
    return (
      <QuestionShell index={4} title="How adventurous are you?" sub="Let’s see how much of an explorer we’re dealing with. How do you feel about discovering somewhere you haven’t been before?" cta="That makes sense" canContinue={!!selected} onBack={back} onSkip={next} onCta={next}>
        {OPTIONS.adventurousness.map((o) => <OptionRow key={o.id} icon={o.icon} label={o.label} active={selected === o.id} onClick={() => patchProfile({ adventurousness: o.id })} single />)}
      </QuestionShell>
    );
  }

  if (step === 'distancePref') {
    const selected = draft.distancePref;
    return (
      <QuestionShell index={5} title="How far would you go?" sub="A lovely discovery doesn’t always have to be miles away. How far would you normally be comfortable travelling?" cta="That works" canContinue={!!selected} onBack={back} onSkip={next} onCta={next}>
        {OPTIONS.distancePref.map((o) => <OptionRow key={o.id} icon={o.icon} label={o.label} active={selected === o.id} onClick={() => patchProfile({ distancePref: o.id })} single />)}
      </QuestionShell>
    );
  }

  if (step === 'company') {
    const selected = draft.company;
    return (
      <QuestionShell index={6} title="Who do you usually explore with?" sub="Are you usually out discovering places on your own or do you have company?" cta="Let’s keep going" canContinue onBack={back} onSkip={next} onCta={next}>
        {OPTIONS.company.map((o) => <OptionRow key={o.id} icon={o.icon} label={o.label} active={selected.includes(o.id)} onClick={() => patchProfile({ company: [o.id] })} single />)}
      </QuestionShell>
    );
  }

  if (step === 'needs') {
    const selected = selectedFor('needs');
    return (
      <QuestionShell index={7} title="The little things that matter." sub="Anything I should always consider when suggesting places? Pick all that apply — skip if nothing comes to mind." cta="Almost done" canContinue onBack={back} onSkip={next} onCta={next}>
        {OPTIONS.needs.map((o) => <OptionRow key={o.id} icon={o.icon} label={o.label} active={selected.includes(o.id)} onClick={() => toggleMulti('needs', o.id)} compact />)}
      </QuestionShell>
    );
  }

  if (step === 'note') {
    return (
      <QuestionShell index={8} title="I think I’m getting a picture of where you’d like to go…" sub="Before we go exploring — is there anything else you’d like me to know? Perhaps you love quiet places, enjoy learning about wildlife, prefer beautiful landscapes, or simply like finding somewhere most people haven’t heard about." cta="Let’s discover something" canContinue onBack={back} onSkip={() => go('reveal')} onCta={() => go('reveal')}>
        <textarea
          value={draft.note}
          onChange={(e) => patchProfile({ note: e.target.value })}
          placeholder="Tell me what you enjoy…"
          rows={5}
          maxLength={400}
          className="min-h-36 w-full resize-none rounded-3xl border-2 border-ink/10 bg-white/85 p-5 text-[14px] font-semibold leading-relaxed text-sage-900 outline-none backdrop-blur placeholder:text-ink/35 focus:border-sage-600"
        />
        <p className="px-1 text-[10px] font-semibold text-ink-soft/70">{draft.note.length}/400 — completely optional</p>
      </QuestionShell>
    );
  }

  if (step === 'reveal') {
    const interests = (draft.attention.length ? draft.attention : ['landscapes', 'history', 'culture']).slice(0, 3).map(optionLabel);
    const wanted = (draft.experiencesWanted.length ? draft.experiencesWanted : ['beautiful-view', 'learn']).slice(0, 2).map(optionLabel);
    const style = adventureStyle(draft.adventurousness);
    return (
      <Screen background={IMG.night} position="50% 35%" overlay="linear-gradient(90deg, rgba(8,15,12,.82) 0%, rgba(8,15,12,.55) 48%, rgba(8,15,12,.18) 100%)" tone="dark">
        <TopBar dark right={<SkipButton label="Skip" onClick={() => go('account')} dark />} />
        <div className="flex min-h-0 flex-1 items-center px-6 py-8 sm:px-10 lg:px-16">
          <div className="max-w-2xl text-honey">
            <Mascot mood="happy" size={112} className="anim-bob" />
            <h1 className="mt-4 font-display text-4xl font-black leading-[1.0] tracking-tight sm:text-6xl">Well, this is interesting.<br />I’ve got a little idea.</h1>
            <div className="mt-6 w-full max-w-md space-y-3 rounded-3xl border border-honey/15 bg-black/45 p-5 text-left backdrop-blur">
              <RevealRow label="Your discovery interests">{interests.join(' · ')}</RevealRow>
              <RevealRow label="Your preferred experiences">{wanted.join(' · ')} {DISTANCE_LABEL[draft.distancePref] ? `· Happy travelling ${DISTANCE_LABEL[draft.distancePref].toLowerCase()}` : ''}</RevealRow>
              <RevealRow label="Your exploration style">{style}</RevealRow>
              {draft.company.length > 0 && <RevealRow label="Usually exploring">{draft.company.map(companyLabel).join(' · ')}</RevealRow>}
              {draft.note.trim() && <RevealRow label="In your own words">“{draft.note.trim()}”</RevealRow>}
            </div>
            <button onClick={() => go('account')} className="tap mt-6 inline-flex items-center gap-3 rounded-full bg-tangerine py-4 pl-8 pr-5 font-display text-lg font-black text-honey shadow-[0_16px_40px_-14px_rgba(35,61,50,.75)] hover:bg-tangerine-deep">That sounds about right<span aria-hidden className="grid h-8 w-8 place-items-center rounded-full bg-sage-950/15"><Arrow dark /></span></button>
          </div>
        </div>
      </Screen>
    );
  }

  return null;
}

/* ── Screen chrome ─────────────────────────────────────────────────────── */
function Screen({ children, background, position = 'center', overlay, tone }: { children: React.ReactNode; background: string; position?: string; overlay: string; tone: 'light' | 'dark' }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-sage-950">
      <img aria-hidden src={background} alt="" className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: position }} />
      <div aria-hidden className="absolute inset-0" style={{ background: overlay }} />
      <div className={`relative z-10 flex h-full flex-col ${tone === 'dark' ? 'text-honey' : 'text-sage-950'}`}>{children}</div>
    </div>
  );
}

function TopBar({ right, dark = false }: { right?: React.ReactNode; dark?: boolean }) {
  return (
    <div className="flex shrink-0 items-center justify-between px-5 pt-5 sm:px-8">
      <div className="flex items-center gap-2">
        <img src="/icon.svg" alt="" aria-hidden className="h-9 w-9 drop-shadow" />
        <span className={`font-display text-[24px] font-black tracking-[-0.03em] lowercase ${dark ? 'text-honey' : 'text-ink'}`}>lexo</span>
      </div>
      {right}
    </div>
  );
}

function SkipButton({ onClick, label = 'Skip', dark = false }: { onClick: () => void; label?: string; dark?: boolean }) {
  return <button onClick={onClick} className={`tap rounded-full border px-4 py-2 text-[10px] font-extrabold uppercase tracking-[0.2em] backdrop-blur ${dark ? 'border-white/25 bg-white/10 text-honey' : 'border-sage-900/15 bg-paper/75 text-sage-900'}`}>{label}</button>;
}

function Arrow({ dark = false }: { dark?: boolean }) {
  return <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" className={dark ? 'text-honey' : 'text-honey'}><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>;
}

function Spark() {
  return <span aria-hidden className="absolute right-6 top-24 hidden text-5xl text-tangerine md:block">✦</span>;
}

function ArrivalScreen({ subtitle, cta, onCta, final = false }: { subtitle: string; cta: string; onCta: () => void; final?: boolean }) {
  return (
    <Screen background={IMG.night} position="68% 30%" overlay="linear-gradient(90deg, rgba(6,12,22,.18) 0%, rgba(6,12,22,.28) 45%, rgba(6,12,22,.78) 100%), linear-gradient(0deg, rgba(6,12,22,.55) 0%, rgba(6,12,22,0) 48%)" tone="dark">
      <TopBar dark right={<SkipButton label={cta} onClick={onCta} dark />} />
      <div className="flex min-h-0 flex-1 items-center justify-end px-6 py-10 text-right sm:px-12 lg:px-20">
        <div className="max-w-xl">
          <h1 className="font-display text-6xl font-black leading-[0.9] tracking-tight text-honey sm:text-8xl">We’re <span className="text-[#FCE9D9]">in!</span></h1>
          <p className="ml-auto mt-4 max-w-[36ch] text-[19px] font-semibold leading-snug text-honey/95">{subtitle}</p>
          <div className="ml-auto mt-6 hidden max-w-xs items-center gap-3 rounded-3xl rounded-bl-md border border-white/15 bg-white/10 px-4 py-3 text-left backdrop-blur sm:flex">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-[#FCE9D9]/15 text-[#FCE9D9]">✦</span>
            <p className="text-[12px] font-semibold leading-snug text-honey/90">Let’s see what this neighbourhood is hiding.</p>
          </div>
          <div className="ml-auto mt-6 max-w-sm rounded-3xl border border-white/15 bg-black/35 p-4 backdrop-blur">
            <p className="text-[12px] font-semibold text-honey/90">Just putting a few discoveries together.</p>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15"><div className={`h-full rounded-full bg-[#FCE9D9] ${final ? 'animate-pulse w-full' : 'w-2/3'}`} /></div>
          </div>
        </div>
      </div>
    </Screen>
  );
}

const QUESTION_TOTAL = 9;

function QuestionShell({ index, title, sub, footnote, hint, note, cta, canContinue, onBack, onSkip, onCta, onRight, children }: {
  index: number;
  title: string;
  sub: string;
  footnote?: string;
  hint?: string;
  /** Peach reassurance strip shown below the options, e.g. “A starting point…” */
  note?: string;
  cta: string;
  canContinue: boolean;
  onBack: () => void;
  onSkip: () => void;
  onCta: () => void;
  onRight?: React.ReactNode;
  children: React.ReactNode;
}) {

  return (
    <div className="relative h-full w-full overflow-hidden bg-paper">
      {onRight}
      <div className="relative z-10 mx-auto flex h-full w-full max-w-md flex-col px-5 pb-5 pt-4">
        {/* Top bar — back chevron · “Skip for now”, like the frame */}
        <div className="flex shrink-0 items-center justify-between">
          <button onClick={onBack} aria-label="Go back" className="tap grid h-10 w-10 place-items-center rounded-full text-ink hover:bg-figma-sage">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
          <button onClick={onSkip} className="tap px-2 text-[12px] font-medium text-ink-soft underline-offset-4 hover:underline">Skip for now</button>
        </div>
        {/* Progress dashes — ember trail */}
        <div className="mt-2 flex gap-1.5" aria-hidden>
          {Array.from({ length: QUESTION_TOTAL }).map((_, i) => (
            <span key={i} className={`h-1 w-9 rounded-full ${i < index ? 'bg-ember' : 'bg-ink/10'}`} />
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto no-scrollbar">
          <h1 className="mt-5 font-display text-[32px] font-bold leading-[1.08] tracking-[-0.02em] text-ink">{title}</h1>
          <p className="mt-2 text-[13px] font-medium leading-snug text-ink-soft">{sub}</p>
          {hint && <p className="mt-1 text-[12px] font-medium text-ink-soft/80">{hint}</p>}
          <div className="mt-5 grid grid-cols-2 gap-2.5">{children}</div>
          {note && (
            <div className="mt-4 flex items-center gap-3 rounded-3xl bg-apricot-soft p-4">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden className="shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
              <p className="text-[11px] font-medium leading-snug text-ink">{note}</p>
            </div>
          )}
          {footnote && <p className="mt-3 text-center text-[11px] font-medium text-ink-soft">{footnote}</p>}
        </div>

        <div className="shrink-0 pt-3">
          <button onClick={onCta} disabled={!canContinue} className="tap flex h-14 w-full items-center justify-center gap-4 rounded-2xl bg-ink font-display text-[16px] font-bold text-paper transition-all enabled:hover:-translate-y-0.5 disabled:opacity-35">
            {cta}
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
          </button>
          <p className="mt-2 text-center text-[10px] font-medium text-ink-soft/80">You can change these anytime.</p>
        </div>
      </div>
    </div>
  );
}

function OptionRow({ icon, label, active, onClick, single = false, compact = false }: { icon?: string; label: string; active: boolean; onClick: () => void; single?: boolean; compact?: boolean }) {
  return (
    <button
      onClick={onClick}
      role={single ? 'radio' : 'checkbox'}
      aria-checked={active}
      className={`tap flex min-h-[108px] flex-col items-start justify-between rounded-3xl border p-3.5 text-left transition-all ${active ? 'border-sage-300 bg-figma-sage' : 'border-ink/8 bg-cream hover:border-ink/20'} ${compact ? 'min-h-[96px]' : ''}`}
    >
      <span className="flex w-full items-start justify-between">
        <span aria-hidden className="text-[26px] leading-none">{icon}</span>
        <span className={`grid h-6 w-6 place-items-center rounded-full transition-colors ${active ? 'bg-ink text-paper' : 'border border-ink/15 text-transparent'}`}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 12.5 9.5 18 20 6" /></svg>
        </span>
      </span>
      <span className="mt-3 text-[12px] font-bold leading-snug text-ink">{label}</span>
    </button>
  );
}

function Reason({ icon, title, body, last = false }: { icon: string; title: string; body: string; last?: boolean }) {
  return (
    <div className={`flex items-start gap-3 py-3 ${last ? '' : 'border-b border-ink/10'}`}>
      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-sage-100 text-lg">{icon}</span>
      <span className="text-[12.5px] font-semibold leading-snug text-sage-900"><span className="font-extrabold">{title}</span> {body}</span>
    </div>
  );
}

function RevealRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-[8.5px] font-extrabold uppercase tracking-[0.22em] text-apricot-soft">{label}</p>
      <p className="mt-0.5 text-[12.5px] font-semibold leading-snug text-honey">{children}</p>
    </div>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden><path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.8 3c2.3-2.2 3.6-5.3 3.6-8.9z" /><path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.8-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2-6.6-4.8H1.5v3.1C3.6 21.2 7.4 24 12 24z" /><path fill="#FBBC05" d="M5.4 14.5c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V7H1.5C.9 8.5.5 10.2.5 12s.4 3.5 1 5z" /><path fill="#EB4335" d="M12 4.6c2.2 0 3.7 1 4.6 1.8l3.3-3.2C17.8 1 15.2 0 12 0 7.4 0 3.6 2.9 1.5 7L5.4 9.9C6.3 7.1 8.9 4.6 12 4.6z" /></svg>
  );
}

function AppleMark() {
  return <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="currentColor"><path d="M16.365 1.43c0 1.14-.49 2.32-1.23 3.13-.74.81-1.95 1.44-2.96 1.36-.1-1.1.43-2.28 1.16-3.08.74-.8 1.99-1.39 3.03-1.41zM19.93 17.03c-.56 1.28-.83 1.85-1.56 2.99-1.02 1.6-2.46 3.59-4.25 3.6-1.59.02-2-.99-4.16-.98-2.16.01-2.62 1-4.2.98-1.79-.01-3.15-1.8-4.17-3.39C.36 17.18.16 12.76 2 9.6c1.3-2.24 3.35-3.55 5.28-3.55 1.96 0 3.2 1.07 4.83 1.07 1.58 0 2.54-1.07 4.8-1.07 1.71 0 3.52.93 4.68 2.53-4.11 2.25-3.44 8.1 2.34 8.45z"/></svg>;
}

function EnvelopeMark() {
  return <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="m3 7 9 6 9-6"/></svg>;
}

function PinMark() {
  return <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.4"/></svg>;
}
