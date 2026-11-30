import type { Config } from "../config.js";
import { ApiError } from "../lib/errors.js";
import { LruCache } from "../lib/lru.js";
import type { WeatherKind, WeatherResult } from "../schemas/types.js";

export function wmoToKind(code: number | null | undefined): WeatherKind {
  if (code === null || code === undefined) return "unknown";
  if (code === 0 || code === 1) return "sunny";
  if (code === 2 || code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95 && code <= 99) return "storm";
  return "unknown";
}

const cache = new LruCache<WeatherResult>(500, 30 * 60 * 1000);

/** Exposed for tests. */
export function clearWeatherCache() {
  cache.clear();
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function mockWeather(now = new Date()): WeatherResult {
  const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const plan: Array<{ tMax: number; tMin: number; precip: number; prob: number; kind: WeatherKind; uv: number }> = [
    { tMax: 24, tMin: 14, precip: 0, prob: 5, kind: "sunny", uv: 7 },
    { tMax: 18, tMin: 12, precip: 8, prob: 90, kind: "rain", uv: 3 },
    { tMax: 33, tMin: 20, precip: 0, prob: 0, kind: "sunny", uv: 9 },
    { tMax: 29, tMin: 18, precip: 0, prob: 10, kind: "sunny", uv: 8 },
    { tMax: 25, tMin: 16, precip: 0.2, prob: 20, kind: "cloudy", uv: 5 },
    { tMax: 22, tMin: 14, precip: 1, prob: 40, kind: "cloudy", uv: 4 },
    { tMax: 23, tMin: 13, precip: 0, prob: 10, kind: "sunny", uv: 7 },
  ];
  return {
    timezone: "Europe/Madrid",
    current: { tempC: 22, humidity: 35, precipMm: 0, kind: "sunny", isDay: true },
    daily: plan.map((p, i) => ({
      date: isoDate(new Date(base.getTime() + i * 86400000)),
      tMaxC: p.tMax,
      tMinC: p.tMin,
      precipMm: p.precip,
      precipProb: p.prob,
      humidityMean: 35,
      uvMax: p.uv,
      kind: p.kind,
    })),
    fetchedAt: now.toISOString(),
  };
}

interface OpenMeteoForecast {
  timezone: string;
  current: { temperature_2m: number; relative_humidity_2m: number; precipitation: number; weather_code: number; is_day: number };
  daily: {
    time: string[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_sum: number[];
    precipitation_probability_max?: Array<number | null>;
    relative_humidity_2m_mean?: Array<number | null>;
    uv_index_max?: Array<number | null>;
    weather_code: number[];
  };
}

export function normalizeForecast(j: OpenMeteoForecast, now = new Date()): WeatherResult {
  const d = j.daily;
  return {
    timezone: j.timezone,
    current: {
      tempC: j.current.temperature_2m,
      humidity: j.current.relative_humidity_2m,
      precipMm: j.current.precipitation,
      kind: wmoToKind(j.current.weather_code),
      isDay: j.current.is_day === 1,
    },
    daily: d.time.map((date, i) => ({
      date,
      tMaxC: d.temperature_2m_max[i]!,
      tMinC: d.temperature_2m_min[i]!,
      precipMm: d.precipitation_sum[i] ?? 0,
      precipProb: d.precipitation_probability_max?.[i] ?? null,
      humidityMean: d.relative_humidity_2m_mean?.[i] ?? null,
      uvMax: d.uv_index_max?.[i] ?? null,
      kind: wmoToKind(d.weather_code[i]),
    })),
    fetchedAt: now.toISOString(),
  };
}

export async function getWeather(lat: number, lon: number, config: Config): Promise<WeatherResult> {
  if (config.mockWeather) return mockWeather();
  const key = `${lat.toFixed(2)},${lon.toFixed(2)}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,is_day` +
    `&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,relative_humidity_2m_mean,uv_index_max,weather_code` +
    `&timezone=auto&forecast_days=7`;
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new ApiError(504, "UPSTREAM_TIMEOUT", "The weather service timed out.");
    throw new ApiError(502, "UPSTREAM_ERROR", "The weather service is unreachable.");
  }
  if (!res.ok) throw new ApiError(502, "UPSTREAM_ERROR", `The weather service returned ${res.status}.`);
  let json: OpenMeteoForecast;
  try {
    json = (await res.json()) as OpenMeteoForecast;
    if (!json?.daily?.time || !json.current) throw new Error("bad shape");
  } catch {
    throw new ApiError(502, "UPSTREAM_INVALID", "The weather service returned an unexpected response.");
  }
  const result = normalizeForecast(json);
  cache.set(key, result);
  return result;
}
