import { useState } from 'react';
import { useApp } from '../state/AppContext';
import AuthPage from './AuthPage';
import Mascot from '../components/Mascot';
import { isFirebaseConfigured } from '../lib/firebase';

/**
 * The public face of Lexo — Aspen “01 Welcome / desktop” frame,
 * exactly as drawn: nav (wordmark + tagline left · sign-in right),
 * left column copy (kicker, display, sub, dash, CTA, account link,
 * three-line promise list), right full-height Table Mountain photo
 * with the white “Oh, hello there” card overlapping its base.
 */
export default function Landing({ onGetStarted }: { onGetStarted: () => void }) {
  const { authUser } = useApp();
  const [authView, setAuthView] = useState<'signin' | 'signup' | null>(null);

  const go = (view: 'signin' | 'signup') => {
    if (authUser || !isFirebaseConfigured) onGetStarted();
    else setAuthView(view);
  };

  if (authView) {
    return (
      <AuthPage
        view={authView}
        onViewChange={setAuthView}
        onClose={() => setAuthView(null)}
        onSuccess={() => { setAuthView(null); onGetStarted(); }}
      />
    );
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-paper text-ink">
      {/* ── Nav — frame: lexo + tagline left · “Already exploring with us?” + Sign in right ── */}
      <header className="shrink-0 border-b border-ink/5">
        <div className="mx-auto flex h-[72px] max-w-[1400px] items-center justify-between gap-4 px-6 lg:px-12">
          <a href="#top" className="flex items-baseline gap-4" aria-label="Lexo — home">
            <span className="font-display text-[30px] font-extrabold lowercase leading-none tracking-[-0.035em] text-ink">lexo</span>
            <span className="hidden text-[7px] font-bold uppercase tracking-[0.3em] text-ink-soft sm:inline">A companion<br />for the curious</span>
          </a>
          <div className="flex items-center gap-5">
            <span className="hidden text-[11px] font-medium text-ink-soft md:inline">Already exploring with us?</span>
            <button onClick={() => go('signin')} className="tap h-11 rounded-2xl bg-figma-sage px-6 text-[12px] font-bold text-ink transition-transform hover:-translate-y-0.5">
              Sign in
            </button>
          </div>
        </div>
      </header>

      {/* ── Hero — the welcome frame, split ── */}
      <main id="top" className="mx-auto grid w-full max-w-[1400px] flex-1 items-center gap-8 px-6 py-8 lg:grid-cols-2 lg:gap-16 lg:px-12 lg:py-10">
        {/* Copy */}
        <div className="order-2 lg:order-1">
          <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">The world is closer than you think</p>
          <h1 className="mt-4 font-display text-[clamp(2rem,9.8vw,4.5rem)] font-bold leading-[1.02] tracking-[-0.03em] text-ink [text-wrap:balance]">
            You don’t always<br />need a destination.
          </h1>
          <p className="mt-5 max-w-md text-[16px] font-medium leading-snug text-ink-soft">Sometimes, you just need a good reason to go somewhere.</p>
          <span aria-hidden className="mt-4 block h-1 w-12 rounded-full bg-ember" />
          <p className="mt-4 max-w-sm text-[13px] font-semibold leading-relaxed text-ink">Find lovely places. Hear their stories.<br />Let a little curiosity lead the way.</p>
          <button
            onClick={() => go('signup')}
            className="tap mt-7 flex h-14 w-64 items-center justify-center gap-3 rounded-2xl bg-ink font-display text-[16px] font-bold text-paper transition-transform hover:-translate-y-0.5"
          >
            {authUser ? 'Open Lexo' : "Let's explore"}
          </button>
          <button onClick={() => go('signin')} className="tap mt-3 block text-[11px] font-medium text-ink-soft underline underline-offset-4 decoration-ink/20 hover:text-ink">
            I already have an account
          </button>
          <ul className="mt-8 space-y-2.5 text-[12px] font-semibold text-ink-soft">
            {['Places worth finding', 'Stories worth hearing', 'A little unexpected'].map((line) => (
              <li key={line} className="flex items-center gap-2">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--color-ember)" aria-hidden><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
                {line}
              </li>
            ))}
          </ul>
          <p className="mt-10 hidden text-[8px] font-bold uppercase tracking-[0.26em] text-ink-soft/60 lg:block">A more human way to experience the world.</p>
        </div>

        {/* Photo + “Oh, hello there” card */}
        <div className="relative order-1 lg:order-2">
          <div className="overflow-hidden rounded-[32px] border border-ink/5 shadow-[0_40px_80px_-36px_rgba(35,61,50,0.55)]">
            <img
              src="/aspen-table-mountain.jpg"
              alt="Table Mountain rising above Cape Town at golden hour, seen from the slopes"
              className="h-[38vh] w-full object-cover object-[62%_38%] sm:h-[46vh] lg:h-[78vh]"
            />
          </div>
          <div className="absolute -bottom-6 left-4 right-4 rounded-[24px] bg-cream p-5 shadow-[0_24px_48px_-20px_rgba(35,61,50,0.45)] sm:left-8 sm:right-auto sm:w-[420px] lg:-bottom-10">
            <div className="flex items-center gap-5">
              <div className="min-w-0">
                <p className="font-display text-[21px] font-bold leading-snug tracking-[-0.01em] text-ink">Oh, hello there. I’m Lexo.</p>
                <p className="mt-2 text-[11.5px] font-medium leading-snug text-ink-soft">There’s probably something interesting around you that you’ve never noticed. Let’s change that.</p>
                <p className="mt-3 text-[10px] font-bold uppercase tracking-[0.16em] text-ink">A little wonder, everywhere.</p>
              </div>
              <Mascot mood="welcome" size={92} className="shrink-0" />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
