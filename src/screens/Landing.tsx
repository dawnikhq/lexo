import { useEffect } from 'react';
import { navigate } from '../lib/router';
import { SiteHeader, SiteFooter } from '../components/SiteChrome';
import Mascot from '../components/Mascot';
import InstallLexo from '../components/InstallLexo';

/**
 * The Lexo website. Hero is the Aspen frame-01 split; the rest of the page
 * sells the same honest promise the app keeps: places worth finding,
 * stories worth hearing, no invented facts — the hand-checked guide is
 * Cape Town so far, everywhere else is live OpenStreetMap, labelled.
 */
export default function Landing() {
  const enter = () => navigate('/app');

  // Honor /#how and /#faq — static anchors for the website sections.
  useEffect(() => {
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, []);

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-paper text-ink">
      <SiteHeader />

      {/* ── Hero — the welcome frame, split ── */}
      <main className="mx-auto grid w-full max-w-[1400px] flex-none items-center gap-10 px-6 pb-16 pt-10 lg:grid-cols-2 lg:gap-16 lg:px-12 lg:pt-14">
        <div className="order-2 lg:order-1">
          <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">The world is closer than you think</p>
          <h1 className="mt-4 font-display text-[clamp(2rem,9.8vw,4.5rem)] font-bold leading-[1.02] tracking-[-0.03em] text-ink [text-wrap:balance]">
            You don’t always<br />need a destination.
          </h1>
          <p className="mt-5 max-w-md text-[16px] font-medium leading-snug text-ink-soft">Sometimes, you just need a good reason to go somewhere.</p>
          <span aria-hidden className="mt-4 block h-1 w-12 rounded-full bg-ember" />
          <p className="mt-4 max-w-sm text-[13px] font-semibold leading-relaxed text-ink">Find lovely places. Hear their stories.<br />Let a little curiosity lead the way.</p>
          <button
            onClick={enter}
            className="tap mt-7 flex h-14 w-64 items-center justify-center gap-3 rounded-2xl bg-ink font-display text-[16px] font-bold text-paper transition-transform hover:-translate-y-0.5"
          >
            Let’s explore
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14" /><path d="m13 6 6 6-6 6" /></svg>
          </button>
          <button onClick={() => navigate('/signin')} className="tap mt-3 block text-[11px] font-medium text-ink-soft underline underline-offset-4 decoration-ink/20 hover:text-ink">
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
        </div>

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

      {/* ── How it works ── */}
      <section id="how" className="border-t border-ink/5 bg-cream/40">
        <div className="mx-auto max-w-[1400px] px-6 py-16 lg:px-12">
          <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">How it works</p>
          <h2 className="mt-3 max-w-2xl font-display text-3xl font-bold leading-[1.05] tracking-[-0.02em] text-ink md:text-4xl">Three steps between you and a better Saturday.</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {[
              { n: '01', title: 'Say where you are', body: 'Turn on location, or type any city on Earth — Lagos, Abuja, Sydney, your hometown. Your exact movements never leave your device; searches are rounded to a kilometre.' },
              { n: '02', title: 'Get picked for you', body: 'Lexo scans the live map around your anchor right now and ranks real, drive-to places against your onboarding profile — labelled live and unchecked, because they are, honestly.' },
              { n: '03', title: 'Go, with the story', body: 'Each find comes with its Wikipedia story where one exists — opened by you, never rewritten by us. Navigate with one tap to live Google directions; keep the field notes for yourself or share them.' },
            ].map((step) => (
              <div key={step.n} className="rounded-[28px] border border-ink/8 bg-paper p-6 card-shadow">
                <p className="font-display text-[13px] font-extrabold text-tangerine-deep">{step.n}</p>
                <p className="mt-2 font-display text-[19px] font-bold leading-snug text-ink">{step.title}</p>
                <p className="mt-2 text-[12px] font-medium leading-relaxed text-ink-soft">{step.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Honest coverage ── */}
      <section className="border-t border-ink/5">
        <div className="mx-auto grid max-w-[1400px] grid-cols-1 items-center gap-8 px-6 py-16 md:grid-cols-2 lg:px-12">
          <div>
            <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">Honest coverage, on purpose</p>
            <h2 className="mt-3 font-display text-3xl font-bold leading-[1.05] tracking-[-0.02em] text-ink md:text-4xl">Everywhere,<br />honestly live.</h2>
            <p className="mt-4 max-w-md text-[13px] font-medium leading-relaxed text-ink-soft">
              Lexo doesn’t curate a static list of faraway favourites. Every place it suggests is a live find from the open map (OpenStreetMap) from across the whole area wherever you’re anchored — Lagos, Abuja, Sydney, London — marked <span className="font-bold text-ink">“Live · unchecked”</span>, with its Wikipedia story attached where one exists. It never invents a hidden gem, and it never pretends to have.
            </p>
            <div className="mt-5 flex flex-wrap gap-2">
              {['Lagos, Nigeria', 'Abuja, Nigeria', 'Cape Town, South Africa', 'Sydney, Australia'].map((city) => (
                <span key={city} className="rounded-full border border-ink/10 bg-figma-sage px-4 py-2 text-[10px] font-bold uppercase tracking-[0.14em] text-ink">{city}</span>
              ))}
            </div>
          </div>
          <div className="rounded-[32px] bg-sage-950 p-7 text-honey card-shadow-lg">
            <p className="text-[8.5px] font-extrabold uppercase tracking-[0.26em] text-apricot-soft">What you get, wherever you are</p>
            <ul className="mt-4 space-y-3 text-[13px] font-medium leading-snug text-honey/95">
              {[
                'Live finds anywhere on Earth: real, drive-to finds from across your whole area, unchecked',
                'Wikipedia-tagged stories wherever one exists — opened by you, never rewritten',
                'Weather right now at your anchor — Open-Meteo, live',
                'A co-pilot that rides along on the drive, and field notes when you get there',
                'Works offline for your saved world and interests; live finds catch up when you’re back',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2.5">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="#EE874C" aria-hidden className="mt-0.5 shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
                  {line}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="border-t border-ink/5 bg-cream/40">
        <div className="mx-auto max-w-[1400px] px-6 py-16 lg:px-12">
          <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">Questions</p>
          <h2 className="mt-3 font-display text-3xl font-bold tracking-[-0.02em] text-ink md:text-4xl">Fair questions, straight answers.</h2>
          <div className="mt-8 grid gap-3 md:grid-cols-2">
            {[
              { q: 'What does Lexo cover?', a: 'Anywhere the open map (OpenStreetMap) has a name — a city, a state, a national park. Wherever you anchor — Lagos, Edo State, Yankari National Park — Lexo sweeps the whole footprint, not just the nearest kilometres, with Wikipedia story links where one exists.' },
              { q: 'Is the live data accurate?', a: 'It’s real, not verified. Live finds come straight from open map contributors (OpenStreetMap) — hours, access and quality are unchecked. Lexo shows the source, never hides it, and never upgrades a live find into a “hidden gem”.' },
              { q: 'Does Lexo work offline?', a: 'Your saved places and your interests live on your device, so yes — the core works offline. Live finds, weather, stories and account sync need a connection; they catch up when you’re back.' },
              { q: 'Where does my location go?', a: 'Nowhere you wouldn’t expect. Distance math happens on your device. When Lexo asks the map for what’s nearby, the request is rounded to about a kilometre — never a precise trail. Weather goes to Open-Meteo at your anchor. Details: /privacy.' },
              { q: 'Who writes the stories?', a: 'Wikipedia — real articles, clearly marked, opened by you, never rewritten by us. Field notes from the Lexo community (when you write one) get clearly marked as personal, unchecked accounts of a visit.' },
              { q: 'What does Lexo cost?', a: 'Lexo is free to use today. If that ever changes you’ll hear it from Lexo — plainly — before anything touches your wallet.' },
            ].map(({ q, a }) => (
              <details key={q} className="group rounded-3xl border border-ink/8 bg-paper p-5 open:card-shadow">
                <summary className="cursor-pointer list-none font-display text-[16px] font-bold leading-snug text-ink [&::-webkit-details-marker]:hidden">{q}<span className="float-right text-ink-soft transition-transform duration-200 group-open:rotate-45">+</span></summary>
                <p className="mt-3 text-[12.5px] font-medium leading-relaxed text-ink-soft">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ── Install ── */}
      <section className="border-t border-ink/5">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-6 px-6 py-14 lg:px-12">
          <div className="max-w-md">
            <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">Pocket-sized</p>
            <h2 className="mt-2 font-display text-2xl font-bold leading-[1.1] tracking-[-0.02em] text-ink md:text-3xl">Keep Lexo on your home screen.</h2>
            <p className="mt-2 text-[12px] font-medium leading-snug text-ink-soft">It opens like an app, works offline for the guide, and stays out of your battery’s way.</p>
            <InstallLexo />
          </div>
          <div aria-hidden className="hidden items-center gap-2 rounded-3xl border border-ink/8 bg-cream p-5 md:flex">
            <Mascot mood="curious" size={88} className="shrink-0" />
            <div className="max-w-[200px]">
              <p className="font-display text-[14px] font-bold text-ink">lexo</p>
              <p className="text-[9px] font-bold uppercase tracking-[0.2em] text-ink-soft">A companion for the curious</p>
            </div>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
