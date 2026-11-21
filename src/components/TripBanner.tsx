import { useEffect, useMemo, useRef } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';
import { haversineKm } from '../lib/geo';

/**
 * Persistent in-trip strip — like the top bar of a nav app. Shows live
 * distance, ETA, progress, and arrival state while a trip is active.
 * Never re-routes: the driver decides, always.
 */
export default function TripBanner() {
  const app = useApp();
  const { activeTrip, tripFix, refPoint, endTrip, openOverlay, openChat, toast, prefs, setPrefs, openCopilot, unreadCopilot, openNav } = app;
  const arrivedToastRef = useRef(false);
  const drivingToastRef = useRef(0);

  const dest = activeTrip ? PLACE_MAP[activeTrip.destId] : null;
  const origin = activeTrip && (activeTrip.startLat !== 0 || activeTrip.startLng !== 0)
    ? { lat: activeTrip.startLat, lng: activeTrip.startLng }
    : null;

  const pos = tripFix ?? refPoint;
  const remainingKm = dest && pos ? haversineKm(pos, dest) : null;
  const totalKm = dest && origin ? haversineKm(origin, dest) : null;
  const arrived = remainingKm != null && remainingKm < 0.2;

  const etaMinutes = useMemo(() => {
    if (activeTrip && remainingKm != null) {
      if (tripFix && tripFix.speedKmh > 12) return Math.max(1, Math.round((remainingKm / tripFix.speedKmh) * 60));
      return Math.max(1, Math.round(remainingKm * 2.4 + 4)); // urban-density padding
    }
    return activeTrip?.etaMinutes ?? 0;
  }, [activeTrip, remainingKm, tripFix]);

  const progress = useMemo(() => {
    if (remainingKm == null || !totalKm || totalKm < 0.3) return null;
    return Math.min(1, Math.max(0, 1 - remainingKm / totalKm));
  }, [remainingKm, totalKm]);

  // Arrival: celebrate once, suggest a field note.
  useEffect(() => {
    if (arrived && !arrivedToastRef.current) {
      arrivedToastRef.current = true;
      toast('You’ve arrived — leave a field note while it’s fresh?', '📍');
    }
    if (!arrived) arrivedToastRef.current = false;
  }, [arrived, toast]);

  // Driving detection: sustained >25 km/h → keep answers short automatically.
  useEffect(() => {
    if (!tripFix || !activeTrip) return;
    if (tripFix.speedKmh > 25) {
      drivingToastRef.current += 1;
      if (drivingToastRef.current === 2 && !prefs.notifications.drivingMode) {
        setPrefs({ ...prefs, notifications: { ...prefs.notifications, drivingMode: true } });
        toast('Looks like you’re driving — I’ll keep it short.', '🚗');
      }
    } else {
      drivingToastRef.current = 0;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tripFix?.ts]);

  if (!activeTrip || !dest) return null;

  const near = (n: number) => (n < 10 ? n.toFixed(1) : String(Math.round(n)));

  if (arrived) {
    return (
      <div className="relative z-20 flex shrink-0 items-center gap-3 border-b border-apricot/40 bg-tangerine px-4 py-2.5 text-sage-950">
        <span aria-hidden className="text-xl">📍</span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-[12px] font-extrabold leading-tight">You’ve arrived — {dest.name}</p>
          <p className="text-[9.5px] font-bold uppercase tracking-[0.14em] text-sage-900/80">How was it? Others will want to know.</p>
        </div>
        <button onClick={() => { endTrip(); openOverlay({ kind: 'fieldnote', placeId: dest.id }); }} className="tap shrink-0 rounded-xl bg-sage-950 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-honey">Leave a note</button>
        <button onClick={endTrip} className="tap shrink-0 px-2 py-2 text-[10px] font-extrabold uppercase tracking-wider text-sage-900">Done</button>
      </div>
    );
  }

  return (
    <div className="relative z-20 shrink-0 border-b border-ink/10 bg-sage-950 px-4 py-2 text-honey">
      <div className="flex items-center gap-3">
        <button onClick={openNav} className="tap flex min-w-0 flex-1 items-center gap-3 text-left" aria-label="Open the navigation map">
          <span aria-hidden className="relative grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-sage-800">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-apricot-soft"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[11.5px] font-extrabold leading-tight">En route to {dest.name}</span>
            <span className="block text-[9.5px] font-bold text-honey/70">
              {remainingKm != null ? `${near(remainingKm)} km to go · ≈${etaMinutes} min by road` : `≈${activeTrip.etaMinutes} min by road`}
              {tripFix ? ` · tap for map` : ' · waiting for GPS…'}
            </span>
          </span>
        </button>
        <button onClick={openCopilot} aria-label="Open Lexo co-pilot" className="tap relative shrink-0 rounded-xl border border-apricot-soft/50 bg-sage-800 px-2.5 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-apricot-soft">
          Co-pilot
          {unreadCopilot > 0 && <span className="absolute -right-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-tangerine text-[9px] font-black text-sage-950">{unreadCopilot}</span>}
        </button>
        <button onClick={() => openChat(null)} aria-label="Ask Lexo while driving" className="tap shrink-0 rounded-xl border border-honey/25 px-2.5 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-honey">Ask</button>
        <button onClick={() => { endTrip(); toast('Trip ended — safe travels.', '👋'); }} className="tap shrink-0 rounded-xl bg-tangerine px-3 py-2 text-[9.5px] font-extrabold uppercase tracking-wider text-sage-950">End</button>
      </div>
      {/* Progress */}
      <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-honey/15" role="progressbar" aria-valuenow={progress != null ? Math.round(progress * 100) : undefined} aria-valuemin={0} aria-valuemax={100} aria-label="Trip progress">
        {progress != null
          ? <div className="h-full rounded-full bg-tangerine transition-all duration-700" style={{ width: `${progress * 100}%` }} />
          : <div className="skeleton h-full w-1/3 rounded-full" />}
      </div>
    </div>
  );
}
