import { useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppContext';
import { GLOBAL_SUGGESTIONS, searchLocations } from '../lib/globalLocation';
import type { GlobalLocation } from '../types';

/**
 * The "everywhere" picker — type any country, state, city or natural area and
 * Lexo re-anchors around it. Online lookup via OpenStreetMap/Nominatim;
 * your exact movements still never leave the device.
 */
export default function LocationPicker({ onPicked, compact = false }: { onPicked?: (loc: GlobalLocation) => void; compact?: boolean }) {
  const { prefs, setPrefs, toast } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalLocation[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const q = query.trim();
    if (q.length < 3) {
      setResults([]);
      setBusy(false);
      setError(null);
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError(null);
    const t = window.setTimeout(() => {
      searchLocations(q, controller.signal)
        .then((r) => { if (!controller.signal.aborted) setResults(r); })
        .catch((err) => {
          if (controller.signal.aborted) return;
          setResults([]);
          setError(err instanceof TypeError ? 'I couldn’t reach the map service — check your connection and try again.' : 'That search stumbled. Try a different spelling or a bigger city.');
        })
        .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    }, 320);
    return () => {
      window.clearTimeout(t);
      controller.abort();
    };
  }, [query]);

  const select = (loc: GlobalLocation) => {
    setPrefs({ ...prefs, location: loc, locationUsed: 'search' });
    setQuery('');
    setResults([]);
    toast(`Looking around ${loc.label} 🧭`);
    onPicked?.(loc);
  };

  const showResults = query.trim().length >= 3;

  return (
    <div className={compact ? '' : 'mt-2'}>
      <label className="flex items-center gap-2 rounded-2xl border-2 border-ink/10 bg-paper px-4 py-3 focus-within:border-sage-600">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-ink-soft"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z" /><circle cx="12" cy="10" r="2.4" /></svg>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search any city, state, park or country…"
          aria-label="Search any city, state, park or country"
          className="w-full bg-transparent text-[13px] font-semibold text-sage-900 outline-none placeholder:text-ink/35"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
        {busy && <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-sage-700 border-t-transparent" aria-label="Searching" />}
      </label>

      {error && <p className="mt-1.5 px-1 text-[10.5px] font-bold leading-snug text-tangerine-deep">{error}</p>}

      {showResults ? (
        <ul className="mt-2 max-h-44 overflow-y-auto no-scrollbar rounded-2xl border border-ink/10 bg-cream p-1.5">
          {results.length === 0 && !busy && !error && (
            <li className="px-3 py-2 text-[11px] font-semibold text-ink-soft">Nothing came up for “{query.trim()}” — try the full city or country name.</li>
          )}
          {results.map((r) => (
            <li key={r.id}>
              <button onClick={() => select(r)} className="tap flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left hover:bg-sage-50">
                <span aria-hidden className="text-sm">📍</span>
                <span className="min-w-0">
                  <span className="block truncate text-[12px] font-extrabold text-sage-900">{r.label}</span>
                  <span className="block text-[9px] font-extrabold uppercase tracking-[0.14em] text-ink-soft/70">{r.lat.toFixed(2)}, {r.lng.toFixed(2)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {GLOBAL_SUGGESTIONS.map((s) => (
            <button key={s.id} onClick={() => select(s)} className="tap rounded-full border border-sage-300 bg-sage-50 px-3 py-1.5 text-[10.5px] font-bold text-sage-800 hover:border-tangerine">
              {s.label}
            </button>
          ))}
        </div>
      )}
      {!compact && <p className="mt-1.5 px-1 text-[9px] font-semibold leading-snug text-ink-soft/75">Search works online, powered by the open map · Lexo doesn’t upload your movements — only the place you choose to anchor around.</p>}
    </div>
  );
}
