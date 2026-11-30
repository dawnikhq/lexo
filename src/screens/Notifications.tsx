import { useMemo, useState } from 'react';
import { useApp } from '../state/AppContext';
import { rankPlaces, nudgeCopy } from '../lib/discovery';
import { fetchLiveSpots, liveOfflineLine, type LiveKind } from '../lib/live';
import Mascot from '../components/Mascot';
import { dismissPlace } from '../lib/storage';

function a_live(live: { name: string; kind: LiveKind; lat: number; lng: number }) {
  return (
    <a href={`https://www.google.com/maps/search/?api=1&query=${live.lat},${live.lng}`} target="_blank" rel="noreferrer" className="tap flex-1 rounded-xl bg-[#1A73E8] py-2.5 text-center text-[11px] font-extrabold uppercase tracking-wider text-white">Open in Maps ↗ · live</a>
  );
}

function isQuietNow(quietStart: string, quietEnd: string, now = new Date()): boolean {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const [sh, sm] = quietStart.split(':').map(Number);
  const [eh, em] = quietEnd.split(':').map(Number);
  const start = (sh || 0) * 60 + (sm || 0);
  const end = (eh || 0) * 60 + (em || 0);
  if (start === end) return false;
  return start < end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
}

function nudgesUsedToday(nudgesToday: string): number {
  const [date, count] = nudgesToday.split(':');
  return date === new Date().toISOString().slice(0, 10) ? Number(count) || 0 : 0;
}

export default function Notifications() {
  const app = useApp();
  const { prefs, setPrefs, refPoint, refLabel, profile, toast, closeOverlay, openOverlay, isLaunchCity } = app;
  const [preview, setPreview] = useState<{ placeId?: string; live?: { name: string; kind: LiveKind; lat: number; lng: number; wikipedia?: string }; text: string } | null>(null);
  const [liveBusy, setLiveBusy] = useState(false);
  const n = prefs.notifications;
  const usedToday = nudgesUsedToday(n.nudgesToday);
  const quietNow = isQuietNow(n.quietStart, n.quietEnd);

  const topPick = useMemo(() => {
    if (!isLaunchCity) return null;
    const r = rankPlaces(profile, prefs, refPoint, { limit: 6, includeAdventure: false }).find((p) => !prefs.dismissedIds.includes(p.id));
    return r ?? null;
  }, [profile, prefs, refPoint, isLaunchCity]);

  const setN = (patch: Partial<typeof n>) => setPrefs({ ...prefs, notifications: { ...n, ...patch } });

  const previewNudge = () => {
    if (!topPick) return;
    const text = nudgeCopy(topPick.name, topPick.km, Math.floor(Math.random() * 4));
    setPreview({ placeId: topPick.id, text });
    if (n.enabled && typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try { new Notification('Lexo', { body: text, icon: '/icon.svg' }); } catch { /* preview already visible in-app */ }
    }
  };

  const previewLiveNudge = () => {
    setLiveBusy(true);
    fetchLiveSpots(refPoint)
      .then((spots) => {
        const top = spots[0];
        if (top) {
          setPreview({ live: { name: top.name, kind: top.kind, lat: top.lat, lng: top.lng, wikipedia: top.wikipedia }, text: liveOfflineLine(top) });
        } else {
          toast('Nothing notable tagged nearby yet — OpenStreetMap is just quiet here.', '🌍');
        }
      })
      .catch(() => toast('Live radar unreachable — check your connection.', '📡'))
      .finally(() => setLiveBusy(false));
  };

  return (
    <div className="flex h-full flex-col bg-paper">
      <header className="flex shrink-0 items-center gap-3 border-b border-ink/10 bg-cream px-4 pb-3 pt-4">
        <button onClick={closeOverlay} aria-label="Close" className="tap grid h-10 w-10 place-items-center rounded-full border border-ink/10 bg-paper text-sage-900">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 5l-7 7 7 7" /></svg>
        </button>
        <div>
          <h1 className="font-display text-[21px] font-bold leading-none text-sage-900">Lexo’s nudges</h1>
          <p className="mt-1 text-[10px] font-extrabold uppercase tracking-[0.18em] text-ink-soft">Relevance over frequency — always</p>
        </div>
      </header>

      <main className="min-h-0 flex-1 overflow-y-auto no-scrollbar px-5 pb-8 pt-4 md:mx-auto md:w-full md:max-w-3xl">
        {/* Preview card */}
        {preview ? (
          <div className="anim-fade-up overflow-hidden rounded-3xl border border-sage-300 bg-sage-50 card-shadow">
            <div className="flex items-start gap-3 p-4">
              <Mascot mood="curious" size={52} className="shrink-0" />
              <div className="min-w-0">
                <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-tangerine-deep">{preview.live ? '📡 Live radar · unverified' : 'A thoughtful tap on the shoulder'}</p>
                <p className="mt-1 text-[13px] font-semibold leading-snug text-sage-900">{preview.text}</p>
              </div>
            </div>
            <div className="flex gap-2 border-t border-sage-200 p-3">
              {preview.live ? (
                a_live(preview.live)
              ) : (
                <button onClick={() => { closeOverlay(); openOverlay({ kind: 'place', id: preview.placeId! }); }} className="tap flex-1 rounded-xl bg-sage-800 py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-honey">Show me</button>
              )}
              <button onClick={() => { if (preview?.placeId) { const ids = dismissPlace(preview.placeId); setPrefs({ ...prefs, dismissedIds: ids }); } setPreview(null); toast('Fair enough — I’ll keep looking', '🤝'); }} className="tap flex-1 rounded-xl border border-sage-300 bg-cream py-2.5 text-[11px] font-extrabold uppercase tracking-wider text-sage-800">Not for me</button>
            </div>
          </div>
        ) : (
          !isLaunchCity ? (
            <div className="rounded-3xl border border-apricot/45 bg-apricot-soft/25 p-4 text-center">
              <span className="text-3xl" aria-hidden>🌍</span>
              <p className="mt-2 font-display text-lg font-bold text-sage-900">No nudges until one is hand-checked nearby.</p>
              <p className="mt-1 text-[12px] font-semibold leading-relaxed text-ink-soft">You’re anchored around {refLabel}. Lexo won’t invent a “place nearby” it hasn’t hand-checked. Anchor near any hand-checked place — or let the live radar tap you on the shoulder with something real from OpenStreetMap.</p>
              <button onClick={previewLiveNudge} disabled={liveBusy} className="tap mt-3 inline-flex items-center gap-2 rounded-2xl border border-[#1A73E8]/40 bg-white/70 px-4 py-2.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#1A73E8] disabled:opacity-60">
                {liveBusy ? 'Scanning OpenStreetMap…' : '📡 Preview a live nudge — unverified'}
              </button>
            </div>
          ) : (
            <button onClick={previewNudge} className="tap flex w-full items-center gap-3 rounded-3xl border-2 border-dashed border-sage-400 bg-sage-50 p-4 text-left">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-sage-800 text-xl text-honey">🔔</span>
              <span>
                <span className="block text-[13px] font-extrabold text-sage-900">Preview a nudge</span>
                <span className="block text-[10.5px] font-semibold text-ink-soft">See what a thoughtful tap-on-the-shoulder feels like</span>
              </span>
            </button>
          )
        )}

        {/* Master switch */}
        <div className="mt-5 flex items-center justify-between gap-4 rounded-3xl border border-ink/10 bg-cream p-4">
          <div>
            <p className="text-[14px] font-extrabold text-sage-900">Let Lexo nudge me</p>
            <p className="mt-0.5 text-[11px] font-semibold leading-snug text-ink-soft">When something genuinely good is nearby — and only then. {n.enabled ? `${n.frequency === 'good-stuff' ? `Max 2 a day · ${usedToday}/2 used today` : 'A few a week'}` : 'Currently muted — no nudges at all.'}</p>
          </div>
          <Switch on={n.enabled} onChange={(v) => setN({ enabled: v })} label="Enable nudges" />
        </div>

        {/* Frequency */}
        <fieldset className="mt-4">
          <legend className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-ink-soft">How often is too often?</legend>
          <div className="mt-2 space-y-2">
            {([
              { id: 'good-stuff', title: 'Just the good stuff', body: 'At most 2 nudges a day — reserved for the genuinely lovely.' },
              { id: 'sparingly', title: 'Sparingly', body: 'A few a week. For when I’m feeling particularly quiet.' },
            ] as const).map((o) => (
              <button
                key={o.id}
                onClick={() => setN({ frequency: o.id })}
                role="radio"
                aria-checked={n.frequency === o.id}
                className={`tap flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left ${n.frequency === o.id ? 'border-sage-700 bg-sage-100' : 'border-ink/10 bg-cream'}`}
              >
                <span aria-hidden className="text-lg">{o.id === 'good-stuff' ? '✨' : '🌒'}</span>
                <span>
                  <span className="block text-[12.5px] font-extrabold text-sage-900">{o.title}</span>
                  <span className="block text-[10.5px] font-semibold text-ink-soft">{o.body}</span>
                </span>
              </button>
            ))}
          </div>
        </fieldset>

        {/* Quiet hours */}
        <div className="mt-4 rounded-3xl border border-ink/10 bg-cream p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[13px] font-extrabold text-sage-900">Quiet hours</p>
              <p className="mt-0.5 text-[11px] font-semibold leading-snug text-ink-soft">No nudges while you should be sleeping{quietNow ? ' — quiet hours are active right now' : ''}.</p>
            </div>
            <span aria-hidden className="text-xl">😴</span>
          </div>
          <div className="mt-3 flex items-center gap-3">
            <label className="flex-1">
              <span className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">From</span>
              <input type="time" value={n.quietStart} onChange={(e) => setN({ quietStart: e.target.value })} className="mt-1 w-full rounded-xl border-2 border-ink/10 bg-paper px-3 py-2.5 text-[13px] font-bold text-sage-900" />
            </label>
            <span className="mt-4 font-bold text-ink-soft">→</span>
            <label className="flex-1">
              <span className="text-[9px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Until</span>
              <input type="time" value={n.quietEnd} onChange={(e) => setN({ quietEnd: e.target.value })} className="mt-1 w-full rounded-xl border-2 border-ink/10 bg-paper px-3 py-2.5 text-[13px] font-bold text-sage-900" />
            </label>
          </div>
        </div>

        {/* Driving mode */}
        <div className="mt-4 flex items-center justify-between gap-4 rounded-3xl border border-tangerine/40 bg-apricot-soft/20 p-4">
          <div>
            <p className="text-[13px] font-extrabold text-sage-900">🚗 Driving mode</p>
            <p className="mt-0.5 text-[11px] font-semibold leading-snug text-ink-soft">When you’re behind the wheel, Lexo keeps everything to short spoken-friendly answers. No reading screens, no taps, no exceptions.</p>
          </div>
          <Switch on={n.drivingMode} onChange={(v) => setN({ drivingMode: v })} label="Driving mode" />
        </div>

        {/* Transparency */}
        <div className="mt-4 rounded-3xl bg-sage-950 p-4 text-honey/90">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.22em] text-apricot-soft">How Lexo chooses</p>
          <ul className="mt-2 space-y-1.5 text-[11px] font-semibold leading-snug">
            <li>◆ Nudges are ranked on <span className="text-honey">your interests, your distance, and the moment</span> — never a generic radius ping.</li>
            <li>◆ One genuinely good nudge beats ten ignorable ones. Always.</li>
            <li>◆ I respect your quiet hours, your frequency choice, and your right to ignore me.</li>
            <li>◆ If you dismiss something, I learn from it — your “not for me” shapes every future pick.</li>
          </ul>
        </div>
      </main>
    </div>
  );
}

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => onChange(!on)}
      className={`relative h-8 w-14 shrink-0 rounded-full transition-colors ${on ? 'bg-sage-700' : 'bg-ink/15'}`}
    >
      <span className={`absolute top-1 h-6 w-6 rounded-full bg-cream shadow transition-all ${on ? 'left-7' : 'left-1'}`} />
    </button>
  );
}
