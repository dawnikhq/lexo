import { useEffect, useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { signInWithEmail, signUpWithEmail, signInWithGoogle, authErrorMessage } from '../lib/auth';
import { isFirebaseConfigured } from '../lib/firebase';
import Mascot from './Mascot';

type View = 'signin' | 'signup';

/**
 * Website-style auth modal — sign in / create account.
 * Same Firebase wiring as the in-app profile panel, presented the way a
 * marketing site presents it (Uber-style: two buttons in the nav → one dialog).
 */
export default function AuthDialog({ open, initialView = 'signup', onClose }: {
  open: boolean;
  initialView?: View;
  onClose: () => void;
}) {
  const { toast } = useApp();
  const [view, setView] = useState<View>(initialView);
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setView(initialView);
      setError(null);
    }
  }, [open, initialView]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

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
      setForm({ name: '', email: '', password: '' });
      onClose();
    } catch (err) {
      setError(authErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const google = async () => {
    setError(null);
    try {
      await signInWithGoogle();
      toast('Welcome to Lexo', '☁️');
      onClose();
    } catch (err) {
      setError(authErrorMessage(err));
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={view === 'signup' ? 'Create your Lexo account' : 'Sign in to Lexo'}
      className="fixed inset-0 z-[100] flex items-end justify-center bg-sage-950/70 backdrop-blur-sm sm:items-center sm:p-6"
      onClick={onClose}
    >
      <div
        className="anim-slide-up max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-[2rem] bg-cream p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl sm:rounded-[2rem] sm:pb-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="grid h-11 w-11 place-items-center rounded-2xl bg-sage-950 font-display text-[22px] font-black text-apricot-soft">L</div>
            <div>
              <h2 className="font-display text-[22px] font-black leading-none text-sage-950">{view === 'signup' ? 'Join Lexo' : 'Welcome back'}</h2>
              <p className="mt-1 text-[11px] font-bold text-ink-soft">{view === 'signup' ? 'Your pocket local friend for Lagos.' : 'Good to see you again.'}</p>
            </div>
          </div>
          <button onClick={onClose} aria-label="Close" className="tap grid h-9 w-9 shrink-0 place-items-center rounded-full border border-ink/10 text-ink-soft hover:text-ink">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </div>

        {!isFirebaseConfigured && (
          <p className="mt-4 rounded-2xl border border-apricot/60 bg-apricot-soft/25 px-4 py-2.5 text-[11px] font-bold leading-snug text-tangerine-deep">
            This build runs in demo mode — accounts live only in this browser. (Firebase connects the moment env is configured.)
          </p>
        )}

        {/* View toggle — Uber-style “Use email to join/sign in” */}
        <div className="mt-4 grid grid-cols-2 rounded-2xl border border-ink/10 bg-parchment p-1" role="tablist">
          {([
            { id: 'signup', label: 'Sign up' },
            { id: 'signin', label: 'Sign in' },
          ] as { id: View; label: string }[]).map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={view === t.id}
              onClick={() => { setView(t.id); setError(null); }}
              className={`tap rounded-xl py-2.5 text-[12px] font-extrabold uppercase tracking-[0.14em] transition-all ${view === t.id ? 'bg-sage-950 text-honey shadow' : 'text-ink-soft'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <form className="mt-4 space-y-2.5" onSubmit={submit}>
          {view === 'signup' && (
            <input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Full name"
              autoComplete="name"
              className="w-full rounded-2xl border-2 border-ink/10 bg-paper px-4 py-3 text-[14px] font-semibold text-ink outline-none focus:border-sage-600"
            />
          )}
          <input
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Email"
            autoComplete="email"
            required
            className="w-full rounded-2xl border-2 border-ink/10 bg-paper px-4 py-3 text-[14px] font-semibold text-ink outline-none focus:border-sage-600"
          />
          <input
            type="password"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder={view === 'signup' ? '6+ character password' : 'Password'}
            autoComplete={view === 'signup' ? 'new-password' : 'current-password'}
            required
            className="w-full rounded-2xl border-2 border-ink/10 bg-paper px-4 py-3 text-[14px] font-semibold text-ink outline-none focus:border-sage-600"
          />
          {error && <p className="rounded-2xl bg-tangerine/15 px-4 py-2.5 text-[11.5px] font-bold leading-snug text-tangerine-deep">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="tap w-full rounded-2xl bg-tangerine py-3.5 text-[13px] font-extrabold uppercase tracking-[0.16em] text-sage-950 shadow-[0_10px_24px_-10px_rgba(226,112,58,0.8)] transition-colors hover:bg-apricot disabled:opacity-60"
          >
            {busy ? 'One moment…' : view === 'signup' ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <button
          onClick={google}
          className="tap mt-2.5 flex w-full items-center justify-center gap-2.5 rounded-2xl border-2 border-ink/10 bg-paper py-3 text-[12.5px] font-extrabold text-sage-900 transition-colors hover:border-sage-500"
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden>
            <path fill="#4285F4" d="M23.5 12.3c0-.9-.1-1.5-.3-2.2H12v4.3h6.5c-.1 1.1-.8 2.7-2.4 3.8l3.8 3c2.3-2.2 3.6-5.3 3.6-8.9z" />
            <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.8-3c-1 .7-2.4 1.2-4 1.2-3.1 0-5.7-2-6.6-4.8H1.5v3.1C3.6 21.2 7.4 24 12 24z" />
            <path fill="#FBBC05" d="M5.4 14.5c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V7H1.5C.9 8.5.5 10.2.5 12s.4 3.5 1 5z" />
            <path fill="#EB4335" d="M12 4.6c2.2 0 3.7 1 4.6 1.8l3.3-3.2C17.8 1 15.2 0 12 0 7.4 0 3.6 2.9 1.5 7L5.4 9.9C6.3 7.1 8.9 4.6 12 4.6z" transform="translate(0 .4)" />
          </svg>
          Continue with Google
        </button>

        <p className="mt-3 flex items-center justify-center gap-1.5 text-center text-[9.5px] font-semibold text-ink-soft/80">
          <Mascot mood="happy" size={16} still /> No ads, no selling your data — your location never leaves your device.
        </p>
      </div>
    </div>
  );
}
