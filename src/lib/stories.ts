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

export interface StorySummary {
  readonly title: string;
  readonly description: string | null;
  readonly extract: string | null;
  readonly thumbnail: string | null;
  readonly url: string;
}

const summaryCache = new Map<string, StorySummary>();

/** Wikipedia REST summary for a story card — real extract + thumbnail, key-less. */
export async function fetchStorySummary(title: string, signal?: AbortSignal): Promise<StorySummary | null> {
  const key = title.trim();
  const hit = summaryCache.get(key);
  if (hit) return hit;
  try {
    const url = `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(key.replace(/ /g, '_'))}`;
    const res = await fetch(url, { signal, headers: { accept: 'application/json' } });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      title?: string;
      description?: string;
      extract?: string;
      thumbnail?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    };
    const summary: StorySummary = {
      title: json.title ?? key,
      description: json.description?.trim() || null,
      extract: json.extract?.trim() ? (json.extract.trim().length > 220 ? `${json.extract.trim().slice(0, 217)}…` : json.extract.trim()) : null,
      thumbnail: json.thumbnail?.source && /^https?:\/\//.test(json.thumbnail.source) ? json.thumbnail.source : null,
      url: json.content_urls?.desktop?.page ?? `https://en.wikipedia.org/wiki/${encodeURIComponent(key.replace(/ /g, '_'))}`,
    };
    summaryCache.set(key, summary);
    return summary;
  } catch {
    return null;
  }
}
