import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import LocationSheet from './LocationSheet';

const CRUMB: Record<string, string> = {
  home: 'Your daily discovery',
  explore: 'Where shall we wander?',
  map: 'Discover on the map',
  saved: 'Your saved discoveries',
  profile: 'Your personal discovery profile',
};

/** Desktop workspace chrome — breadcrumb left; location pill, Ask Lexo,
 *  bell and greeting right — like the Aspen desktop frames. */
export default function DesktopTopBar() {
  const app = useApp();
  const [showLocation, setShowLocation] = useState(false);
  const firstName = app.profile.name.trim().split(/\s+/)[0] || 'Explorer';
  const placeOverlay = app.overlays.find((o) => o.kind === 'place');
  const crumb = placeOverlay && placeOverlay.kind === 'place' && PLACE_MAP[placeOverlay.id]
    ? `Explore  /  ${PLACE_MAP[placeOverlay.id].name}`
    : CRUMB[app.tab];

  return (
    <>
      <div className="hidden h-[68px] shrink-0 items-center justify-between gap-4 border-b border-ink/8 bg-paper px-7 lg:flex">
        <p className="min-w-0 truncate text-[12.5px] font-medium text-ink-soft">{crumb}</p>
        <div className="flex shrink-0 items-center gap-2.5">
          {/* Location pill — opens the real location sheet */}
          <button onClick={() => setShowLocation(true)} className="tap flex h-11 items-center gap-2.5 rounded-2xl border border-ink/10 bg-cream px-4 text-[12px] font-medium text-ink shadow-sm transition-colors hover:border-ink/25" aria-label="Change location">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" fill="var(--color-azure)" fillOpacity="0.22" stroke="var(--color-azure)" strokeWidth="1.7" strokeLinejoin="round" />
              <circle cx="12" cy="10" r="2.3" fill="var(--color-azure)" />
            </svg>
            <span className="max-w-[210px] truncate">{app.refLabel}</span>
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" className="text-ink-soft/70" aria-hidden><path d="m6 9 6 6 6-6" /></svg>
          </button>
          {/* Ask Lexo — sage pill */}
          <button onClick={() => app.openChat(null)} className="tap h-11 rounded-2xl bg-figma-sage px-5 text-[12px] font-bold text-ink transition-transform hover:-translate-y-0.5">
            Ask Lexo
          </button>
          {/* Bell */}
          <button onClick={() => app.openOverlay({ kind: 'notifications' })} aria-label="Lexo’s nudges and notifications" className="tap relative grid h-11 w-11 place-items-center rounded-full border border-ink/10 bg-cream text-ink">
            <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
            {app.prefs.notifications.enabled && <span className="absolute right-2.5 top-2.5 h-2.5 w-2.5 rounded-full border-2 border-cream bg-azure" />}
          </button>
          <span className="hidden text-[11.5px] font-medium text-ink-soft 2xl:inline">Hello, {firstName}</span>
        </div>
      </div>
      {showLocation && <LocationSheet onClose={() => setShowLocation(false)} />}
    </>
  );
}
