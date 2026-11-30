import { useEffect, useState } from 'react';
import Mascot from '../components/Mascot';
import { useApp } from '../state/AppContext';
import { navigate } from '../lib/router';
import {
  signInWithEmail,
  signUpWithEmail,
  signInWithGoogle,
  signInWithApple,
  authConfigured,
  authErrorMessage,
} from '../lib/auth';
import { verifyLocalCredential, createLocalCredential } from '../lib/localAccount';
import { hasPendingEnter, takePendingEnter } from '../lib/accountFlag';

/**
 * The one account screen for the whole product. New visitors reach it AFTER
 * the onboarding interview (Landing → questions → here) — auth is the last
 * thing before the app. People who already have an account reach it from the
 * website or the gate, and land straight in the app on success.
 */
export default function SignIn() {
  const app = useApp();
  const [mode, setMode] = useState<'signin' | 'signup'>(() => (hasPendingEnter() ? 'signup' : 'signin'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Entering the app after auth: first-timers finish onboarding here.
  const enterApp = () => {
    if (takePendingEnter()) app.completeOnboarding();
    navigate('/app');
  };

  // Already signed in? There's nothing to do here — hand them the app.
  useEffect(() => {
    if (app.authUser) enterApp();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app.authUser]);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
  const nameOk = mode === 'signin' || name.trim().length >= 2;
  const ready = emailOk && password.length >= 6 && nameOk;

  const submit = async () => {
    setError(null);
    if (!ready) {
      setError(mode === 'signup'
        ? 'Give me a name, a real email and a 6+ character password, and we’re in.'
        : 'Email and a 6+ character password, please.');
      return;
    }
    setBusy(true);
    try {
      if (mode === 'signup') {
        if (authConfigured) {
          await signUpWithEmail(name.trim(), email, password);
        } else {
          await createLocalCredential(name.trim(), email, password);
        }
      } else if (authConfigured) {
        await signInWithEmail(email, password);
      } else {
        const local = await verifyLocalCredential(email, password);
        if (!local) {
          setError('That doesn’t match the account on this browser. Try again?');
          return;
        }
      }
      enterApp();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const oauth = async (provider: 'google' | 'apple') => {
    setError(null);
    if (!authConfigured) {
      setError(`${provider === 'google' ? 'Google' : 'Apple'} sign-in switches on after the account service is connected. This preview build can use email below.`);
      return;
    }
    setBusy(true);
    try {
      if (provider === 'google') await signInWithGoogle();
      else await signInWithApple();
      enterApp();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const isSignup = mode === 'signup';

  return (
    <div className="relative flex h-full w-full flex-col overflow-y-auto bg-paper text-ink">
      {/* Nav row — wordmark left, home link right */}
      <div className="mx-auto flex w-full max-w-6xl shrink-0 items-center justify-between px-5 pt-4 md:px-8">
        <button onClick={() => navigate('/')} className="tap flex items-baseline gap-3" aria-label="Lexo — home">
          <span className="font-display text-[28px] font-extrabold lowercase leading-none tracking-[-0.035em] text-ink">lexo</span>
          <span className="hidden text-[7px] font-bold uppercase tracking-[0.3em] text-ink-soft sm:inline">A companion<br />for the curious</span>
        </button>
        <button onClick={() => navigate('/')} className="tap text-[11px] font-medium text-ink-soft underline underline-offset-4 decoration-ink/20 hover:text-ink">
          ← Back to the website
        </button>
      </div>

      <div className="mx-auto grid w-full max-w-6xl flex-1 items-center gap-8 px-5 py-8 md:px-8 lg:grid-cols-2 lg:gap-14">
        {/* Photo side — same welcome frame language as the site and onboarding */}
        <div className="relative hidden lg:block">
          <div className="overflow-hidden rounded-[28px] border border-ink/5 shadow-[0_40px_80px_-36px_rgba(35,61,50,0.55)]">
            <img
              src="/aspen-table-mountain.jpg"
              alt="Table Mountain rising above Cape Town at golden hour"
              className="h-[62vh] w-full object-cover object-[62%_38%]"
            />
          </div>
          <div className="absolute -bottom-6 left-6 right-6 rounded-[24px] bg-cream p-5 card-shadow-lg">
            <div className="flex items-center gap-4">
              <Mascot mood="welcome" size={72} className="shrink-0" />
              <div className="min-w-0">
                <p className="font-display text-[19px] font-bold leading-snug tracking-[-0.01em] text-ink">{isSignup ? 'Your discovery profile is ready.' : 'Good to see you again.'}</p>
                <p className="mt-1 text-[11px] font-medium leading-snug text-ink-soft">{isSignup ? 'One account and your interests, saved places and notes stay with you everywhere.' : 'Your saved places, your interests and your notes are right where you left them.'}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Form side */}
        <div className="mx-auto w-full max-w-md">
          <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">{isSignup ? 'Create your account' : 'Sign in'}</p>
          <h1 className="mt-3 font-display text-[clamp(2rem,8vw,3.25rem)] font-bold leading-[1.02] tracking-[-0.03em] text-ink">{isSignup ? <>Welcome<br />to Lexo.</> : <>Welcome<br />back.</>}</h1>
          <span aria-hidden className="mt-4 block h-1 w-12 rounded-full bg-ember" />
          <p className="mt-4 text-[13px] font-medium leading-relaxed text-ink-soft">{isSignup ? 'You answered the whole interview — the last step is this: keep your profile, saved places and notes somewhere that follows you.' : 'Pick up right where you left off — the places you saved, the neighbourhoods you love and the notes you wrote are all waiting.'}</p>

          <div className="mt-6 space-y-2.5">
            <button onClick={() => void oauth('google')} disabled={busy} className="tap flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl border border-ink/10 bg-white text-[13px] font-extrabold text-sage-900 shadow-sm transition-colors hover:border-sage-500 disabled:opacity-60">
              <svg viewBox="0 0 24 24" width="19" height="19" aria-hidden><path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.8 3c2.3-2.2 3.6-5.3 3.6-8.9z" /><path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.8-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2-6.6-4.8H1.5v3.1C3.6 21.2 7.4 24 12 24z" /><path fill="#FBBC05" d="M5.4 14.5c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V7H1.5C.9 8.5.5 10.2.5 12s.4 3.5 1 5z" /><path fill="#EB4335" d="M12 4.6c2.2 0 3.7 1 4.6 1.8l3.3-3.2C17.8 1 15.2 0 12 0 7.4 0 3.6 2.9 1.5 7L5.4 9.9C6.3 7.1 8.9 4.6 12 4.6z" /></svg>
              Continue with Google
            </button>
            <button onClick={() => void oauth('apple')} disabled={busy} className="tap flex h-12 w-full items-center justify-center gap-2.5 rounded-2xl bg-sage-950 text-[13px] font-extrabold text-white transition-colors hover:bg-sage-800 disabled:opacity-60">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden fill="currentColor"><path d="M16.365 1.43c0 1.14-.49 2.32-1.23 3.13-.74.81-1.95 1.44-2.96 1.36-.1-1.1.43-2.28 1.16-3.08.74-.8 1.99-1.39 3.03-1.41zM19.93 17.03c-.56 1.28-.83 1.85-1.56 2.99-1.02 1.6-2.46 3.59-4.25 3.6-1.59.02-2-.99-4.16-.98-2.16.01-2.62 1-4.2.98-1.79-.01-3.15-1.8-4.17-3.39C.36 17.18.16 12.76 2 9.6c1.3-2.24 3.35-3.55 5.28-3.55 1.96 0 3.2 1.07 4.83 1.07 1.58 0 2.54-1.07 4.8-1.07 1.71 0 3.52.93 4.68 2.53-4.11 2.25-3.44 8.1 2.34 8.45z"/></svg>
              Continue with Apple
            </button>
          </div>

          <div className="my-5 flex items-center gap-3" aria-hidden>
            <span className="h-px flex-1 bg-ink/10" />
            <span className="text-[9px] font-bold uppercase tracking-[0.24em] text-ink-soft">or with email</span>
            <span className="h-px flex-1 bg-ink/10" />
          </div>

          <form className="space-y-2.5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
            {isSignup && (
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full name"
                autoComplete="name"
                aria-label="Full name"
                required
                className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 text-[13px] font-semibold outline-none transition-colors focus:border-sage-600"
              />
            )}
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email"
              autoComplete="email"
              aria-label="Email"
              required
              className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 text-[13px] font-semibold outline-none transition-colors focus:border-sage-600"
            />
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={isSignup ? '6+ character password' : 'Password'}
              autoComplete={isSignup ? 'new-password' : 'current-password'}
              aria-label="Password"
              required
              className="h-12 w-full rounded-2xl border-2 border-ink/10 bg-white px-4 text-[13px] font-semibold outline-none transition-colors focus:border-sage-600"
            />
            {error && <p role="alert" className="rounded-2xl bg-tangerine/15 px-4 py-2.5 text-[11.5px] font-bold leading-snug text-tangerine-deep">{error}</p>}
            <button type="submit" disabled={!ready || busy} className="tap h-12 w-full rounded-2xl bg-tangerine text-[12px] font-extrabold uppercase tracking-[0.16em] text-honey transition-opacity enabled:hover:bg-tangerine-deep disabled:opacity-40">
              {busy ? 'One moment…' : isSignup ? 'Create my account' : 'Sign in'}
            </button>
            <p className="text-center text-[10px] font-semibold text-ink-soft/80">
              {authConfigured ? 'Secured with your Lexo account.' : 'Preview build: the account lives only in this browser — nothing is transmitted.'}
            </p>
          </form>

          <p className="mt-5 text-center text-[12px] font-bold text-sage-800">
            {isSignup ? (
              <>Already have an account?{' '}
                <button onClick={() => { setMode('signin'); setError(null); }} className="tap underline underline-offset-4 decoration-tangerine/50">
                  Sign in →
                </button>
              </>
            ) : (
              <>New to Lexo?{' '}
                <button onClick={() => { setMode('signup'); setError(null); }} className="tap underline underline-offset-4 decoration-tangerine/50">
                  Create your account →
                </button>
              </>
            )}
          </p>
        </div>
      </div>
    </div>
  );
}
