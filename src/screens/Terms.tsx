import type { ReactNode } from 'react';
import { SiteHeader, SiteFooter } from '../components/SiteChrome';

const H = ({ children }: { children: ReactNode }) => (
  <h2 className="mt-8 font-display text-[19px] font-bold tracking-[-0.01em] text-ink">{children}</h2>
);
const P = ({ children }: { children: ReactNode }) => (
  <p className="mt-2 text-[12.5px] font-medium leading-relaxed text-ink-soft">{children}</p>
);

/** Terms of use — plain language, honest about what live data can and can't promise. */
export default function Terms() {
  return (
    <div className="flex h-full flex-col overflow-y-auto bg-paper text-ink">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl px-6 py-12 lg:px-0">
        <p className="text-[8.5px] font-bold uppercase tracking-[0.3em] text-ink-soft">Terms of use</p>
        <h1 className="mt-3 font-display text-4xl font-bold leading-[1.02] tracking-[-0.03em] text-ink">The short, honest version.</h1>
        <p className="mt-2 text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-soft">Last updated 20 November 2026</p>

        <H>1 · What Lexo is</H>
        <P>Lexo is a discovery companion: it points you at interesting places and tells you their stories. It is not a navigation product, a booking service, a safety service, medical or legal advice, or a guarantee that anything is open when you arrive.</P>

        <H>2 · Live data is live, not verified</H>
        <P>Places labelled “Live” come from OpenStreetMap contributors and are shown as-is. The hand-checked world guide (currently Cape Town) is researched by a human and labelled as such, but even verified information — hours, prices, access, events — changes. Check locally before you travel. Stories linked from Wikipedia are Wikipedia’s; Lexo links, never rewrites, and never vouches.</P>

        <H>3 · Your field notes</H>
        <P>Notes you write are stored on your device. If you choose to share them, they may be shown to other explorers with attribution you control. Don’t post unlawful, private or harmful content; Lexo may hide notes that are reported and found to break that rule.</P>

        <H>4 · Acceptable use</H>
        <P>Don’t scrape, resell or republish Lexo’s live data feeds in bulk; don’t misrepresent unverified finds as Lexo-verified; don’t use Lexo to trespass, harass or endanger anyone. Don’t break the law — the fun kind of unexpected doesn’t include that.</P>

        <H>5 · Open data licences</H>
        <P>Map data © OpenStreetMap contributors, Open Database License (ODbL). ODbL requires share-alike for derived databases — the Lexo world cache carries the same attribution. Wikipedia text is CC BY-SA; we link rather than copy. Open-Meteo weather CC BY 4.0.</P>

        <H>6 · No warranties, limited liability</H>
        <P>Lexo is provided “as is”. To the maximum extent permitted by law, Lexo and its makers aren’t liable for losses arising from your use of the app — including missed trains, closed gates, sudden weather and the wrong kind of “hidden gem”. You use Lexo at your own judgement and risk.</P>

        <H>7 · Changes</H>
        <P>We may update these terms; the “last updated” date changes when we do. Continuing to use Lexo after a material change means you accept it. If you don’t, stop using the app — your on-device data is yours to keep or clear.</P>

        <H>8 · Age &amp; law</H>
        <P>For people 13 and over. These terms are governed by the laws applicable where Lexo is operated; disputes go to the courts of that jurisdiction.</P>

        <p className="mt-8 border-t border-ink/8 pt-4 text-[10px] font-semibold uppercase tracking-[0.18em] text-ink-soft">Questions? <a className="underline underline-offset-2" href="https://github.com/dawnikhq/lexo" target="_blank" rel="noreferrer">Open an issue on GitHub</a></p>
      </main>
      <SiteFooter />
    </div>
  );
}
