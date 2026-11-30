// SPEC section 7: deterministic care-scheduling engine (pure functions, no I/O).
import type { CareAdjustment, CareTask, Garden, LocalDate, Plant, WeatherResult } from "../types";
import { addDays, compare, diffDays, localDateOfISO } from "../dates";
import { exposureOf } from "./defaults";
import {
  clamp,
  dryAirFactor,
  drainageFactor,
  heatFactor,
  isShiftMarker,
  lightFactor,
  mult,
  potFactor,
  seasonFactorWater,
  shift,
  sizeFactor,
} from "./factors";
import { firstDayOfSpring, seasonOf, type Hemisphere } from "./season";

export const WEATHER_MAX_AGE_MS = 12 * 3600 * 1000;

export interface EngineContext {
  plant: Plant;
  garden: Garden;
  today: LocalDate;
  weather: WeatherResult | null;
  hemisphere: Hemisphere;
  /** Current time in ms; used only to age-check weather. Defaults to Date.now(). */
  nowMs?: number;
}

export const PAUSE_DORMANCY = Symbol("PAUSE_DORMANCY");

export interface IntervalResult {
  interval: number | null;
  adjustments: CareAdjustment[];
}

/** Weather usable by the engine, or null if stale (> 12 h) / missing. */
export function freshWeather(weather: WeatherResult | null, nowMs = Date.now()): WeatherResult | null {
  if (!weather) return null;
  const t = Date.parse(weather.fetchedAt);
  if (Number.isNaN(t) || nowMs - t > WEATHER_MAX_AGE_MS || nowMs - t < -3600_000) return null;
  return weather;
}

function upcoming(weather: WeatherResult, today: LocalDate, n = 3) {
  return weather.daily.filter((d) => compare(d.date, today) >= 0).slice(0, n);
}

/** SPEC 7.5 */
export function adjustedInterval(task: CareTask, ctx: EngineContext): IntervalResult | typeof PAUSE_DORMANCY {
  const { plant, garden, today, hemisphere } = ctx;
  const base = task.userIntervalDays ?? task.baseIntervalDays;
  if (base == null) return { interval: null, adjustments: [] };
  if (task.origin === "treatment" || task.type === "prune" || task.type === "repot") {
    return { interval: base, adjustments: [] };
  }
  if (task.userIntervalDays != null && task.type !== "water") {
    return {
      interval: base,
      adjustments: [{ factor: "user_override", multiplier: null, shiftDays: null, reasonKey: "care.reason.userInterval" }],
    };
  }

  const weather = freshWeather(ctx.weather, ctx.nowMs);
  const season = seasonOf(today, hemisphere);
  const exp = exposureOf(garden.type, garden.covered);
  const profile = plant.careProfile;
  let m = 1.0;
  const adj: CareAdjustment[] = [];
  const push = (a: CareAdjustment | null) => {
    if (a) adj.push(a);
  };

  if (task.userIntervalDays != null) {
    adj.push({ factor: "user_override", multiplier: null, shiftDays: null, reasonKey: "care.reason.userInterval" });
  }

  // humidity and heat reference (next 3 days)
  let rh: number | null = null;
  let tMax3: number | null = null;
  if (weather) {
    const days = upcoming(weather, today);
    if (days.length) tMax3 = Math.max(...days.map((d) => d.tMaxC));
    const hs = days.map((d) => d.humidityMean).filter((x): x is number => x != null);
    rh = hs.length ? hs.reduce((a, b) => a + b, 0) / hs.length : weather.current.humidity;
  }

  if (task.type === "water") {
    const seasonF = seasonFactorWater(season, profile);
    const potF = potFactor(plant);
    const sizeF = sizeFactor(plant.pot.sizeCm);
    const drainF = drainageFactor(plant.pot.hasDrainage);
    const lightF = lightFactor(plant.placement.lightBand, profile.light);
    m *= seasonF * potF * sizeF * drainF * lightF;
    push(mult("season", seasonF, `season_${season}`));
    push(mult("pot_type", potF, `pot_${plant.pot.type}`));
    push(mult("pot_size", sizeF, sizeF < 1 ? "potSmall" : "potLarge"));
    push(mult("pot_type", drainF, "noDrainage"));
    push(mult("light", lightF, lightF < 1 ? "lightMore" : "lightLess"));
    if (weather && (exp.heat || exp.dryAir)) {
      let heatF = 1;
      let dryF = 1;
      if (exp.heat && tMax3 != null) heatF = heatFactor(tMax3);
      if (exp.dryAir && rh != null) dryF = dryAirFactor(rh);
      m *= heatF * dryF;
      push(mult("heat", heatF, "heat"));
      push(mult("humidity", dryF, "dryAir"));
    }
  }

  if (task.type === "fertilize") {
    if (season === "winter" && !profile.fertilizeInWinter) return PAUSE_DORMANCY;
    const f = { spring: 1.0, summer: 1.0, autumn: 1.5, winter: 2.0 }[season];
    m *= f;
    push(mult("season", f, `season_${season}`));
  }

  if (task.type === "mist") {
    if (weather && exp.dryAir && rh != null && rh < 40) {
      m *= 0.7;
      push(mult("humidity", 0.7, "dryAir"));
    }
    if ((garden.type === "indoor_room" || garden.type === "office") && season === "winter") {
      m *= 0.8;
      push(mult("season", 0.8, "heatingDryAir"));
    }
  }

  if (task.type === "rotate") {
    m = 1.0;
  }

  const lo = Math.max(1, Math.floor(base * 0.4));
  const hi = Math.ceil(base * 2.5);
  return { interval: clamp(Math.round(base * m), lo, hi), adjustments: adj };
}

/** SPEC 7.6: pure recompute; returns the updated task. */
export function recompute(task: CareTask, ctx: EngineContext): CareTask {
  const { today, hemisphere } = ctx;
  if (task.status === "completed") return task;
  if (task.pausedReason === "user") return task;
  const now = new Date().toISOString();

  const r = adjustedInterval(task, ctx);
  if (r === PAUSE_DORMANCY) {
    return {
      ...task,
      status: "paused",
      pausedReason: "dormancy",
      nextDue: firstDayOfSpring(today, hemisphere),
      adjustments: [
        { factor: "dormancy", multiplier: null, shiftDays: null, reasonKey: "care.reason.dormancy" },
      ],
      updatedAt: now,
    };
  }

  let t = task;
  let resumed = false;
  if (t.status === "paused" && t.pausedReason === "dormancy") {
    t = { ...t, status: "active", pausedReason: null, nextDue: today };
    resumed = true;
  }

  const interval = r.interval;
  const adj: CareAdjustment[] = [...r.adjustments];
  const weather = freshWeather(ctx.weather, ctx.nowMs);
  const exp = exposureOf(ctx.garden.type, ctx.garden.covered);

  const anchor = t.lastDoneAt ? localDateOfISO(t.lastDoneAt) : null;
  let due: LocalDate;
  if (anchor && interval != null) {
    due = addDays(anchor, interval);
  } else {
    // never-done (or one-off) tasks keep their initial due. Undo a previous rain shift so it can't stick.
    const prevRain = t.adjustments.find((a) => a.factor === "rain" && a.shiftDays != null);
    due = prevRain ? addDays(t.nextDue, -(prevRain.shiftDays as number)) : t.nextDue;
  }

  if (resumed && compare(due, today) < 0) due = today;

  // explicit forward shift (skip / snooze / water-check) stays until it has passed
  const marker = t.adjustments.find(isShiftMarker);
  // SPEC-AMBIGUITY: 7.6 keeps only forward shifts, but 2.3 says a water check "now"/"soon" sets the due date
  // (possibly earlier than the computed one). A water_check marker therefore pins nextDue in both directions
  // until the next Done clears it; otherwise the next recompute would silently undo "Update schedule".
  if (marker && (compare(t.nextDue, due) > 0 || (marker.factor === "water_check" && compare(t.nextDue, due) < 0))) {
    due = t.nextDue;
    adj.push(marker);
  }

  if (t.type === "water" && exp.rain && weather && interval != null) {
    for (const d of upcoming(weather, today)) {
      if (d.precipMm >= 5 || (d.precipMm >= 2 && (d.precipProb ?? 0) >= 70)) {
        if (compare(due, addDays(d.date, 1)) <= 0) {
          const shifted = addDays(d.date, Math.max(2, Math.round(interval * 0.5)));
          if (compare(shifted, due) > 0) {
            adj.push(shift("rain", diffDays(due, shifted), "rainForecast"));
            due = shifted;
          }
        }
        break; // only the first rainy day counts
      }
    }
  }

  return { ...t, intervalDays: interval, nextDue: due, adjustments: adj, updatedAt: now };
}

export function isOverdue(task: CareTask, today: LocalDate): boolean {
  return task.status === "active" && compare(task.nextDue, today) < 0;
}
export function isDueToday(task: CareTask, today: LocalDate): boolean {
  return task.status === "active" && task.nextDue === today;
}
