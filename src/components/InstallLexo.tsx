import { useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

/**
 * “Install Lexo” — wired to the real browser install prompt where it exists
 * (Android/desktop Chrome), honest Share → Add to Home Screen instructions on
 * iOS, and nothing at all where a web install isn't a thing.
 */
export default function InstallLexo() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent); };
    const onInstalled = () => setInstalled(true);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  if (installed) {
    return <p className="mt-3 text-[11px] font-bold text-ink">Lexo is on your home screen. See you out there 🧭</p>;
  }

  return (
    <div className="mt-3 flex flex-col items-start gap-2">
      {deferred ? (
        <button
          onClick={async () => { await deferred.prompt(); const choice = await deferred.userChoice; if (choice.outcome === 'accepted') setInstalled(true); setDeferred(null); }}
          className="tap flex h-12 items-center gap-2 rounded-2xl bg-ink px-5 font-display text-[13px] font-bold text-paper"
        >
          Install Lexo
        </button>
      ) : (
        <div className="rounded-2xl border border-ink/10 bg-cream p-3 text-[10.5px] font-medium leading-snug text-ink-soft">
          <p className="font-bold text-ink">Add Lexo to your home screen</p>
          <p className="mt-1">iPhone/iPad: tap Share <span aria-hidden>⎋</span> → “Add to Home Screen”. Android: browser menu ⋮ → “Install app”.</p>
        </div>
      )}
      <p className="text-[8px] font-semibold uppercase tracking-[0.18em] text-ink-soft/70">Installs like an app · works offline for the guide</p>
    </div>
  );
}
