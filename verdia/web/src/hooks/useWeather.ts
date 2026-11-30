import { useCallback, useEffect, useRef, useState } from "react";
import { getMeta, setMeta } from "../db/repos/meta";
import * as api from "../api/endpoints";
import type { WeatherResult } from "../domain/types";
import { recomputeAll } from "../domain/care/careService";
import { useSettings } from "../state/SettingsContext";
import { nowISO } from "../domain/dates";

const REFRESH_MS = 3 * 3600 * 1000;

export interface WeatherState {
  data: WeatherResult | null;
  loading: boolean;
  error: boolean;
  hasLocation: boolean;
  refresh: () => void;
}

/** Cached weather (IndexedDB meta). Fetches when the cache is older than 3 h, then re-runs the engine. */
export function useWeather(): WeatherState {
  const { settings } = useSettings();
  const loc = settings.location;
  const [data, setData] = useState<WeatherResult | null>(null);
  const [loading, setLoading] = useState(!!loc);
  const [error, setError] = useState(false);
  const inflight = useRef<AbortController | null>(null);

  const load = useCallback(
    async (force: boolean) => {
      if (!loc) {
        setData(null);
        setLoading(false);
        return;
      }
      const cached = await getMeta("weather");
      const matches = cached && Math.abs(cached.lat - loc.lat) < 0.05 && Math.abs(cached.lon - loc.lon) < 0.05;
      if (matches) setData(cached.data);
      const fresh = matches && Date.now() - Date.parse(cached.fetchedAt) < REFRESH_MS;
      if (fresh && !force) {
        setLoading(false);
        return;
      }
      inflight.current?.abort();
      const ctrl = new AbortController();
      inflight.current = ctrl;
      setLoading(!matches);
      try {
        const res = await api.weather(loc.lat, loc.lon, { signal: ctrl.signal, timeoutMs: 12_000 });
        await setMeta("weather", { lat: loc.lat, lon: loc.lon, data: res.result, fetchedAt: nowISO() });
        setData(res.result);
        setError(false);
        await recomputeAll();
      } catch (e) {
        if (!ctrl.signal.aborted) setError(true);
      } finally {
        setLoading(false);
      }
    },
    [loc],
  );

  useEffect(() => {
    void load(false);
    return () => inflight.current?.abort();
  }, [load]);

  return { data, loading, error, hasLocation: !!loc, refresh: () => void load(true) };
}
