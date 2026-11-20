import { useState } from 'react';
import { useApp } from '../state/AppContext';
import { PLACE_MAP } from '../data/places';

const pad = (n: number) => String(n).padStart(2, '0');

function formatGCal(date: Date): string {
  const fmt = (d: Date) => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
  const end = new Date(date.getTime() + 2 * 3600 * 1000);
  return `${fmt(date)}/${fmt(end)}`;
}

function gcalUrl(placeId: string, at: number, note?: string): string {
  const place = PLACE_MAP[placeId];
  const text = encodeURIComponent(`Visit ${place?.name ?? 'a place'} — planned with Lexo`);
  const details = encodeURIComponent(`${note ? note + '\n\n' : ''}${place ? `${place.why}\n\n${place.area}` : ''}\nPlanned with Lexo`);
  const dates = formatGCal(new Date(at));
  const location = encodeURIComponent(place ? `${place.name}, ${place.area}` : '');
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${text}&details=${details}&dates=${dates}&location=${location}`;
}

/** Quick-schedule a visit to a place — tonight, tomorrow, this weekend, or a chosen time. */
export default function ScheduleVisit({ placeId, compact = false }: { placeId: string; compact?: boolean }) {
  const app = useApp();
  const { scheduleVisit, toast } = app;
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');
  const [lastScheduled, setLastScheduled] = useState<{ id: string; at: number } | null>(null);

  const options: { label: string; at: () => number }[] = [
    {
      label: 'This evening',
      at: () => { const d = new Date(); d.setHours(18, 30, 0, 0); if (d.getTime() < Date.now()) d.setDate(d.getDate() + 1); return d.getTime(); },
    },
    {
      label: 'Tomorrow morning',
      at: () => { const d = new Date(); d.setDate(d.getDate() + 1); d.setHours(9, 30, 0, 0); return d.getTime(); },
    },
    {
      label: 'This weekend',
      at: () => { const d = new Date(); const add = (6 - d.getDay() + 7) % 7 || 7; d.setDate(d.getDate() + add); d.setHours(11, 0, 0, 0); return d.getTime(); },
    },
  ];

  const pick = (at: number) => {
    const visit = scheduleVisit(placeId, at);
    setLastScheduled({ id: visit.id, at });
    setOpen(false);
    setCustom('');
    toast('Locked in — I’ll remind you when the time comes', '📅');
  };

  if (lastScheduled) {
    const d = new Date(lastScheduled.at);
    return (
      <div className="rounded-2xl border border-sage-300 bg-sage-50 p-3">
        <p className="text-[11px] font-extrabold text-sage-800">Visit scheduled for {d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })} · {d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}</p>
        <div className="mt-1.5 flex gap-2">
          <a href={gcalUrl(placeId, lastScheduled.at)} target="_blank" rel="noopener noreferrer" className="tap rounded-xl bg-sage-800 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-honey">Add to Google Calendar</a>
          <button onClick={() => setLastScheduled(null)} className="tap rounded-xl border border-sage-400 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-sage-800">Undo</button>
        </div>
      </div>
    );
  }

  return (
    <div className={compact ? '' : 'w-full'}>
      {!open ? (
        <button onClick={() => setOpen(true)} className="tap flex h-full w-full items-center justify-center gap-2 rounded-2xl border-2 border-sage-800 px-3 py-3.5 font-display text-[12px] font-bold text-sage-900">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M8 3v4M16 3v4M3 10h18" /></svg>
          Schedule
        </button>
      ) : (
        <div className="w-full rounded-2xl border-2 border-sage-800 bg-cream p-3">
          <p className="text-[9px] font-extrabold uppercase tracking-[0.2em] text-sage-800">When?</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {options.map((o) => (
              <button key={o.label} onClick={() => pick(o.at())} className="tap rounded-xl bg-sage-100 px-3 py-2 text-[10.5px] font-extrabold text-sage-900">{o.label}</button>
            ))}
          </div>
          <div className="mt-2 flex items-center gap-2">
            <input
              type="datetime-local"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              aria-label="Pick a date and time"
              className="w-full rounded-xl border-2 border-ink/10 bg-paper px-3 py-2 text-[12px] font-semibold focus:border-sage-600"
            />
            <button
              onClick={() => { const t = new Date(custom).getTime(); if (!Number.isNaN(t)) pick(t); }}
              disabled={!custom}
              className="tap shrink-0 rounded-xl bg-tangerine px-4 py-2 text-[10.5px] font-extrabold uppercase tracking-wider text-sage-950 disabled:opacity-40"
            >
              Set
            </button>
          </div>
          <button onClick={() => setOpen(false)} className="tap mt-2 w-full py-1 text-center text-[9.5px] font-bold text-ink-soft underline underline-offset-4">Not now</button>
        </div>
      )}
    </div>
  );
}
