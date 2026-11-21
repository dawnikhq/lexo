import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { AREAS } from '../data/places';
import { nearestCuratedPlace } from '../lib/globalLocation';
import LocationPicker from './LocationPicker';

export default function LocationSheet({ onClose }: { onClose: () => void }) {
  const { prefs, setPrefs, usingDeviceLocation, areaId, toast, refPoint } = useApp();
  const [busy, setBusy] = useState(false);
  const selected = prefs.locationUsed === 'search' ? prefs.location : null;

  const useDevice = () => {
    if (!navigator.geolocation) {
      toast('This browser can’t share your location — pick anywhere instead', '📍');
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setPrefs({
          ...prefs,
          locationUsed: 'device',
          deviceCoords: { lat: pos.coords.latitude, lng: pos.coords.longitude },
        });
        setBusy(false);
        toast('Using your actual location — it never leaves this device', '📍');
        onClose();
      },
      () => {
        setBusy(false);
        toast('Permission declined — pick anywhere instead, no drama', '📍');
      },
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 },
    );
  };

  const anchorNearestCurated = () => {
    const n = nearestCuratedPlace(refPoint);
    setPrefs({ ...prefs, locationUsed: 'search', location: { id: n.place.id, label: `${n.place.name} (hand-checked)`, country: n.place.area, lat: n.place.lat, lng: n.place.lng, source: 'search' } });
    toast('Anchored to the nearest hand-checked place 🧭');
    onClose();
  };

  return (
    <div className="absolute inset-0 z-40 flex flex-col justify-end" role="dialog" aria-modal="true" aria-label="Change where Lexo is looking">
      <button className="absolute inset-0 bg-sage-950/55 backdrop-blur-[2px]" onClick={onClose} aria-label="Close" />
      <div className="anim-slide-up relative max-h-[86%] overflow-hidden rounded-t-[2rem] bg-cream pb-8 pt-3">
        <div className="mx-auto h-1.5 w-12 rounded-full bg-ink/15" />
        <h2 className="mt-3 px-6 font-display text-xl font-bold text-sage-900">Where in the world are we looking?</h2>
        <p className="mt-1 px-6 text-xs font-semibold text-ink-soft">
          Lexo is a more human way to experience the world. Anchor it anywhere — your precise location still stays on this device, always.
        </p>

        <button
          onClick={useDevice}
          disabled={busy}
          className="tap mx-4 mt-4 flex w-[calc(100%-2rem)] items-center gap-3 rounded-2xl border-2 border-sage-700 bg-sage-50 px-4 py-3 text-left"
        >
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-sage-800 text-lg text-honey">🎯</span>
          <span className="min-w-0">
            <span className="block text-sm font-extrabold text-sage-900">{busy ? 'Asking your browser…' : 'Use my current location'}</span>
            <span className="block text-[11px] font-semibold text-ink-soft">Works anywhere on Earth · never uploaded</span>
          </span>
        </button>

        <div className="mt-4 max-h-[46vh] overflow-y-auto px-4 no-scrollbar">
          <p className="px-2 pb-1.5 pt-1 text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Anywhere on Earth</p>
          <div className="rounded-2xl border border-ink/10 bg-paper p-3">
            <LocationPicker compact onPicked={onClose} />
          </div>

          {selected && (
            <div className="mt-3 flex items-center justify-between gap-3 rounded-2xl border border-tangerine/40 bg-apricot-soft/20 px-4 py-2.5">
              <div className="min-w-0">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-tangerine-deep">Currently anchored</p>
                <p className="truncate text-[12px] font-extrabold text-sage-900">{selected.label}</p>
              </div>
              <button onClick={anchorNearestCurated} className="tap shrink-0 rounded-xl border border-sage-800 bg-cream px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-sage-900">Nearest gem</button>
            </div>
          )}

          <p className="px-2 pb-1.5 pt-4 text-[10px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Quick anchors — anywhere on Earth</p>
          <div className="grid grid-cols-2 gap-2 pb-2">
            {AREAS.map((a) => {
              const active = !usingDeviceLocation && !selected && areaId === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => {
                    setPrefs({ ...prefs, areaId: a.id, locationUsed: 'area', location: null });
                    toast(`Looking around ${a.label} 🧭`);
                    onClose();
                  }}
                  aria-pressed={active}
                  className={`tap rounded-2xl border px-3 py-2.5 text-left text-[12px] font-bold leading-tight ${
                    active ? 'border-tangerine bg-apricot-soft/30 text-tangerine-deep' : 'border-ink/10 bg-paper text-sage-900'
                  }`}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>
        <p className="px-6 text-[10px] font-semibold leading-relaxed text-ink-soft/80">
          The hand-checked guide roams with you — Machu Picchu to Moraine Lake. Wherever you anchor, Lexo never invents “hidden gems” it hasn’t stood in front of.
        </p>
      </div>
    </div>
  );
}
