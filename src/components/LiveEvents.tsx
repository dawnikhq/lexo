import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { fetchNearbyEvents, eventsConfigured, type LiveEvent } from '../lib/events';

/**
 * Happening near you — real events from Ticketmaster Discovery. Renders
 * NOTHING unless VITE_TICKETMASTER_API_KEY is set and the API answers with
 * actual events: no key, no inventions.
 */
export default function LiveEvents() {
  const { refPoint, refLabel } = useApp();
  const [events, setEvents] = useState<LiveEvent[]>([]);

  useEffect(() => {
    if (!eventsConfigured) return;
    const ctl = new AbortController();
    fetchNearbyEvents(refPoint, ctl.signal).then(setEvents);
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refPoint.lat, refPoint.lng]);

  if (!eventsConfigured || events.length === 0) return null;
  const city = refLabel.split(',')[0];

  return (
    <section className="mt-5 px-4" aria-label="Events happening near you">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[17px] font-extrabold leading-tight text-ink">Happening around {city}</h2>
          <span className="rounded-full border border-ink/10 bg-cream px-3 py-1 text-[7px] font-extrabold uppercase tracking-[0.16em] text-ink-soft">Live · Ticketmaster</span>
        </div>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1 no-scrollbar">
          {events.map((e) => (
            <a key={e.id} href={e.url} target="_blank" rel="noreferrer" className="tap w-48 shrink-0 rounded-2xl border border-ink/8 bg-cream p-3">
              <p className="text-[8px] font-extrabold uppercase tracking-[0.16em] text-tangerine-deep">{new Date(`${e.dateLabel}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}</p>
              <p className="mt-1 line-clamp-2 font-display text-[13px] font-bold leading-snug text-ink">{e.name}</p>
              {(e.venue || e.city) && <p className="mt-1 line-clamp-1 text-[9px] font-semibold text-ink-soft">{[e.venue, e.city].filter(Boolean).join(' · ')}</p>}
              <p className="mt-1 text-[8px] font-extrabold uppercase tracking-[0.14em] text-[#1A73E8]">Tickets ↗</p>
            </a>
          ))}
        </div>
        <p className="mt-1 text-[7px] font-semibold uppercase tracking-[0.16em] text-ink-soft/70">Real listings via Ticketmaster · times &amp; prices on their site · Lexo never sells or invents tickets</p>
      </div>
    </section>
  );
}
