// SPEC 4.10: GardenSummary injected into the Moss system prompt. Built client-side, no coordinates,
// capped at 60 plants and 8 KB of JSON.
import type { GardenSummary } from "../api/types";
import type { CareLog, CareTask, Diagnosis, Garden, LocalDate, Plant, TreatmentPlan, WeatherResult } from "./types";
import { addDays, localDateOfISO } from "./dates";
import { getDb } from "../db/db";
import { getMeta } from "../db/repos/meta";
import { getSettings, isPremium } from "../state/settingsStore";

export const MAX_SUMMARY_PLANTS = 60;
export const MAX_SUMMARY_BYTES = 8 * 1024;
export const DUE_WINDOW_DAYS = 7;
/** Server-side limits (server/src/schemas/requests.ts GardenSummary): exceeding them is a 400. */
export const MAX_SUMMARY_GARDENS = 30;
const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + "…" : s);
const clipN = (s: string | null, n: number) => (s == null ? null : clip(s, n));

export interface SummaryInput {
  gardens: Garden[];
  plants: Plant[];
  tasks: CareTask[];
  logs: CareLog[];
  diagnoses: Diagnosis[];
  plans: TreatmentPlan[];
  weather: WeatherResult | null;
  locationLabel: string | null;
  premium: boolean;
  today: LocalDate;
}

/** Pure builder: unit-tested. */
export function buildGardenSummary(input: SummaryInput): GardenSummary {
  const { today } = input;
  const horizon = addDays(today, DUE_WINDOW_DAYS);
  const live = input.plants.filter((p) => !p.archivedAt);
  const counts = new Map<string, number>();
  for (const p of live) counts.set(p.gardenId, (counts.get(p.gardenId) ?? 0) + 1);

  const lastWatered = new Map<string, LocalDate>();
  for (const l of input.logs) {
    if (l.type !== "water" || l.action !== "done") continue;
    const d = l.forDate ?? localDateOfISO(l.at);
    const cur = lastWatered.get(l.plantId);
    if (!cur || d > cur) lastWatered.set(l.plantId, d);
  }
  const issueByPlant = new Map<string, string>();
  for (const pl of input.plans) {
    if (pl.status === "active") issueByPlant.set(pl.plantId, pl.title);
  }
  for (const d of input.diagnoses) {
    if (d.status !== "active" || !d.plantId || issueByPlant.has(d.plantId)) continue;
    const idx = d.result.primaryIssueIndex;
    const name = idx != null ? d.result.issues[idx]?.name : undefined;
    if (name) issueByPlant.set(d.plantId, name);
  }

  const dueByPlant = new Map<string, Array<{ type: CareTask["type"]; nextDue: string }>>();
  for (const t of input.tasks) {
    if (t.status !== "active" || t.nextDue > horizon) continue;
    const arr = dueByPlant.get(t.plantId) ?? [];
    arr.push({ type: t.type, nextDue: t.nextDue });
    dueByPlant.set(t.plantId, arr);
  }

  const today0 = input.weather?.daily.find((d) => d.date === today) ?? input.weather?.daily[0] ?? null;
  const sorted = [...live].sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1)).slice(0, MAX_SUMMARY_PLANTS);

  const summary: GardenSummary = {
    userName: null,
    location: clipN(input.locationLabel, 120),
    weatherToday: today0
      ? { tMaxC: Math.round(today0.tMaxC), tMinC: Math.round(today0.tMinC), precipMm: Math.round(today0.precipMm * 10) / 10, description: today0.kind }
      : null,
    gardens: input.gardens
      .slice(0, MAX_SUMMARY_GARDENS)
      .map((g) => ({ id: g.id, name: clip(g.name, 80), type: g.type, plantCount: counts.get(g.id) ?? 0 })),
    plants: sorted.map((p) => ({
      id: p.id,
      nickname: clip(p.nickname, 80),
      commonName: clip(p.commonName, 160),
      scientificName: clipN(p.scientificName, 160),
      gardenId: p.gardenId,
      health: p.health,
      lastWatered: lastWatered.get(p.id) ?? null,
      dueTasks: (dueByPlant.get(p.id) ?? []).sort((a, b) => (a.nextDue < b.nextDue ? -1 : 1)).slice(0, 6),
      activeIssue: clipN(issueByPlant.get(p.id) ?? null, 200),
    })),
    premium: input.premium,
  };
  // hard cap on payload size: drop trailing plants until it fits
  while (summary.plants.length > 1 && JSON.stringify(summary).length > MAX_SUMMARY_BYTES) {
    summary.plants.pop();
  }
  return summary;
}

/** Reads the DB and settings, then builds the summary for the next chat request. */
export async function loadGardenSummary(today: LocalDate): Promise<GardenSummary> {
  const db = await getDb();
  const [gardens, plants, tasks, logs, diagnoses, plans, cached] = await Promise.all([
    db.getAllFromIndex("gardens", "by-sort"),
    db.getAll("plants"),
    db.getAll("careTasks"),
    db.getAll("careLogs"),
    db.getAll("diagnoses"),
    db.getAll("treatmentPlans"),
    getMeta("weather").catch(() => undefined),
  ]);
  const s = getSettings();
  return buildGardenSummary({
    gardens,
    plants,
    tasks,
    logs,
    diagnoses,
    plans,
    weather: cached?.data ?? null,
    locationLabel: s.location?.label ?? null,
    premium: isPremium(s),
    today,
  });
}
