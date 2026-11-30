import type { CareTask, CareType, HealthStatus, LocalDate } from "../domain/types";
import type { WeatherKind } from "../api/types";
import { diffDays, parseLocalDate } from "../domain/dates";
import type { IconName } from "../components/Icon";

export function fmtDate(d: LocalDate, locale: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat(locale, opts).format(parseLocalDate(d));
}

export function weekdayShort(d: LocalDate, locale: string): string {
  return new Intl.DateTimeFormat(locale, { weekday: "short" }).format(parseLocalDate(d));
}

export const CARE_ICON: Record<CareType, IconName> = {
  water: "drop",
  fertilize: "fertilize",
  mist: "mist",
  prune: "prune",
  rotate: "rotate",
  repot: "repot",
  treatment: "treatment",
};

export const WEATHER_ICON: Record<WeatherKind, IconName> = {
  sunny: "sun",
  cloudy: "cloud",
  fog: "fog",
  rain: "rain",
  snow: "snow",
  storm: "storm",
  unknown: "cloud",
};

export const HEALTH_ICON: Record<HealthStatus, IconName> = {
  thriving: "sparkle",
  ok: "check",
  needs_attention: "warning",
  sick: "treatment",
  recovering: "heart",
};

export function greetingKey(now = new Date()): "morning" | "afternoon" | "evening" {
  const h = now.getHours();
  return h < 12 ? "morning" : h < 19 ? "afternoon" : "evening";
}

/** Ordered reason keys worth showing as chips (SPEC 2.3: "Rain expected – postponed", "Heat – sooner"). */
export function reasonKeys(task: CareTask, max = 2): string[] {
  const priority = ["rain", "heat", "humidity", "dormancy", "water_check", "user_override", "light", "pot_type", "pot_size", "season"];
  const seen = new Set<string>();
  const out: string[] = [];
  const sorted = [...task.adjustments].sort((a, b) => priority.indexOf(a.factor) - priority.indexOf(b.factor));
  for (const a of sorted) {
    if (seen.has(a.reasonKey)) continue;
    seen.add(a.reasonKey);
    out.push(a.reasonKey);
    if (out.length >= max) break;
  }
  return out;
}

export function dueDelta(nextDue: LocalDate, today: LocalDate): number {
  return diffDays(today, nextDue);
}
