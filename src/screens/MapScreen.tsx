import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { formatDistance, estimateDrive } from '../lib/geo';
import WalkCompanion from '../components/WalkCompanion';
import GoogleMapJs, { type GoogleRankPlace } from '../components/GoogleMapJs';
import GoogleMapEmbed, { type GoogleMapSpec } from '../components/GoogleMapEmbed';
import { googleEmbedSearchUrl, googleEmbedDirectionsUrl, googleMapsUrl, googleDirectionsUrl, googleMapsJsConfigured } from '../lib/maps';
import { useLiveSpots } from '../lib/useLiveSpots';
import { liveKindIcon, liveKindLabel } from '../lib/live';

/**
 * The map — Google Maps only.
 * Lexo's own basemap was removed: Google's map is what renders for everyone,
 * key-less Embed by default and the full JavaScript API when
 * VITE_GOOGLE_MAPS_KEY is set (falls back to the Embed automatically on any
 * failure). Pins, when the JS path is live, are real-time OpenStreetMap
 * spots from across the whole anchored area — nothing static, nothing
 * from the far side of the world.
 */
export default function MapScreen() {
  const app = useApp();
  const { refPoint, refLabel, usingDeviceLocation, tripFix } = app;
  const { spots, state: liveState, updatedAt } = useLiveSpots(refPoint, 25);
  const [googleJsFailed, setGoogleJsFailed] = useState(false);
  const [controlsOpen, setControlsOpen] = useState(false);
  const { activeTrip, openNav, walkMode, walkFix, startWalk, endWalk, setChatSeed, openChat } = app;
  const liveFix = walkFix ?? tripFix;
  const directional = Boolean(activeTrip || walkMode);
  const tripDest = activeTrip ? PLACE_MAP[activeTrip.destId] : null;
  const liveAccuracyM = liveFix?.accuracyM != null ? Math.max(1, Math.round(liveFix.accuracyM)) : null;

  const askAbout = (spot: { id: string; name: string; kind: string; km: number }) => {
    setChatSeed(`Live find near my anchor: ${spot.name} (${liveKindLabel(spot.kind as never)}, about ${spot.km < 1 ? 'under a kilometre' : `${spot.km.toFixed(1)} km`} away). What is it, and is it worth a stop? Be honest — you've never hand-checked it.`);
    openChat(null);
  };

  const googlePlaces = useMemo<GoogleRankPlace[]>(
    () => spots.slice(0, 20).map((s, i) => ({ id: s.id, name: s.name, rank: i + 1, lat: s.lat, lng: s.lng })),
    [spots],
  );

  // Google Embed spec — recompute only on route/walk transitions, never per GPS fix
  const googleSpec = useMemo<GoogleMapSpec>(() => {
    if (activeTrip && tripDest) {
      const start = { lat: activeTrip.startLat, lng: activeTrip.startLng };
      return {
        src: googleEmbedDirectionsUrl(start, tripDest, 'd'),
        title: `Google Maps directions to ${tripDest.name}`,
        openUrl: googleDirectionsUrl(start, tripDest, 'd'),
        openLabel: 'Open in Google Maps',
      };
    }
    return {
      src: googleEmbedSearchUrl(refPoint.lat, refPoint.lng, 13),
      title: `Google Maps around ${refLabel}`,
      openUrl: googleMapsUrl(refPoint.lat, refPoint.lng, 13),
      openLabel: 'Open Google Maps',
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTrip?.destId, activeTrip?.startLat, activeTrip?.startLng, tripDest?.lat, tripDest?.lng, refPoint.lat, refPoint.lng, refLabel]);

  const liveNote = liveState === 'error'
    ? 'Live radar unreachable — the map still works.'
    : liveState === 'empty'
      ? 'OpenStreetMap knows nothing named nearby yet — under-mapped, not empty.'
      : updatedAt
        ? `Real-time · OpenStreetMap · unverified · ${spots.length} around you · updated ${new Date(updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : 'Real-time · OpenStreetMap · unverified';

  const topSpots = useMemo(() => [...spots].sort((a, b) => a.km - b.km).slice(0, 8), [spots]);

  return (
    <div className="flex h-full w-full flex-col bg-paper lg:flex-row">
      {/* ── Desktop pane — live finds, right beside the map ── */}
      <aside className="hidden w-[400px] shrink-0 flex-col overflow-y-auto no-scrollbar border-r border-ink/8 bg-paper px-7 py-6 lg:flex xl:w-[440px]">
        <h1 className="font-display text-[40px] font-bold leading-[1.02] tracking-[-0.03em] text-ink">Around you,<br />right now.</h1>
        <p className="mt-2 text-[12.5px] font-medium text-ink-soft">
          Real-time places from across the whole area around {refLabel} — straight from OpenStreetMap, live at the moment you look. Never hand-checked, never far away.
        </p>
        <div className="mt-4 flex w-fit items-center gap-2 rounded-full border border-[#1A73E8]/25 bg-[#1A73E8]/8 px-3 py-1.5 text-[8px] font-extrabold uppercase tracking-[0.18em] text-[#1A73E8]">
          <span aria-hidden className="relative grid h-2 w-2 place-items-center"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1A73E8]/60" /><span className="relative inline-flex h-2 w-2 rounded-full bg-[#1A73E8]" /></span>
          Real-time · live · unverified
        </div>
        <h2 className="mt-6 font-display text-[20px] font-bold tracking-[-0.01em] text-ink">Live around {refLabel.split(',')[0]}</h2>
        <p className="mt-0.5 text-[11px] font-medium text-ink-soft">{liveNote}</p>
        <ul className="mt-3 space-y-2.5 pb-6">
          {liveState === 'loading' && Array.from({ length: 5 }, (_, i) => (
            <li key={i} className="h-[74px] animate-pulse rounded-3xl border border-ink/8 bg-ink/5" />
          ))}
          {liveState === 'error' && (
            <li className="rounded-3xl border border-ink/10 bg-cream p-4 text-[11.5px] font-semibold leading-relaxed text-ink-soft">Live radar can’t reach OpenStreetMap from here. The map and your saved world still work — the radar catches up when you’re back online.</li>
          )}
          {liveState === 'empty' && (
            <li className="rounded-3xl border border-ink/10 bg-cream p-4 text-[11.5px] font-semibold leading-relaxed text-ink-soft">Nothing named anywhere in your area on OpenStreetMap yet — likely under-mapped, not empty. Ask Lexo anyway.</li>
          )}
          {topSpots.map((spot) => (
            <li key={spot.id}>
              <div className="rounded-3xl border border-[#1A73E8]/15 bg-white/70 p-3">
                <div className="flex items-center gap-3">
                  <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#1A73E8]/8 text-xl">{liveKindIcon(spot.kind)}</span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[14.5px] font-bold leading-snug text-ink">{spot.name}</p>
                    <p className="mt-0.5 text-[9.5px] font-bold uppercase tracking-[0.14em] text-ink-soft">{liveKindLabel(spot.kind)} · {formatDistance(spot.km)} · {estimateDrive(spot.km)} drive{spot.notable ? ' · ✦ Wiki' : ''}</p>
                  </div>
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <button onClick={() => askAbout(spot)} className="tap flex-1 rounded-xl bg-[#1A73E8] px-3 py-2 text-[9px] font-extrabold uppercase tracking-[0.14em] text-white">Ask Lexo</button>
                  <a href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`} target="_blank" rel="noreferrer" className="tap flex-1 rounded-xl border border-ink/10 bg-cream px-3 py-2 text-center text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink">Maps ↗</a>
                </div>
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-auto flex items-start gap-2 border-t border-ink/8 pt-4 text-[9.5px] font-medium leading-snug text-ink-soft/80">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="var(--color-ink)" aria-hidden className="mt-0.5 shrink-0"><path d="M12 2c.3 3.89 2.93 6.52 6.82 6.82-3.89.3-6.52 2.93-6.82 6.82-.3-3.89-2.93-6.52-6.82-6.82C9.07 8.52 11.7 5.89 12 2z" /></svg>
          Live means now: these are pulled from OpenStreetMap as you look. I can’t vouch for them — double-check anything you don’t want to drive for nothing.
        </p>
      </aside>

      {/* ── The Google map ── */}
      <div className="relative min-h-0 flex-1 overflow-hidden bg-parchment">
        {googleMapsJsConfigured && !googleJsFailed ? (
          <GoogleMapJs
            center={refPoint}
            places={googlePlaces}
            onSelectPlace={(id) => {
              const spot = spots.find((s) => s.id === id);
              if (spot) askAbout(spot);
            }}
            activeTrip={activeTrip}
            tripDest={tripDest}
            walkMode={walkMode}
            directional={directional}
            liveFix={liveFix}
            heading={null}
            onUnavailable={() => { setGoogleJsFailed(true); app.toast('Google map unavailable (key, billing or quota) — showing the embed instead', '⚠️'); }}
          />
        ) : (
          <GoogleMapEmbed spec={googleSpec} />
        )}

        {/* Real-time chip — what this map is, in one tap-able line */}
        <div className="pointer-events-none absolute left-3 top-3 z-[506] max-w-[46ch] rounded-2xl border border-[#1A73E8]/30 bg-white/92 px-3 py-1.5 shadow-lg backdrop-blur">
          <p className="text-[8px] font-extrabold uppercase tracking-[0.18em] text-[#1A73E8]">Google Maps · live around {usingDeviceLocation ? 'your live position' : refLabel.split(',')[0]}</p>
          <p className="text-[9.5px] font-semibold leading-snug text-ink-soft">{liveNote}</p>
        </div>

        {/* Directional HUD while walking/navigating */}
        {directional && (
          <div className="pointer-events-none absolute left-1/2 top-[72px] z-[515] -translate-x-1/2">
            <div className="pointer-events-auto flex items-center gap-2 rounded-2xl border border-white/10 bg-sage-950/90 px-3 py-1.5 text-honey shadow-lg backdrop-blur">
              <span className="relative grid h-2.5 w-2.5 place-items-center" aria-hidden>
                <span className="ping-ring absolute inline-flex h-full w-full rounded-full bg-azure" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-azure" />
              </span>
              <span className="text-[9px] font-extrabold uppercase tracking-[0.16em]">
                {walkMode ? 'Walking' : 'Navigating'} · Live GPS{liveAccuracyM != null ? ` ±${liveAccuracyM} m` : ''}{liveFix && liveFix.speedKmh >= 6 ? ` · ${Math.round(liveFix.speedKmh)} km/h` : ''}
              </span>
            </div>
          </div>
        )}

        {/* Map tools — walk mode, and your trip when one is live */}
        <div className="absolute bottom-[15.5rem] right-3 z-[507] flex flex-col items-end gap-2 lg:bottom-6 lg:right-5">
          {controlsOpen && (
            <div className="flex flex-col items-end gap-2">
              {activeTrip && tripDest && (
                <button onClick={openNav} className="tap flex items-center gap-2 rounded-2xl border border-blue-400/60 bg-azure px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.14em] text-white shadow-xl backdrop-blur">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" fill="currentColor" stroke="none" /></svg>
                  Trip to {tripDest.name.split(' ')[0]} →
                </button>
              )}
              {!activeTrip && (
                <button
                  onClick={walkMode ? endWalk : startWalk}
                  aria-pressed={walkMode}
                  aria-label={walkMode ? 'End walking mode' : 'Start walking mode'}
                  className={`tap flex items-center gap-2 rounded-2xl border px-4 py-2.5 shadow-xl backdrop-blur ${walkMode ? 'border-ink/20 bg-ink text-paper' : 'border-ink/12 bg-cream/95 text-ink'}`}
                >
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="13" cy="4.5" r="1.5" fill="currentColor" stroke="none" /><path d="M13.5 8 10 20M10 11l-3 3M13.5 8l3 2.5 2.5.5M10 11l4.5-.5L17 14" /></svg>
                  <span className="text-[9px] font-extrabold uppercase tracking-[0.18em]">{walkMode ? 'End walk' : 'Walk'}</span>
                </button>
              )}
            </div>
          )}
          <button
            onClick={() => setControlsOpen((v) => !v)}
            aria-expanded={controlsOpen}
            aria-label={controlsOpen ? 'Hide map tools' : 'Show map tools'}
            title={controlsOpen ? 'Hide map tools' : 'Map tools'}
            className="tap grid h-12 w-12 place-items-center rounded-full border border-ink/12 bg-cream/95 text-ink shadow-xl backdrop-blur transition-transform hover:-translate-y-0.5"
          >
            {controlsOpen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6 6 18" /></svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden><path d="M4 8h10M18 8h2M4 16h4M12 16h8" /><circle cx="16" cy="8" r="2" /><circle cx="10" cy="16" r="2" /></svg>
            )}
          </button>
        </div>

        {/* Mobile bottom sheet — live finds from OpenStreetMap */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 z-[502] lg:hidden">
          <div className="pointer-events-auto mx-3 mb-3 overflow-hidden rounded-3xl border border-[#1A73E8]/25 bg-white/95 shadow-2xl backdrop-blur">
            <div className="flex items-center gap-2 border-b border-ink/8 px-4 py-2">
              <span aria-hidden className="text-[12px]">📡</span>
              <p className="min-w-0 flex-1 truncate text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#1A73E8]">{liveNote}</p>
            </div>
            <div className="max-h-40 overflow-y-auto no-scrollbar">
              {liveState === 'loading' && <p className="px-4 py-3 text-[11px] font-semibold text-ink-soft">Scanning OpenStreetMap around {usingDeviceLocation ? 'you' : refLabel.split(',')[0]}…</p>}
              {(liveState === 'error' || liveState === 'empty') && <p className="px-4 py-3 text-[11px] font-semibold leading-snug text-ink-soft">{liveNote}</p>}
              {topSpots.slice(0, 5).map((spot) => (
                <button key={spot.id} onClick={() => askAbout(spot)} className="flex w-full items-center gap-2.5 border-b border-ink/6 px-4 py-2.5 text-left last:border-b-0 active:bg-cream">
                  <span aria-hidden className="text-lg">{liveKindIcon(spot.kind)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[12px] font-bold leading-tight text-ink">{spot.name}</span>
                    <span className="block text-[8px] font-bold uppercase tracking-[0.14em] text-ink-soft">{liveKindLabel(spot.kind)} · {formatDistance(spot.km)} · {estimateDrive(spot.km)} drive</span>
                  </span>
                  <span className="shrink-0 rounded-full bg-[#1A73E8]/10 px-2 py-1 text-[8px] font-extrabold uppercase tracking-[0.12em] text-[#1A73E8]">Ask</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        <WalkCompanion />
      </div>
    </div>
  );
}
