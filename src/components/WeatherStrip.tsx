import { useEffect, useState } from 'react';
import { useApp } from '../state/AppContext';
import { fetchCurrentWeather, weatherSummary, aqiLabel, type CurrentWeather } from '../lib/weather';

/**
 * Live conditions at the anchor — Open-Meteo, key-less, labelled live.
 * Deliberately one line and never blocking: if the service is unreachable
 * the strip renders nothing at all.
 */
export default function WeatherStrip() {
  const { refPoint, refLabel } = useApp();
  const [wx, setWx] = useState<CurrentWeather | null>(null);

  useEffect(() => {
    const ctl = new AbortController();
    setWx(null);
    fetchCurrentWeather(refPoint, ctl.signal).then((d) => setWx(d));
    return () => ctl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refPoint.lat, refPoint.lng]);

  if (!wx) return null;
  const { label, icon } = weatherSummary(wx.code);
  const city = refLabel.split(',')[0];

  return (
    <div className="mx-auto mt-2 flex w-full max-w-6xl items-center gap-2 px-4 md:px-6" role="status" aria-label={`Live weather in ${city}`}>
      <span className="flex min-w-0 items-center gap-2 rounded-full border border-ink/8 bg-cream px-3.5 py-1.5 text-[10px] font-semibold text-ink">
        <span aria-hidden className="text-[15px] leading-none">{wx.isDay ? icon : '🌙'}</span>
        <span className="whitespace-nowrap"><span className="font-extrabold">{Math.round(wx.tempC)}°</span> in {city} · {label}{wx.maxC != null && wx.minC != null ? ` · ${Math.round(wx.maxC)}°/${Math.round(wx.minC)}°` : ''}{wx.aqi != null ? ` · AQI ${Math.round(wx.aqi)} (${aqiLabel(wx.aqi)})` : ''}{wx.uvMax != null ? ` · UV ${Math.round(wx.uvMax)}` : ''}</span>
        <span className="hidden text-[8px] font-bold uppercase tracking-[0.14em] text-[#1A73E8] sm:inline">Live · Open-Meteo</span>
      </span>
    </div>
  );
}
