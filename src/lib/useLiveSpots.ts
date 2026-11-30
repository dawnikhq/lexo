import { useEffect, useState } from 'react';
import { fetchLiveSpots, type LiveBBox, type LiveSpot } from './live';

export interface LiveSpotsState {
  spots: LiveSpot[];
  state: 'loading' | 'ready' | 'empty' | 'error';
  updatedAt: number | null;
}

/**
 * Shared live-OSM radar for anything that shows real-time spots near the
 * anchor. One fetch per anchor change; callers filter/sort as they see fit.
 * The world-poi Supabase service is tried first (see lib/live.ts), with a
 * public Overpass fallback and a 6h on-device cache — never static, never
 * hand-checked, always labelled unverified by the UI.
 */
export function useLiveSpots(anchor: { lat: number; lng: number }, radiusKm = 90, bbox: LiveBBox | null = null): LiveSpotsState {
  const bboxKey = bbox ? bbox.join(',') : '';
  const [spots, setSpots] = useState<LiveSpot[]>([]);
  const [state, setState] = useState<'loading' | 'ready' | 'empty' | 'error'>('loading');
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    setState('loading');
    fetchLiveSpots(anchor, { radiusKm, signal: ctl.signal, bbox })
      .then((list) => {
        if (ctl.signal.aborted) return;
        setSpots(list);
        setUpdatedAt(Date.now());
        setState(list.length ? 'ready' : 'empty');
      })
      .catch(() => { if (!ctl.signal.aborted) setState('error'); });
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [anchor.lat, anchor.lng, radiusKm, bboxKey]);

  return { spots, state, updatedAt };
}
