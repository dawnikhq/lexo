/**
 * Stories nearby — live from Wikipedia.
 *
 * Wikipedia's GeoSearch returns articles with coordinates near any point on
 * Earth. It is key-less, CORS-open, and the best free "what's the story here?"
 * signal in existence. Like everything live in Lexo, results are unverified:
 * the article is real, its relevance to your itinerary is not hand-checked.
 */

export interface NearbyStory {
  readonly title: string;
  readonly pageId: number;
  readonly url: string;
  readonly lat: number;
  readonly lng: number;
  /** Live distance from the anchor, in km */
  readonly km: number;
}

import { haversineKm } from './geo';

interface GeosearchPage {
  readonly pageid: number;
  readonly title: string;
  readonly lat?: number;
  readonly lon?: number;
}

export async function fetchNearbyStories(
  anchor: { readonly lat: number; readonly lng: number },
  { radiusKm = 10, count = 6, signal }: { radiusKm?: number; count?: number; signal?: AbortSignal } = {},
): Promise<NearbyStory[]> {
  const radius = Math.min(Math.round(radiusKm * 1000), 10_000); // geosearch max is 10 km
  const url =
    `https://en.wikipedia.org/w/api.php?action=query&generator=geosearch` +
    `&ggscoord=${anchor.lat}%7C${anchor.lng}&ggsradius=${radius}&ggslimit=${Math.min(count * 2, 20)}` +
    `&prop=coordinates&format=json&origin=*`;

  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Wikipedia GeoSearch failed: ${res.status}`);
  const json = (await res.json()) as { query?: { pages?: Record<string, GeosearchPage> } };
  const pages = Object.values(json.query?.pages ?? {});
  return pages
    .filter((p) => typeof p.lat === 'number' && typeof p.lon === 'number')
    .map((p) => ({
      title: p.title,
      pageId: p.pageid,
      url: `https://en.wikipedia.org/?curid=${p.pageid}`,
      lat: p.lat as number,
      lng: p.lon as number,
      km: haversineKm({ lat: anchor.lat, lng: anchor.lng }, { lat: p.lat as number, lng: p.lon as number }),
    }))
    .sort((a, b) => a.km - b.km)
    .slice(0, count);
}
