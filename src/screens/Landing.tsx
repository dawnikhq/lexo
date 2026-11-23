import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACES } from '../data/places';
import AuthPage from './AuthPage';
import { isFirebaseConfigured } from '../lib/firebase';
import PhoneApp from '../components/PhoneApp';

/**
 * Public face of Lexo — a website, not an app screen.
 * Uber-inspired anatomy, Lexo soul: sticky nav with Sign in / Get started →
 * destination-style hero with a “go” widget → product tiles → how it works →
 * an honest-stats band → story band → final CTA → footer.
 */

const TOTAL_PLACES = PLACES.length;

const NAV_LINKS = [
  { label: 'The app', href: '#app' },
  { label: 'Discover', href: '#discover' },
  { label: 'How it works', href: '#how' },
  { label: 'FAQ', href: '#faq' },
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
  {
    icon: '🔖',
    title: 'Saved, with context',
    copy: 'Bookmarks that remember why you saved them — ratings, notes and collections in one place.',
  },
  {
    icon: '🎙️',
    title: 'Ask out loud',
    copy: 'Voice-first when your hands are busy — on a ride, on a walk, mid-conversation about dinner.',
  },
  {
    icon: '🛡️',
    title: 'Private by default',
    copy: 'Your location stays on your device. No ads, no data brokers, no “we saw you near the beach”.',
  },
  {
    icon: '🌍',
    title: 'Anywhere on Earth',
    copy: 'Anchor anywhere on Earth — map, weather, planning and voice work everywhere; the hand-checked guide launches city by city.',
  },
];

const STEPS = [
  { n: '01', title: 'Tell Lexo your vibe', copy: 'Three quick taps — what you care about, what you want, how far you’ll go.' },
  { n: '02', title: 'Get your match', copy: 'Curated, ranked picks with verified history and honestly-labelled estimates.' },
  { n: '03', title: 'Ride or walk along', copy: 'Start a trip or a walk — the co-pilot narrates, flagging gems as you approach.' },
  { n: '04', title: 'Keep the story', copy: 'Leave a field note. Your ratings train Lexo — and help the next explorer.' },
];

const STATS = [
  { value: String(TOTAL_PLACES), label: 'Hand-checked stories on seven continents' },
  { value: '100%', label: 'Private by default — thinks on this device first' },
  { value: '0', label: 'Ads, sponsorships or paid placements — ever' },
  { value: '★4+', label: 'Only the highly-rated get Lexo’s voice' },
];

const FAQS = [
  {
    q: 'Is Lexo actually free?',
    a: 'Yes — free to start, free to keep. No card at sign-up, no trial countdown, no ads or sponsored placements anywhere in the app. There is no fake waitlist here either.',
  },
  {
    q: 'Where does it work today?',
    a: 'Lexo is global by design — anchor it to any country, city or location, and the map, weather, planning and voice work everywhere out of the box. The hand-checked story guide launches city by city; elsewhere, Lexo tells you plainly what it knows instead of inventing “hidden gems”.',
  },
  {
    q: 'What happens to my location?',
    a: 'It starts and usually ends on your device. Distances, ranking and the on-device brain run locally; nothing is sold or shared. When you sign in, field notes and saves sync to your own private cloud — and you’ll always know when a feature used the network, because Lexo tells you.',
  },
  {
    q: 'Does it work offline or on bad networks?',
    a: 'Yes. Patchy networks are the design brief, not an edge case: the guide is cached on-device, the assistant falls back to a local brain, and voice still works. Sync catches up when you’re back online.',
  },
  {
    q: 'How honest is the information?',
    a: 'Every fact in the guide carries a tag: ✓ Verified (checked against the source) or ≈ Estimated (“check before you go”). Hours, prices and access change; Lexo would rather tell you to double-check than invent confidence.',
  },
  {
    q: 'Which other cities are coming?',
    a: 'City by city, picked by hand — not scraped, not generated. Every new city lands when it’s properly verified, and you’ll hear it when one does.',
  },
];

export default function Landing({ onGetStarted }: { onGetStarted: () => void }) {
  const { authUser } = useApp();
  // Signed-out visitors get the auth page first — both email and Google.
  const [authView, setAuthView] = useState<'signin' | 'signup' | null>(null);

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

      {/* ───────────────────────── Hero — frame 01 “Welcome”, web-adapted ───────────────────────── */}
      <section id="top" className="relative overflow-hidden">
        <div aria-hidden className="pointer-events-none absolute -left-32 top-10 h-96 w-96 rounded-full bg-apricot-soft/40 blur-3xl" />
        <div aria-hidden className="pointer-events-none absolute -right-32 bottom-0 h-96 w-96 rounded-full bg-tangerine/10 blur-3xl" />

        <div className="relative mx-auto grid max-w-6xl items-center gap-8 px-5 pb-14 pt-8 md:pt-12 lg:grid-cols-12 lg:gap-6 lg:pb-20">
          {/* Copy — the frame-01 welcome, spoken for the web */}
          <div className="lg:col-span-6">
            <p className="inline-flex items-center gap-2 rounded-full border border-ink/12 bg-cream px-3.5 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.26em] text-ink-soft">
              <span aria-hidden className="text-tangerine">✦</span> A companion for the curious
            </p>
            <h1 className="mt-4 font-display text-[44px] font-extrabold leading-[1.0] tracking-[-0.03em] text-ink sm:text-6xl xl:text-[68px]">
              You don’t always<br />
              need a{' '}
              <span className="relative inline-block italic text-tangerine-deep">destination.
                <svg aria-hidden viewBox="0 0 320 18" className="absolute -bottom-1.5 left-0 h-3 w-full text-apricot"><path d="M4 13c76-9 232-9 312 0" stroke="currentColor" strokeWidth="7" strokeLinecap="round" fill="none"/></svg>
              </span>
            </h1>
            <p className="mt-5 max-w-md text-[16px] font-medium leading-snug text-ink-soft">
              Sometimes, you just need a good reason to go somewhere. <span className="font-bold text-ink">Lexo is a location-aware discovery companion</span> — honest stories, thoughtful recommendations and a co-pilot that rides along, anchored to wherever you are. Sometimes it notices something worth experiencing on its own; sometimes you come looking. Either way, it’s the same companion.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <button
                onClick={() => go('signup')}
                className="tap flex h-13 items-center gap-2.5 rounded-full bg-ink py-4 pl-7 pr-5 text-[13px] font-extrabold uppercase tracking-[0.16em] text-honey shadow-[0_16px_36px_-14px_rgba(35,61,50,0.75)] transition-transform hover:-translate-y-0.5"
              >
                Let’s explore
                <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
              </button>
              <a href="#how" className="tap flex h-13 items-center gap-2 rounded-full border border-ink/15 px-6 py-4 text-[12px] font-extrabold uppercase tracking-[0.16em] text-ink hover:border-ink/35">
                How it works
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14" /><path d="m6 13 6 6 6-6" /></svg>
              </a>
            </div>
            <p className="mt-4 text-[9px] font-extrabold uppercase tracking-[0.26em] text-ink-soft/80">Free to start · no card · a more human way to experience the world</p>
          </div>

          {/* The app itself — a live, tappable recreation of the Figma frames */}
          <div className="relative flex items-center justify-center lg:col-span-6">
            <div aria-hidden className="absolute h-[420px] w-[420px] rounded-full bg-[radial-gradient(circle,#FCE9D966_0%,transparent_65%)]" />
            <div className="anim-fade-up relative">
              <PhoneApp />
              {/* Floating co-pilot chip */}
              <div className="anim-fade-up absolute -left-3 top-16 hidden w-48 rounded-2xl border border-ink/5 bg-cream/95 p-2.5 shadow-xl backdrop-blur sm:block" style={{ animationDelay: '0.2s' }}>
                <p className="flex items-center gap-1.5 text-[7px] font-extrabold uppercase tracking-[0.18em] text-tangerine-deep">
                  <span className="relative flex h-1.5 w-1.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-tangerine/70" /><span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-tangerine" /></span>
                  Co-pilot · Driving
                </p>
                <p className="mt-1 text-[9px] font-semibold leading-snug text-ink">“Moraine Lake just ahead — glacial flour makes that water impossibly turquoise.”</p>
              </div>
              {/* Floating verified chip */}
              <div className="anim-fade-up absolute -right-2 bottom-20 hidden rounded-2xl bg-ink px-3 py-2 shadow-2xl sm:block" style={{ animationDelay: '0.35s' }}>
                <p className="text-[7px] font-extrabold uppercase tracking-[0.2em] text-apricot-soft">Moraine Lake</p>
                <p className="mt-0.5 flex items-center gap-1 text-[8px] font-semibold text-honey"><span aria-hidden className="text-apricot-soft">✓</span> Verified history</p>
              </div>
            </div>
            <p className="absolute -bottom-2 left-1/2 w-max -translate-x-1/2 text-[8px] font-extrabold uppercase tracking-[0.24em] text-ink-soft/70">The actual app — tap around</p>
          </div>
        </div>
      </section>

      {/* ───────────────────────── The desktop view — the same UI, on the big screen ───────────────────────── */}
      <section id="app" className="scroll-mt-24 border-t border-ink/5 bg-paper">
        <div className="mx-auto max-w-6xl px-5 py-14 md:py-16">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.28em] text-tangerine-deep">The desktop view</p>
              <h2 className="mt-2 font-display text-4xl font-extrabold leading-[1.0] tracking-[-0.02em] text-ink md:text-5xl">The same Lexo,<br />on the big screen.</h2>
            </div>
            <p className="max-w-[38ch] text-[12px] font-semibold leading-snug text-ink-soft">The identical Aspen-Figma system at ≥768px: sidebar rail, workspace layout, the map, the guide and the co-pilot with room to breathe. Sign in once — it’s your whole desk.</p>
          </div>

          {/* Browser chrome mock of the desktop app */}
          <div className="mt-8 overflow-hidden rounded-[24px] border border-ink/15 bg-ink shadow-[0_40px_80px_-36px_rgba(35,61,50,0.65)]">
            <div className="flex items-center gap-3 border-b border-white/10 px-4 py-2.5">
              <span className="flex gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-[#FF5F57]" /><i className="h-2.5 w-2.5 rounded-full bg-[#FEBC2E]" /><i className="h-2.5 w-2.5 rounded-full bg-[#28C840]" /></span>
              <span className="mx-auto flex h-6 w-64 items-center justify-center gap-1.5 rounded-md bg-white/10 text-[9px] font-semibold text-honey/80"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4"><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></svg>lexo-five.vercel.app</span>
              <span className="w-10" />
            </div>
            <div aria-hidden className="grid h-[340px] grid-cols-[170px_1fr] bg-paper sm:h-[380px] sm:grid-cols-[210px_1fr]">
              {/* Sidebar rail */}
              <div className="flex flex-col border-r border-ink/10 bg-paper p-3">
                <div className="flex items-center gap-1.5">
                  <span className="grid h-6 w-6 place-items-center rounded-lg bg-ink font-display text-[11px] font-extrabold lowercase text-honey">l</span>
                  <span className="font-display text-[13px] font-extrabold lowercase tracking-[-0.03em] text-ink">lexo</span>
                </div>
                <div className="mt-3 flex flex-col gap-1">
                  {[['home', 'Home', true], ['explore', 'Explore', false], ['map', 'Map', false], ['saved', 'Saved', false], ['profile', 'Profile', false]].map(([id, label, active]) => (
                    <div key={id as string} className={`flex items-center gap-1.5 rounded-xl px-2 py-1.5 text-[7.5px] font-bold ${active ? 'bg-ink text-honey' : 'text-ink-soft'}`}>
                      <span className={`h-2.5 w-2.5 rounded-sm ${active ? 'bg-apricot-soft' : 'bg-ink/20'}`} />{label as string}
                    </div>
                  ))}
                </div>
                <div className="mt-auto rounded-xl bg-tangerine px-2 py-1.5 text-center text-[6.5px] font-extrabold uppercase tracking-[0.16em] text-sage-950">Ask Lexo anything</div>
              </div>
              {/* Workspace — frame 03 on a desk */}
              <div className="overflow-hidden p-3 sm:p-4">
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-1 text-[7px] font-medium text-ink-soft"><svg width="8" height="8" viewBox="0 0 24 24" fill="none"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" fill="#1A73E8" fillOpacity="0.25" stroke="#1A73E8" strokeWidth="2"/><circle cx="12" cy="10" r="2.3" fill="#1A73E8"/></svg>Anchor anywhere on Earth</p>
                  <span className="grid h-4 w-4 place-items-center rounded-full bg-figma-sage text-[6px] text-ink">●</span>
                </div>
                <p className="mt-1 text-[7px] font-medium text-ink-soft">Good morning, Maya.</p>
                <p className="font-display text-[13px] font-extrabold leading-[1.12] tracking-[-0.02em] text-ink sm:text-[16px]">A little outside.<br />A little unexpected.</p>
                <div className="mt-2 grid grid-cols-5 gap-2">
                  <div className="col-span-3 overflow-hidden rounded-xl bg-cream shadow-sm">
                    <img src="/places/global/banff-moraine-lake.jpg" alt="" className="h-16 w-full object-cover sm:h-20" />
                    <span className="block p-1.5"><span className="block text-[5px] font-semibold uppercase tracking-[0.16em] text-ink-soft">Featured for your love of nature</span><span className="block font-display text-[7.5px] font-extrabold text-ink">A little green escape.</span></span>
                  </div>
                  <div className="col-span-2 flex flex-col gap-1.5">
                    {[['Places explored', '12'], ['Saved for later', '4'], ['Field notes kept', '7']].map(([l, n]) => (
                      <div key={l} className="flex flex-1 flex-col justify-center rounded-xl bg-ink px-2"><span className="font-display text-[11px] font-extrabold leading-none text-honey">{n}</span><span className="text-[4.5px] font-semibold uppercase tracking-[0.14em] text-honey/60">{l}</span></div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
            <button onClick={() => go('signup')} className="tap flex h-12 items-center gap-2 rounded-full bg-ink px-6 text-[11px] font-extrabold uppercase tracking-[0.16em] text-honey transition-transform hover:-translate-y-0.5">Open the desktop app<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg></button>
            <p className="text-[9px] font-bold uppercase tracking-[0.22em] text-ink-soft/70">Same account · same guide · syncs everywhere</p>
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
            <p className="text-[10px] font-extrabold uppercase tracking-[0.28em] text-tangerine-deep">Stories worth hearing</p>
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
              <img src="/places/global/machu-picchu.jpg" alt="Huayna Picchu over the Machu Picchu terraces" className="h-72 w-full object-cover sm:h-96" />
              <div className="bg-cream p-5">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-ink-soft">Stories worth hearing · Machu Picchu, from the world guide</p>
                <p className="mt-1.5 font-display text-[16px] font-semibold italic leading-snug text-sage-950">“The Inca fitted these walls without mortar a hundred years before Columbus sailed. Since we’re here, did you know there’s an interesting story behind this place?”</p>
              </div>
            </figure>
          </div>
        </div>
      </section>

      {/* ───────────────────────── FAQ ───────────────────────── */}
      <section id="faq" className="scroll-mt-24 border-t border-ink/5 bg-cream">
        <div className="mx-auto max-w-6xl px-5 py-14 md:py-16">
          <div className="grid gap-10 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.28em] text-tangerine-deep">Questions</p>
              <h2 className="mt-2 font-display text-4xl font-extrabold leading-[1.0] tracking-[-0.02em] text-ink md:text-5xl">Fair<br />questions.</h2>
              <p className="mt-3 max-w-[32ch] text-[12px] font-semibold leading-snug text-ink-soft">Everything a curious human asks before trusting a stranger’s picks for their Saturday.</p>
            </div>
            <div className="lg:col-span-8">
              <div className="divide-y divide-ink/10 rounded-[24px] border border-ink/10 bg-paper card-shadow">
                {FAQS.map((f) => (
                  <details key={f.q} className="group p-5 open:bg-figma-sage/40 first:rounded-t-[24px] last:rounded-b-[24px]">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-[15px] font-bold text-ink [&::-webkit-details-marker]:hidden">
                      {f.q}
                      <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-figma-sage text-ink transition-transform duration-200 group-open:rotate-45">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
                      </span>
                    </summary>
                    <p className="mt-3 max-w-[62ch] text-[12.5px] font-medium leading-relaxed text-ink-soft">{f.a}</p>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────────────────── Final CTA ───────────────────────── */}
      <section className="border-t border-ink/10 bg-gradient-to-br from-tangerine via-[#E8873F] to-apricot">
        <div className="mx-auto max-w-6xl px-5 py-16 text-center">
          <h2 className="font-display text-5xl font-black leading-[0.98] tracking-tight text-sage-950 md:text-7xl">There’s always<br />something<br />interesting<br />around you.</h2>
          <p className="mx-auto mt-4 max-w-md text-[14px] font-bold leading-snug text-sage-950/85">Lexo helps you find it. It takes twenty seconds to get started — and your first good reason to go somewhere is already closer than you think.</p>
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
              <p className="mt-3 max-w-[36ch] text-[12px] font-semibold leading-relaxed">A more human way to experience the world — location intelligence, personalized discovery, conversational experiences and contextual knowledge, one companion. Private by default.</p>
            </div>
            <div className="md:col-span-2">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.24em] text-apricot-soft">Product</p>
              <ul className="mt-2.5 space-y-1.5 text-[12px] font-semibold">
                <li><a href="#discover" className="hover:text-honey">Discover</a></li>
                <li><a href="#app" className="hover:text-honey">The app</a></li>
                <li><a href="#how" className="hover:text-honey">How it works</a></li>
                <li><a href="#faq" className="hover:text-honey">FAQ</a></li>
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
            <p>© 2026 Lexo · Built for the BuildHybrid AI Hackathon · Imagery © respective owners · Map data © OpenStreetMap contributors (ODbL)</p>
            <p className="uppercase tracking-[0.22em]">Done beats deployed</p>
          </div>
        </div>
      </footer>

    </div>
  );
}
