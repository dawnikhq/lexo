import type { ReactNode } from 'react';
import { SiteHeader, SiteFooter } from '../components/SiteChrome';

const H = ({ children }: { children: ReactNode }) => (
  <h2 className="mt-8 font-display text-[19px] font-bold tracking-[-0.01em] text-ink">{children}</h2>
);
const P = ({ children }: { children: ReactNode }) => (
  <p className="mt-2 text-[12.5px] font-medium leading-relaxed text-ink-soft">{children}</p>
);
const UL = ({ items }: { items: string[] }) => (
  <ul className="mt-2 list-disc space-y-1.5 pl-5 text-[12.5px] font-medium leading-relaxed text-ink-soft">
    {items.map((i) => <li key={i}>{i}</li>)}
  </ul>
);

/** The privacy notice — plain language, specific to what this app actually does. */
export default function Privacy() {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-paper text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 py-12 lg:px-0">
        <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">Privacy</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[1.02] tracking-[-0.03em] text-ink">Your world stays yours.</h1>
        <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">Last updated 20 November 2026</p>

        <P>Lexo is a discovery companion, not a surveillance business. This page says exactly what happens to your data — no legalese camouflage. If anything here is unclear, open an issue at <a className="underline underline-offset-2" href="https://github.com/dawnikhq/lexo" target="_blank" rel="noreferrer">github.com/dawnikhq/lexo</a>.</P>

        <H>What stays on your device</H>
        <P>Almost everything. Lexo stores the following locally in your browser (keys prefixed <code>lexo.</code>):</P>
        <UL items={[
          'Your discovery interests, experience preferences and note — set during onboarding, editable any time in Profile',
          'Saved places, collections and field notes you write',
          'The hand-checked world guide (bundled data, ships with the app)',
          'Short-lived caches: live finds (6h), live weather (10 min), Wikipedia stories',
          'If you never create an account: nothing else. Distance math is fully on-device.',
        ]} />

        <H>What leaves your device, and to whom</H>
        <UL items={[
          'Open map data, served via OpenStreetMap/Overpass (live finds): a request for named places within a radius of your anchor, with coordinates rounded to ~1 km — never a precise trail',
          'Nominatim/OpenStreetMap (location search): the text you type (e.g. “Lagos”), never your GPS',
          'Open-Meteo (weather): your anchor coordinates for current conditions',
          'Wikipedia (story links): nothing unless you open a linked article; your browser then talks to Wikipedia directly',
          'Firebase (only if you create an account): your email and authentication credentials, to keep your account. Signing out stops this.',
          'Ticketmaster (only if an events source is enabled): your approximate anchor to list nearby shows',
          'Vercel (hosting): standard request metadata (IP, user agent) as with any website',
        ]} />
        <P>No advertising identifiers. No cross-site trackers. No sale or rental of personal data — there isn’t a dossier to sell.</P>

        <H>The live world cache</H>
        <P>Lexo keeps a small server-side cache of public map places (names, kinds, coordinates — via our Supabase service, OpenStreetMap data) so live finds get faster with use. It contains only public map data — names, kinds, coordinates, Wikipedia flags. No user data, ever, enters that table.</P>

        <H>Your controls</H>
        <UL items={[
          'Profile → Manage my data: reset your personalization, or delete everything on-device',
          'Turn off location at any time — Lexo falls back to any city you type',
          'Delete your account (if you created one) from within Profile, or by opening an issue',
          'Export: your saved places can be re-saved anywhere; we do not hold a shadow copy',
        ]} />

        <H>Children</H>
        <P>Lexo isn’t directed at children under 13, and we don’t knowingly collect their data.</P>

        <H>Changes</H>
        <P>If this notice changes materially, the date at the top changes and the app will say so. No silent rewrites.</P>
      </main>
      <SiteFooter />
    </div>
  );
}
