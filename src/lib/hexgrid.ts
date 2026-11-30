// Uber H3 hexagonal coverage grid — the geometry behind Lexo's "live radar".
// Apache-2.0 © Uber Technologies (h3-js). Computed fully on-device: no
// network, no tokens, nothing about the user's position leaves the phone.
// Only rendered when the H3 toggle is on; costs zero when it's off.

import { polygonToCells, cellToBoundary } from 'h3-js';
import type { Feature, FeatureCollection, Polygon } from 'geojson';
import { destinationPoint, type LatLng } from './geo';

/** ~5 km² cells — city-scale grain; renders fast and reads as "coverage". */
export const H3_RES = 7;
const RING_SEGMENTS = 32;

export interface HexGrid {
  geojson: FeatureCollection<Polygon>;
  cellCount: number;
  resolution: number;
}

/**
 * Cells covering a radius around the anchor, clipped to a great-circle circle.
 * GeoJSON is emitted in [lng, lat] order (maplibre convention); h3-js expects
 * [lat, lng] unless told otherwise, so the isGeoJson flag is used throughout.
 */
export function buildHexGrid(center: LatLng, radiusKm = 90): HexGrid {
  const ring: [number, number][] = [];
  for (let i = 0; i < RING_SEGMENTS; i++) {
    const p = destinationPoint(center, (i / RING_SEGMENTS) * 360, radiusKm * 1000);
    ring.push([p.lng, p.lat]);
  }
  ring.push(ring[0]);

  const cells = polygonToCells(ring, H3_RES, true);
  const features: Feature<Polygon>[] = cells.map((cell) => {
    const boundary = cellToBoundary(cell, true) as [number, number][];
    const ring2 = [...boundary];
    const first = ring2[0];
    const last = ring2[ring2.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) ring2.push([...first]);
    return {
      type: 'Feature',
      properties: { h3: cell },
      geometry: { type: 'Polygon', coordinates: [ring2] },
    };
  });

  return {
    geojson: { type: 'FeatureCollection', features },
    cellCount: cells.length,
    resolution: H3_RES,
  };
}
