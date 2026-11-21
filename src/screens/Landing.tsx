import { useState, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { PLACES } from '../data/places';
import AuthPage from './AuthPage';
import { isFirebaseConfigured } from '../lib/firebase';

/**
 * Public face of Lexo — a website, not an app screen.
 * Uber-inspired anatomy, Lexo soul: sticky nav with Sign in / Get started →
 * destination-style hero with a “go” widget → product tiles → how it works →
 * an honest-stats band → story band → final CTA → footer.
 */

const TOTAL_PLACES = PLACES.length;

const NAV_LINKS = [
  { label: 'Discover', href: '#discover' },
  { label: 'How it works', href: '#how' },
  { label: 'Field notes', href: '#fieldnotes' },
  { label: 'About', href: '#about' },
];

const TILES = [
  {
    icon: '🧭',
    title: 'Discover',
    copy: 'Tell Lexo your vibe. Get ranked gems with the story behind each — not another beige listicle.',
  },
  {
    icon: '🚗',
    title: 'Drive with the co-pilot',
    copy: 'Lexo rides along: cards when you pass gems, voice only for the ★4+ ones. Never chatty for sport.',
  },
  {
    icon: '🚶',
    title: 'Walk',
    copy: 'On foot? Walking mode surfaces near-you gems within 1.5 km as you stroll — tap to open.',
  },
  {
    icon: '📓',
    title: 'Field notes',
    copy: 'Keep the story: collect notes, ratings and photos as you go. Syncs to the cloud when you sign in.',
  },
];

const STEPS = [
  { n: '01', title: 'Tell Lexo your vibe', copy: 'Three quick taps — what you care about, what you want, how far you’ll go.' },
  { n: '02', title: 'Get your match', copy: 'Curated, ranked picks with verified history and honestly-labelled estimates.' },
  { n: '03', title: 'Ride or walk along', copy: 'Start a trip or a walk — the co-pilot narrates, flagging gems as you approach.' },
  { n: '04', title: 'Keep the story', copy: 'Leave a field note. Your ratings train Lexo — and help the next explorer.' },
];

const STATS = [
  { value: String(TOTAL_PLACES), label: 'Hand-picked launch gems, starting in Lagos' },
  { value: '100%', label: 'Private by default — thinks on this device first' },
  { value: '0', label: 'Ads, sponsorships or paid placements — ever' },
  { value: '★4+', label: 'Only the highly-rated get Lexo’s voice' },
];

export default function Landing({ onGetStarted }: { onGetStarted: () => void }) {
  const { authUser } = useApp();
  // Signed-out visitors get the auth page first — both email and Google.
  const [authView, setAuthView] = useState<'signin' | 'signup' | null>(null);
  const [query, setQuery] = useState('');

  /** The Uber move: the hero widget’s CTA takes you “to your trip” — here, into auth (then the app). */
  const submitGo = (e: FormEvent) => {
    e.preventDefault();
    go('signup');
  };

  const go = (view: 'signin' | 'signup') => {
    if (authUser || !isFirebaseConfigured) onGetStarted();  // already in, or demo build → straight in
    else setAuthView(view);
  };

  // The auth page takes over the whole screen — this is the website's front door, not a popup.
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

  const primaryCta = authUser ? 'Open Lexo' : 'Get started — free';

  return (
    <div className="h-full overflow-y-auto scroll-smooth bg-paper text-ink">
      {/* ───────────────────────── Nav ───────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-ink/5 bg-paper/85 backdrop-blur-lg">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5">
          <a href="#top" className="flex items-center gap-2.5" aria-label="Lexo — home">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-ink font-display text-[19px] font-extrabold lowercase text-honey">l</div>
            <span className="font-display text-[24px] font-black leading-none tracking-[-0.03em] text-ink">lexo</span>
          </a>
          <nav className="hidden items-center gap-7 md:flex" aria-label="Site">
            {NAV_LINKS.map((l) => (
              <a key={l.href} href={l.href} className="text-[13px] font-extrabold text-sage-900/80 transition-colors hover:text-sage-950">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="flex items-center gap-2 sm:gap-3">
            {!authUser && (
              <button onClick={() => go('signin')} className="tap hidden h-11 items-center px-3 text-[13px] font-extrabold text-sage-950 hover:underline sm:flex">
                Sign in
              </button>
            )}
            <button
              onClick={() => go('signup')}
              className="tap flex h-11 items-center gap-2 rounded-full bg-sage-950 px-5 text-[13px] font-extrabold text-honey shadow-[0_10px_24px_-12px_rgba(34,48,31,0.9)] transition-transform hover:-translate-y-0.5"
            >
              {primaryCta}
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
            </button>
          </div>
        </div>
      </header>

      {/* ───────────────────────── Hero ───────────────────────── */}
      <section id="top" className="relative overflow-hidden">
        {/* warm ambient washes */}
        <div aria-hidden className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-apricot-soft/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-tangerine/10 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-5 pb-14 pt-10 md:pt-16 lg:grid-cols-12 lg:gap-12 lg:pb-20">
          {/* Copy + the “go” widget */}
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-apricot/70 bg-apricot-soft/30 px-3.5 py-1.5 text-[9.5px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">
              ✦ Built for BuildHybrid AI 2026
            </p>
            <h1 className="mt-5 font-display text-[46px] font-black leading-[1.0] tracking-tight text-sage-950 sm:text-6xl xl:text-[72px]">
              Somewhere near you is a<br />
              place <em className="italic text-tangerine-deep">worth knowing.</em>
            </h1>
            <p className="mt-5 max-w-md text-[16px] font-semibold leading-snug text-ink-soft">
              Lexo is a global tourist assistant — {TOTAL_PLACES} hand-picked launch gems starting in Lagos, honest stories, a co-pilot that rides along, and field notes you’ll actually keep. Pick anywhere on Earth; Lexo anchors itself there instead of pretending it’s Lagos.
            </p>

            {/* Uber-style destination widget */}
            <form onSubmit={submitGo} className="mt-7 flex max-w-lg flex-col gap-2 rounded-[1.4rem] border border-ink/10 bg-cream p-2 card-shadow-lg sm:flex-row sm:items-center sm:rounded-full">
              <label className="flex min-w-0 flex-1 items-center gap-2.5 rounded-full px-4 py-3">
                <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-tangerine-deep"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></svg>
                <span className="sr-only">Where do you want to go?</span>
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Where to? Try Kalakuta Museum…"
                  className="w-full bg-transparent text-[15px] font-bold text-sage-950 outline-none placeholder:text-ink-soft/60"
                  aria-label="Where do you want to go?"
                />
              </label>
              <button type="submit" className="tap flex h-12 items-center justify-center gap-2 rounded-full bg-sage-950 px-6 text-[13px] font-extrabold uppercase tracking-[0.14em] text-honey transition-transform hover:-translate-y-0.5">
                Explore
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m6 12 12 0" /><path d="m12 6 6 6-6 6" /></svg>
              </button>
            </form>
            <p className="mt-3 text-[10.5px] font-bold text-ink-soft/90">
              Free to start · no card · your location stays on your device · built to survive patchy networks
            </p>
          </div>

          {/* Visual column — the place card, the co-pilot, the field note */}
          <div className="relative mx-auto w-full max-w-md lg:col-span-6 lg:max-w-none">
            <figure className="relative overflow-hidden rounded-[2.2rem] border-[6px] border-ink/90 shadow-[0_44px_88px_-32px_rgba(35,61,50,0.6)]">
              <img
                src="/places/lekki-conservation-centre.jpg"
                alt="The canopy walkway strung through the rainforest canopy at the Lekki Conservation Centre"
                className="h-[380px] w-full object-cover sm:h-[480px] lg:h-[560px]"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-sage-950/85 via-sage-950/10 to-transparent" />
              <figcaption className="absolute inset-x-0 bottom-0 p-5">
                <span className="rounded-full border border-white/30 bg-black/40 px-3 py-1 text-[8.5px] font-extrabold uppercase tracking-[0.22em] text-honey backdrop-blur">Lekki Conservation Centre</span>
                <p className="mt-2 font-display text-[19px] font-bold leading-tight text-honey">~400 m of canopy walkway,<br />30 m above the city.</p>
              </figcaption>
            </figure>

            {/* Floating co-pilot card */}
            <div className="anim-fade-up absolute -left-2 top-5 w-56 rounded-2xl border border-ink/5 bg-cream/95 p-3 shadow-xl backdrop-blur sm:-left-5 sm:w-64" style={{ animationDelay: '0.15s' }}>
              <p className="flex items-center gap-1.5 text-[8.5px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">
                <span className="relative flex h-2 w-2"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tangerine/70" /><span className="relative inline-flex h-2 w-2 rounded-full bg-tangerine" /></span>
                Co-pilot · Driving
              </p>
              <p className="mt-1.5 text-[11px] font-semibold leading-snug text-sage-900">“Freedom Park is coming up — a colonial prison turned open-air square. Sunday nights have live music.”</p>
            </div>

            {/* Floating field-note card */}
            <div className="anim-fade-up absolute -right-2 bottom-16 w-52 rounded-2xl bg-sage-950 p-3.5 shadow-2xl sm:-right-4 sm:w-60" style={{ animationDelay: '0.3s' }}>
              <p className="text-[8.5px] font-extrabold uppercase tracking-[0.2em] text-apricot-soft">📓 Field note · Freedom Park</p>
              <p className="mt-1.5 font-display text-[13.5px] font-semibold italic leading-snug text-honey">“The city chose life over erasure.”</p>
              <div className="mt-2 flex items-center gap-1.5 text-[9px] font-bold text-honey/60"><span aria-hidden>✓</span> Lexo · verified history</div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────────────────── Product tiles (“Explore what you can do”) ───────────────────────── */}
      <section id="discover" className="scroll-mt-24 border-t border-ink/5 bg-paper">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-4xl font-black tracking-tight text-sage-950 md:text-5xl">Explore what you<br />can do with Lexo<span className="text-tangerine-deep">.</span></h2>
            <p className="max-w-[34ch] text-[12px] font-semibold leading-snug text-ink-soft">Every tile is a real, working surface in the app — tap through once you’re in.</p>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {TILES.map((t) => (
              <button key={t.title} onClick={() => go('signup')} className="tap group flex flex-col items-start rounded-3xl border border-ink/10 bg-cream p-4 text-left card-shadow transition-all hover:-translate-y-1 hover:border-tangerine/50 sm:p-5">
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-sage-100 text-2xl transition-transform group-hover:scale-110" aria-hidden>{t.icon}</span>
                <span className="mt-3 font-display text-[17px] font-bold text-sage-950">{t.title}</span>
                <span className="mt-1 text-[11px] font-semibold leading-snug text-ink-soft">{t.copy}</span>
                <span className="mt-auto pt-3 text-[9px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">Open in app →</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────────── How it works (“How to request a ride”) ───────────────────────── */}
      <section id="how" className="scroll-mt-24 bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-14">
          <h2 className="font-display text-4xl font-black tracking-tight text-sage-950 md:text-5xl">How Lexo works<span className="text-tangerine-deep">.</span></h2>
          <p className="mt-2 text-[13px] font-semibold text-ink-soft">Four steps between you and the good stuff.</p>
          <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
            {STEPS.map((s) => (
              <div key={s.n} className="relative border-t-2 border-sage-950 pt-4">
                <span className="font-display text-[40px] font-black leading-none text-apricot">{s.n}</span>
                <h3 className="mt-2 font-display text-[17px] font-bold leading-snug text-sage-950">{s.title}</h3>
                <p className="mt-1 text-[11.5px] font-semibold leading-snug text-ink-soft">{s.copy}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────────── Honest-stats band (Uber’s “700,000 hotels” dark band) ───────────────────────── */}
      <section className="bg-sage-950 text-honey">
        <div className="mx-auto max-w-6xl px-5 py-12">
          <p className="text-center text-[10px] font-extrabold uppercase tracking-[0.28em] text-apricot-soft">What you actually get</p>
          <div className="mt-6 grid grid-cols-2 gap-y-8 md:grid-cols-4">
            {STATS.map((s) => (
              <div key={s.label} className="px-3 text-center md:border-l md:border-honey/15 md:first:border-l-0">
                <p className="font-display text-4xl font-black text-honey md:text-5xl">{s.value}</p>
                <p className="mx-auto mt-1.5 max-w-[22ch] text-[10px] font-bold leading-snug text-honey/65">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ───────────────────────── Story band (“Planning travel?” energy) ───────────────────────── */}
      <section id="fieldnotes" className="scroll-mt-24 bg-paper">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 py-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.28em] text-tangerine-deep">The story is the destination</p>
            <h2 className="mt-3 font-display text-4xl font-black leading-[1.02] tracking-tight text-sage-950 md:text-5xl">No invented<br />hours. No vibes<br />over facts<span className="text-tangerine-deep">.</span></h2>
            <ul className="mt-6 space-y-3 text-[13px] font-semibold leading-snug text-ink-soft">
              {[
                '✓ Verified history is marked ✓ Verified; anything that changes — hours, prices, access — is marked ≈ Estimated with “check before you go”.',
                '✓ Gems are only ★4+ before Lexo’s voice interrupts your ride — cards for everything else, silence for the rest.',
                '✓ Lexo thinks on your phone by default; the cloud only steps in when it truly helps — and tells you when it did.',
              ].map((line) => (
                <li key={line.slice(0, 24)} className="flex gap-2"><span aria-hidden className="mt-0.5 text-tangerine-deep">◆</span><span>{line.replace(/^✓\s*/, '')}</span></li>
              ))}
            </ul>
            <button onClick={() => go('signup')} className="tap mt-7 inline-flex h-12 items-center gap-2 rounded-full bg-tangerine px-7 text-[12px] font-extrabold uppercase tracking-[0.16em] text-sage-950 shadow-[0_12px_28px_-10px_rgba(226,112,58,0.8)] transition-transform hover:-translate-y-0.5">
              Start exploring
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
            </button>
          </div>
          <div className="relative lg:col-span-7">
            <figure className="overflow-hidden rounded-[2rem] border border-ink/10 card-shadow-lg">
              <img src="/places/freedom-park.jpg" alt="The fountain and colonial-era grounds at Freedom Park, Lagos Island" className="h-72 w-full object-cover sm:h-96" />
              <div className="bg-cream p-5">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-ink-soft">From the launch guide · Freedom Park, Lagos Island</p>
                <p className="mt-1.5 font-display text-[16px] font-semibold italic leading-snug text-sage-950">“The old cells are still there — the city didn’t demolish its prison; it repurposed it. That’s the whole trick of Lagos.”</p>
              </div>
            </figure>
          </div>
        </div>
      </section>

      {/* ───────────────────────── Final CTA ───────────────────────── */}
      <section className="border-t border-ink/10 bg-gradient-to-br from-tangerine via-[#E8873F] to-apricot">
        <div className="mx-auto max-w-6xl px-5 py-16 text-center">
          <h2 className="font-display text-5xl font-black leading-[0.98] tracking-tight text-sage-950 md:text-7xl">Ready to<br />wander?</h2>
          <p className="mx-auto mt-4 max-w-md text-[14px] font-bold leading-snug text-sage-950/85">Join Lexo — it takes twenty seconds, and your first gem is closer than you think.</p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <button onClick={() => go('signup')} className="tap flex h-13 items-center gap-2 rounded-full bg-sage-950 px-8 py-4 text-[13px] font-extrabold uppercase tracking-[0.16em] text-honey transition-transform hover:-translate-y-0.5">
              {primaryCta}
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
            </button>
            {!authUser && (
              <button onClick={() => go('signin')} className="tap h-13 rounded-full border-2 border-sage-950/80 px-8 py-4 text-[13px] font-extrabold uppercase tracking-[0.16em] text-sage-950 transition-colors hover:bg-sage-950 hover:text-honey">
                Sign in
              </button>
            )}
          </div>
          <p className="mt-4 text-[10px] font-extrabold uppercase tracking-[0.24em] text-sage-950/60">No ads · no card · no trial countdown</p>
        </div>
      </section>

      {/* ───────────────────────── Footer ───────────────────────── */}
      <footer id="about" className="scroll-mt-24 bg-sage-950 text-honey/75">
        <div className="mx-auto max-w-6xl px-5 py-12">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="md:col-span-4">
              <div className="flex items-center gap-2.5">
                <div className="grid h-9 w-9 place-items-center rounded-xl bg-honey font-display text-[19px] font-extrabold lowercase text-ink">l</div>
                <span className="font-display text-[22px] font-extrabold lowercase tracking-[-0.03em] text-honey">lexo</span>
              </div>
              <p className="mt-3 max-w-[36ch] text-[12px] font-semibold leading-relaxed">A more human way to experience the world — anchored anywhere on Earth, private by default. Built for Lagos, ready for everywhere.</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-apricot-soft">Product</p>
              <ul className="mt-2.5 space-y-1.5 text-[12px] font-semibold">
                <li><a href="#discover" className="hover:text-honey">Discover</a></li>
                <li><a href="#how" className="hover:text-honey">How it works</a></li>
                <li><a href="#fieldnotes" className="hover:text-honey">Field notes</a></li>
                <li><button onClick={() => go('signup')} className="font-semibold hover:text-honey">Open the app</button></li>
              </ul>
            </div>
            <div className="md:col-span-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-apricot-soft">Why it feels different</p>
              <ul className="mt-2.5 space-y-1.5 text-[12px] font-semibold">
                <li>Private by default — on your device first</li>
                <li>Syncs across your phone and laptop</li>
                <li>Works offline — patchy networks don’t scare it</li>
                <li>Verified vs estimated, always labelled</li>
              </ul>
            </div>
            <div className="md:col-span-3">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-apricot-soft">Account</p>
              <div className="mt-2.5 flex flex-col items-start gap-2">
                {authUser ? (
                  <button onClick={() => go('signup')} className="tap rounded-full bg-honey px-5 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-sage-950">Open Lexo →</button>
                ) : (
                  <>
                    <button onClick={() => go('signup')} className="tap rounded-full bg-honey px-5 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-sage-950">Get started — free</button>
                    <button onClick={() => go('signin')} className="tap rounded-full border border-honey/30 px-5 py-2.5 text-[11px] font-extrabold uppercase tracking-[0.16em] text-honey hover:border-honey/60">Sign in</button>
                  </>
                )}
              </div>
            </div>
          </div>
          <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-honey/10 pt-6 text-[9.5px] font-semibold text-honey/50 sm:flex-row sm:items-center">
            <p>© 2026 Lexo · Built for the BuildHybrid AI Hackathon · Imagery © respective owners (see docs/CREDITS.md)</p>
            <p className="uppercase tracking-[0.22em]">Done beats deployed</p>
          </div>
        </div>
      </footer>

    </div>
  );
}
