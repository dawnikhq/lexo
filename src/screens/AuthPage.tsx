import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { signInWithEmail, signUpWithEmail, signInWithGoogle, signInWithApple, authConfigured, authErrorMessage } from '../lib/auth';
import Mascot from '../components/Mascot';

type View = 'signin' | 'signup';

/**
 * The website's auth page — uber.com/login energy, Lexo soul.
 * Split screen on desktop (brand panel | form), stacked on mobile.
 * Both real auth paths: email sign in/up AND Google. Shown full-screen
 * when a signed-out visitor taps Get started / Sign in on the landing.
 */
export default function AuthPage({ view, onViewChange, onClose, onSuccess }: {
  view: View;
  onViewChange: (v: View) => void;
  onClose: () => void;      // back to the landing
  onSuccess: () => void;    // authenticated → into the app
}) {
  const { toast } = useApp();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => { setError(null); }, [view]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      if (view === 'signup') {
        await signUpWithEmail(form.name, form.email, form.password);
        toast('Account created — welcome to Lexo', '☁️');
      } else {
        await signInWithEmail(form.email, form.password);
        toast('Welcome back', '☁️');
      }
      onSuccess();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(null);
    if (!authConfigured) { setError('This preview build hasn’t connected to an account service yet — use email below for now.'); return; }
    try {
      await signInWithGoogle();
      toast('Welcome to Lexo', '☁️');
      onSuccess();
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  const apple = async () => {
    setError(null);
    if (!authConfigured) { setError('This preview build hasn’t connected to an account service yet — use email below for now.'); return; }
    try {
      await signInWithApple();
      toast('Welcome to Lexo', '☁️');
      onSuccess();
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <div className="flex h-full bg-cream">
      {/* ── Brand panel (desktop) ── */}
      <aside className="relative hidden w-[46%] max-w-xl shrink-0 flex-col justify-between overflow-hidden bg-ink p-10 lg:flex">
        {/* Quiet topographic line motif — no photography, per direction */}
        <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 text-honey/10">
          {[30, 70, 110, 150, 190].map((r) => (<circle key={r} cx="300" cy="120" r={r} fill="none" stroke="currentColor" strokeWidth="1.4" />))}
        </svg>
        <svg aria-hidden viewBox="0 0 400 400" className="pointer-events-none absolute -bottom-28 -left-28 h-96 w-96 text-honey/10">
          {[26, 62, 98, 134, 170].map((r) => (<circle key={r} cx="100" cy="280" r={r} fill="none" stroke="currentColor" strokeWidth="1.4" />))}
        </svg>
        <div className="relative">
          <div className="flex items-center gap-2.5">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-honey font-display text-[21px] font-extrabold lowercase text-ink">l</div>
            <span className="font-display text-[26px] font-extrabold lowercase tracking-[-0.03em] text-honey">lexo</span>
          </div>
        </div>
        <div className="relative">
          <p className="text-[10px] font-extrabold uppercase tracking-[0.3em] text-apricot-soft">A more human way to experience the world</p>
          <h2 className="mt-3 font-display text-5xl font-black leading-[1.0] tracking-tight text-honey xl:text-6xl">
            Somewhere near you is a<br />
            place <em className="italic text-apricot-soft">worth knowing.</em>
          </h2>
          <ul className="mt-6 space-y-2 text-[12px] font-bold text-honey/85">
            {['One companion for places, stories and journeys', 'Anchor anywhere on Earth — the anchor, map, voice and planning work everywhere', 'Private by default · verified vs estimated · always labelled'].map((l) => (
              <li key={l} className="flex items-center gap-2"><span aria-hidden className="text-apricot-soft">◆</span>{l}</li>
            ))}
          </ul>
        </div>
      </aside>

      {/* ── Form panel ── */}
      <main className="flex min-w-0 flex-1 flex-col overflow-y-auto">
        <div className="flex items-center justify-between px-5 py-4">
          <button onClick={onClose} aria-label="Back to the Lexo website" className="tap flex h-11 items-center gap-2 rounded-full border border-ink/10 px-4 text-[12px] font-extrabold text-sage-900 transition-colors hover:border-sage-500">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="m11 18-6-6 6-6" /></svg>
            Back
          </button>
          <div className="flex items-center gap-2 lg:hidden">
            <div className="grid h-8 w-8 place-items-center rounded-lg bg-ink font-display text-[16px] font-extrabold lowercase text-honey">l</div>
            <span className="font-display text-[19px] font-extrabold lowercase tracking-[-0.03em] text-ink">lexo</span>
          </div>
        </div>

        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-10 pt-2 sm:px-8">
          <Mascot mood="welcome" size={72} still className="mb-4" />
          <h1 className="font-display text-[38px] font-black leading-[1.0] tracking-tight text-sage-950">
            {view === 'signup' ? 'Join Lexo.' : 'Welcome back.'}
          </h1>
          <p className="mt-2 text-[13.5px] font-semibold leading-snug text-ink-soft">
            {view === 'signup'
              ? 'A more human way to experience the world — free to start, no card.'
              : 'Good to see you again — let’s pick up where you left off.'}
          </p>

          {/* Tabs */}
          <div className="mt-5 grid grid-cols-2 rounded-2xl border border-ink/10 bg-parchment p-1" role="tablist" aria-label="Sign up or sign in">
            {([
              { id: 'signup', label: 'Sign up' },
              { id: 'signin', label: 'Sign in' },
            ] as { id: View; label: string }[]).map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={view === t.id}
                onClick={() => onViewChange(t.id)}
                className={`tap rounded-xl py-3 text-[12px] font-extrabold uppercase tracking-[0.16em] transition-all ${view === t.id ? 'bg-sage-950 text-honey shadow' : 'text-ink-soft'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Google first — one tap, the way people expect */}
          <button
            onClick={google}
            className="tap mt-5 flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-ink/10 bg-paper text-[13px] font-extrabold text-sage-900 transition-colors hover:border-sage-500"
          >
            <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden>
              <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.8 3c2.3-2.2 3.6-5.3 3.6-8.9z" />
              <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.8-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2-6.6-4.8H1.5v3.1C3.6 21.2 7.4 24 12 24z" />
              <path fill="#FBBC05" d="M5.4 14.5c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V7H1.5C.9 8.5.5 10.2.5 12s.4 3.5 1 5z" />
              <path fill="#EB4335" d="M12 4.6c2.2 0 3.7 1 4.6 1.8l3.3-3.2C17.8 1 15.2 0 12 0 7.4 0 3.6 2.9 1.5 7L5.4 9.9C6.3 7.1 8.9 4.6 12 4.6z" transform="translate(0 .4)" />
            </svg>
            Continue with Google
          </button>

          <button
            onClick={apple}
            className="tap mt-2.5 flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-sage-950 text-[13px] font-extrabold text-honey transition-colors hover:bg-sage-800"
          >
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="currentColor"><path d="M16.365 1.43c0 1.14-.49 2.32-1.23 3.13-.74.81-1.95 1.44-2.96 1.36-.1-1.1.43-2.28 1.16-3.08.74-.8 1.99-1.39 3.03-1.41zM19.93 17.03c-.56 1.28-.83 1.85-1.56 2.99-1.02 1.6-2.46 3.59-4.25 3.6-1.59.02-2-.99-4.16-.98-2.16.01-2.62 1-4.2.98-1.79-.01-3.15-1.8-4.17-3.39C.36 17.18.16 12.76 2 9.6c1.3-2.24 3.35-3.55 5.28-3.55 1.96 0 3.2 1.07 4.83 1.07 1.58 0 2.54-1.07 4.8-1.07 1.71 0 3.52.93 4.68 2.53-4.11 2.25-3.44 8.1 2.34 8.45z"/></svg>
            Continue with Apple
          </button>

          <div className="mt-4 flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-ink/10" />
            <span className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-ink-soft/70">Or use email</span>
            <span className="h-px flex-1 bg-ink/10" />
          </div>

          <form className="mt-4 space-y-2.5" onSubmit={submit}>
            {view === 'signup' && (
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Full name"
                autoComplete="name"
                aria-label="Full name"
                className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-paper px-4 text-[14px] font-semibold text-ink outline-none focus:border-sage-600"
              />
            )}
            <input
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              placeholder="Email"
              autoComplete="email"
              aria-label="Email"
              required
              className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-paper px-4 text-[14px] font-semibold text-ink outline-none focus:border-sage-600"
            />
            <input
              type="password"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={view === 'signup' ? '6+ character password' : 'Password'}
              autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
              aria-label="Password"
              required
              className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-paper px-4 text-[14px] font-semibold text-ink outline-none focus:border-sage-600"
            />
            {error && <p role="alert" className="rounded-2xl bg-tangerine/15 px-4 py-2.5 text-[11.5px] font-bold leading-snug text-tangerine-deep">{error}</p>}
            <button
              type="submit"
              disabled={busy}
              className="tap h-12 w-full rounded-2xl bg-tangerine text-[13px] font-extrabold uppercase tracking-[0.16em] text-honey shadow-[0_12px_26px_-10px_rgba(35,61,50,0.8)] transition-all hover:bg-tangerine-deep disabled:opacity-60"
            >
              {busy ? 'One moment…' : view === 'signup' ? 'Create account' : 'Sign in'}
            </button>
          </form>

          <p className="mt-4 text-center text-[12px] font-semibold text-ink-soft">
            {view === 'signup' ? (
              <>Already have an account?{' '}<button onClick={() => onViewChange('signin')} className="font-extrabold text-tangerine-deep underline underline-offset-4 decoration-tangerine/40">Sign in</button></>
            ) : (
              <>New to Lexo?{' '}<button onClick={() => onViewChange('signup')} className="font-extrabold text-tangerine-deep underline underline-offset-4 decoration-tangerine/40">Create an account</button></>
            )}
          </p>
          <p className="mt-3 text-center text-[9px] font-semibold text-ink-soft/70">No ads · no card · pick any city — your location never leaves your device</p>
        </div>
      </main>
    </div>
  );
}
