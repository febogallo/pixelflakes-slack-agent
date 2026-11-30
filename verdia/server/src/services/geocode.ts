import type { Config } from "../config.js";
import { ApiError } from "../lib/errors.js";
import type { GeocodeResult, Locale } from "../schemas/types.js";

export function mockGeocode(): GeocodeResult {
  return {
    places: [
      { label: "Madrid, Comunidad de Madrid, España", lat: 40.4165, lon: -3.70256, country: "España" },
      { label: "London, England, United Kingdom", lat: 51.50853, lon: -0.12574, country: "United Kingdom" },
    ],
  };
}

interface GeoItem {
  name: string;
  latitude: number;
  longitude: number;
  admin1?: string;
  country?: string;
}

export async function geocode(q: string, locale: Locale, config: Config): Promise<GeocodeResult> {
  if (config.mockWeather) return mockGeocode();
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=5&language=${locale}&format=json`;
  let res: Response;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  } catch (err) {
    const name = (err as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new ApiError(504, "UPSTREAM_TIMEOUT", "The geocoding service timed out.");
    throw new ApiError(502, "UPSTREAM_ERROR", "The geocoding service is unreachable.");
  }
  if (!res.ok) throw new ApiError(502, "UPSTREAM_ERROR", `The geocoding service returned ${res.status}.`);
  const json = (await res.json().catch(() => null)) as { results?: GeoItem[] } | null;
  const places = (json?.results ?? []).map((r) => ({
    label: [r.name, r.admin1, r.country].filter(Boolean).join(", "),
    lat: r.latitude,
    lon: r.longitude,
    country: r.country ?? null,
  }));
  return { places };
}
