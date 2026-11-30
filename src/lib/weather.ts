// Live weather — Open-Meteo (free, key-less, CORS-open). Anchored to the
// user's location on Earth, labelled live, never faked: any failure returns
// null and the UI simply stays silent.

export interface CurrentWeather {
  tempC: number;
  feelsC: number;
  humidity: number;
  windKph: number;
  code: number; // WMO weather code
  isDay: boolean;
  minC: number | null;
  maxC: number | null;
  /** US AQI for PM2.5 from Open-Meteo's air-quality endpoint — null when unavailable. */
  aqi: number | null;
  /** Today's max UV index — null when unavailable. */
  uvMax: number | null;
}

const CACHE_KEY = 'lexo.weather.v1';
const TTL_MS = 10 * 60 * 1000;
const cellKey = (p: { lat: number; lng: number }) => `${p.lat.toFixed(1)},${p.lng.toFixed(1)}`;

interface CacheEntry { ts: number; data: CurrentWeather }
type CacheShape = Record<string, CacheEntry>;

const readCache = (): CacheShape => {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}') as CacheShape; } catch { return {}; }
};
const writeCache = (c: CacheShape) => {
  try {
    const keep = Object.entries(c).sort((a, b) => b[1].ts - a[1].ts).slice(0, 8);
    localStorage.setItem(CACHE_KEY, JSON.stringify(Object.fromEntries(keep)));
  } catch { /* optional cache */ }
};

interface OpenMeteoResponse {
  current?: {
    temperature_2m?: number;
    apparent_temperature?: number;
    relative_humidity_2m?: number;
    weather_code?: number;
    wind_speed_10m?: number;
    is_day?: number;
  };
  daily?: {
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
  };
}

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);

/** Air quality — Open-Meteo's air-quality endpoint. Never blocks the main reading. */
async function fetchAqi(anchor: { lat: number; lng: number }, signal?: AbortSignal): Promise<number | null> {
  const url = new URL('https://air-quality-api.open-meteo.com/v1/air-quality');
  url.searchParams.set('latitude', String(Number(anchor.lat.toFixed(3))));
  url.searchParams.set('longitude', String(Number(anchor.lng.toFixed(3))));
  url.searchParams.set('current', 'us_aqi');
  const res = await fetch(url.toString(), { signal });
  if (!res.ok) return null;
  const json = (await res.json()) as { current?: { us_aqi?: number } };
  return num(json.current?.us_aqi);
}

/** Short honest label for a US AQI reading. */
export function aqiLabel(aqi: number): string {
  if (aqi <= 50) return 'good';
  if (aqi <= 100) return 'moderate';
  if (aqi <= 150) return 'sensitive';
  if (aqi <= 200) return 'unhealthy';
  return 'hazardous';
}

export async function fetchCurrentWeather(anchor: { lat: number; lng: number }, signal?: AbortSignal): Promise<CurrentWeather | null> {
  const cache = readCache();
  const hit = cache[cellKey(anchor)];
  if (hit && Date.now() - hit.ts < TTL_MS) return hit.data;
  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(Number(anchor.lat.toFixed(3))));
    url.searchParams.set('longitude', String(Number(anchor.lng.toFixed(3))));
    url.searchParams.set('current', 'temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,is_day');
    url.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,uv_index_max');
    url.searchParams.set('timezone', 'auto');
    url.searchParams.set('forecast_days', '1');
    const res = await fetch(url.toString(), { signal });
    if (!res.ok) return null;
    const json = (await res.json()) as OpenMeteoResponse;
    const c = json.current;
    const tempC = num(c?.temperature_2m);
    const code = num(c?.weather_code);
    if (tempC == null || code == null) return null;
    const data: CurrentWeather = {
      tempC,
      feelsC: num(c?.apparent_temperature) ?? tempC,
      humidity: num(c?.relative_humidity_2m) ?? 0,
      windKph: num(c?.wind_speed_10m) ?? 0,
      code,
      isDay: c?.is_day !== 0,
      minC: num(json.daily?.temperature_2m_min?.[0]),
      maxC: num(json.daily?.temperature_2m_max?.[0]),
      aqi: await fetchAqi(anchor, signal).catch(() => null),
      uvMax: num((json.daily as { uv_index_max?: number[] } | undefined)?.uv_index_max?.[0]),
    };
    cache[cellKey(anchor)] = { ts: Date.now(), data };
    writeCache(cache);
    return data;
  } catch {
    return hit?.data ?? null;
  }
}

export function weatherSummary(code: number): { label: string; icon: string } {
  if (code === 0) return { label: 'Clear sky', icon: '☀️' };
  if (code === 1) return { label: 'Mainly clear', icon: '🌤️' };
  if (code === 2) return { label: 'Partly cloudy', icon: '⛅' };
  if (code === 3) return { label: 'Overcast', icon: '☁️' };
  if (code === 45 || code === 48) return { label: 'Foggy', icon: '🌫️' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: '🌦️' };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return { label: 'Rain', icon: '🌧️' };
  if (code >= 71 && code <= 77) return { label: 'Snow', icon: '❄️' };
  if (code >= 95) return { label: 'Thunderstorm', icon: '⛈️' };
  return { label: 'Changeable', icon: '🌡️' };
}

