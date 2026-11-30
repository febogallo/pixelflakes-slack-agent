import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { getMeta, setMeta } from "../db/repos/meta";
import * as api from "../api/endpoints";
import type { DailyNoteResult, WeatherResult } from "../domain/types";
import { useSettings } from "../state/SettingsContext";
import { useOnline } from "./useOnline";
import type { TasksData } from "./useTasks";
import { careStreak } from "../domain/streak";
import { listLogs } from "../db/repos/care";

export interface DailyNoteState {
  note: DailyNoteResult | null;
  loading: boolean;
  fallback: boolean;
}

function weatherKind(w: WeatherResult | null): "sunny" | "cloudy" | "rain" | "snow" | "storm" | "unknown" {
  const k = w?.daily[0]?.kind ?? w?.current.kind;
  return k === "fog" || !k ? "unknown" : k;
}

/** Daily Moss note, cached per day (+ locale) in IndexedDB; local fallback by weekday when offline/error. */
export function useDailyNote(tasks: TasksData | undefined, weather: WeatherResult | null): DailyNoteState {
  const { settings } = useSettings();
  const { t } = useTranslation();
  const online = useOnline();
  const [note, setNote] = useState<DailyNoteResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [fallback, setFallback] = useState(false);

  const date = tasks?.today;
  const locale = settings.locale;
  const ready = !!tasks;
  const hasPlants = (tasks?.plants.length ?? 0) > 0;

  useEffect(() => {
    if (!ready || !date) return;
    let alive = true;
    const ctrl = new AbortController();
    const weekday = new Date().getDay();
    const local = (): DailyNoteResult => ({ note: t(`dailyNote.fallback.${weekday}`), mood: "happy", tip: null });

    (async () => {
      const cached = await getMeta("dailyNote");
      if (cached && cached.date === date && cached.locale === locale) {
        if (alive) {
          setNote(cached.data);
          setFallback(false);
          setLoading(false);
        }
        return;
      }
      if (!online || !hasPlants) {
        if (alive) {
          setNote(local());
          setFallback(true);
          setLoading(false);
        }
        return;
      }
      try {
        const logs = await listLogs();
        const names = tasks!.dueGroups.flatMap((g) => g.items.map((i) => i.plant.nickname));
        const res = await api.dailyNote(
          {
            locale,
            date,
            due: tasks!.dueCount,
            overdue: tasks!.overdueCount,
            plants: [...new Set(names)].slice(0, 10),
            weather: weatherKind(weather),
            tMax: weather?.daily[0]?.tMaxC,
            streak: careStreak(logs, date),
            sick: tasks!.plants.filter((p) => p.health === "sick").length,
          },
          { signal: ctrl.signal, timeoutMs: 20_000 },
        );
        await setMeta("dailyNote", { date, locale, data: res.result });
        if (alive) {
          setNote(res.result);
          setFallback(false);
        }
      } catch {
        if (alive && !ctrl.signal.aborted) {
          setNote(local());
          setFallback(true);
        }
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
      ctrl.abort();
    };
    // run once per day/locale (and when connectivity returns); counts shouldn't re-trigger the fetch
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, date, locale, online, hasPlants]);

  return { note, loading, fallback };
}
