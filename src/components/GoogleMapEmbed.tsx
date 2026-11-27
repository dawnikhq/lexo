import { memo } from 'react';

/**
 * Google Maps inside Lexo — key-less "output=embed" links, no API key, no billing.
 * Google's own chrome renders the map, pins and (for trips) turn-by-turn;
 * Lexo supplies the coordinates and the honest caption. Live GPS speed/age
 * HUD stays outside the iframe, fed by the same geolocation watch.
 */
export interface GoogleMapSpec {
  /** Stable iframe src — recompute only when trip/walk state changes, never per GPS fix. */
  src: string;
  title: string;
  /** Full-screen handoff for people who want Google's own navigation UI. */
  openUrl: string;
  openLabel: string;
}

export default memo(function GoogleMapEmbed({ spec }: { spec: GoogleMapSpec }) {
  return (
    <div className="absolute inset-0 z-0 bg-[#E8EDDF]">
      <iframe
        key={spec.src}
        src={spec.src}
        title={spec.title}
        className="h-full w-full border-0"
        loading="lazy"
        allowFullScreen
        referrerPolicy="no-referrer-when-downgrade"
      />
      {/* Honest caption — who renders this map, and where to go for the full thing */}
      <div className="pointer-events-auto absolute bottom-3 left-3 z-[491] flex items-center gap-2 rounded-2xl border border-ink/12 bg-cream/95 py-1.5 pl-2.5 pr-1.5 shadow-lg backdrop-blur">
        <span aria-hidden className="grid h-4 w-4 place-items-center rounded-[5px] bg-[#4285F4] text-[8px] font-black leading-none text-white">G</span>
        <span className="text-[8.5px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Google Maps</span>
        <a href={spec.openUrl} target="_blank" rel="noreferrer" className="tap rounded-xl bg-ink px-2 py-1 text-[8.5px] font-extrabold uppercase tracking-[0.14em] text-paper">{spec.openLabel} ↗</a>
      </div>
    </div>
  );
});
