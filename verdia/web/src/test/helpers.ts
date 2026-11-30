import type { CareProfile, CareTask, Garden, GardenType, Plant, WeatherResult } from "../domain/types";
import { DEFAULT_CARE_PROFILE } from "../domain/care/defaults";
import { addDays } from "../domain/dates";
import type { EngineContext } from "../domain/care/engine";

export function makeGarden(type: GardenType = "indoor_room", covered = false): Garden {
  return {
    id: "g1",
    name: "Test",
    type,
    icon: "x",
    covered,
    lightBand: null,
    sortOrder: 0,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
  };
}

export function makePlant(over: Partial<Plant> = {}, profile: Partial<CareProfile> = {}): Plant {
  return {
    id: "p1",
    gardenId: "g1",
    nickname: "Monty",
    scientificName: "Monstera deliciosa",
    commonName: "Monstera",
    family: "Araceae",
    coverPhotoId: null,
    careProfile: { ...DEFAULT_CARE_PROFILE, ...profile },
    careProfileSource: "default",
    toxicity: null,
    pot: { type: "plastic", sizeCm: null, hasDrainage: true },
    placement: { lightBand: null, lightLux: null, nearWindow: false },
    health: "ok",
    source: "manual",
    scanId: null,
    acquiredAt: null,
    notes: "",
    funFact: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    archivedAt: null,
    ...over,
  };
}

export function makeTask(type: CareTask["type"], base: number | null, nextDue: string, over: Partial<CareTask> = {}): CareTask {
  return {
    id: "t-" + type,
    plantId: "p1",
    type,
    origin: "schedule",
    baseIntervalDays: base,
    userIntervalDays: null,
    intervalDays: base,
    nextDue,
    lastDoneAt: null,
    status: "active",
    pausedReason: null,
    adjustments: [],
    treatment: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...over,
  };
}

export interface DayWx {
  tMaxC?: number;
  precipMm?: number;
  precipProb?: number | null;
  humidityMean?: number | null;
}

/** 7-day weather starting at `today`. Defaults: mild, dry, 60% humidity. */
export function makeWeather(today: string, days: DayWx[] = [], fetchedAtMs = Date.now()): WeatherResult {
  return {
    timezone: "UTC",
    current: { tempC: 20, humidity: 60, precipMm: 0, kind: "sunny", isDay: true },
    daily: Array.from({ length: 7 }, (_, i) => {
      const d = days[i] ?? {};
      return {
        date: addDays(today, i),
        tMaxC: d.tMaxC ?? 22,
        tMinC: 12,
        precipMm: d.precipMm ?? 0,
        precipProb: d.precipProb ?? null,
        humidityMean: d.humidityMean === undefined ? 60 : d.humidityMean,
        uvMax: 5,
        kind: "sunny" as const,
      };
    }),
    fetchedAt: new Date(fetchedAtMs).toISOString(),
  };
}

export function ctx(
  plant: Plant,
  garden: Garden,
  today: string,
  over: Partial<EngineContext> = {},
): EngineContext {
  return { plant, garden, today, weather: null, hemisphere: "north", ...over };
}
