// SPEC 7.7 / 7.8: thin persistence wrapper around the pure engine.
import { getDb } from "../../db/db";
import { emitDbChanged } from "../../db/events";
import { getMeta, setMeta } from "../../db/repos/meta";
import type {
  CareAdjustment,
  CareLog,
  CareTask,
  CareType,
  Garden,
  ID,
  LocalDate,
  Plant,
  TreatmentPlan,
  WeatherResult,
} from "../types";
import { addDays, localDateOfISO, noonISO, nowISO, today as todayFn, uuid } from "../dates";
import { getSettings } from "../../state/settingsStore";
import { recompute, type EngineContext } from "./engine";
import { generateTasks, applicableTypes, initialDue, type LastWatered } from "./generate";
import { isShiftMarker } from "./factors";
import { resolveHemisphere } from "./season";

export interface Env {
  today: LocalDate;
  weather: WeatherResult | null;
  hemisphere: "north" | "south";
  nowMs?: number;
}

export async function loadEnv(): Promise<Env> {
  const s = getSettings();
  const w = await getMeta("weather");
  const loc = s.location;
  const weather = w && loc && Math.abs(w.lat - loc.lat) < 0.5 && Math.abs(w.lon - loc.lon) < 0.5 ? w.data : null;
  return { today: todayFn(), weather, hemisphere: resolveHemisphere(s.hemisphere, loc?.lat) };
}

function ctxFor(plant: Plant, garden: Garden, env: Env): EngineContext {
  return { plant, garden, today: env.today, weather: env.weather, hemisphere: env.hemisphere, nowMs: env.nowMs };
}

const REC_STORES = ["gardens", "plants", "careTasks"] as const;

/** Recompute every active/paused task (optionally limited to a plant or garden). */
export async function recomputeAll(scope: { plantId?: ID; gardenId?: ID } = {}, envIn?: Env): Promise<number> {
  const env = envIn ?? (await loadEnv());
  const db = await getDb();
  const tx = db.transaction([...REC_STORES], "readwrite");
  const gardens = new Map((await tx.objectStore("gardens").getAll()).map((g) => [g.id, g]));
  const plants = (await tx.objectStore("plants").getAll()).filter(
    (p) => !p.archivedAt && (!scope.plantId || p.id === scope.plantId) && (!scope.gardenId || p.gardenId === scope.gardenId),
  );
  let n = 0;
  for (const p of plants) {
    const g = gardens.get(p.gardenId);
    if (!g) continue;
    const tasks = await tx.objectStore("careTasks").index("by-plant").getAll(p.id);
    for (const t of tasks) {
      if (t.status === "completed") continue;
      const next = recompute(t, ctxFor(p, g, env));
      if (next !== t) {
        await tx.objectStore("careTasks").put(next);
        n++;
      }
    }
  }
  await tx.done;
  if (n) emitDbChanged("careTasks");
  return n;
}

/** Once per local day (meta.lastEngineRun). Returns true if it ran. */
export async function runDailyEngine(force = false): Promise<boolean> {
  const env = await loadEnv();
  const last = await getMeta("lastEngineRun");
  if (!force && last === env.today) return false;
  await recomputeAll({}, env);
  await setMeta("lastEngineRun", env.today);
  return true;
}

// ---------- Task generation / sync ----------

/** Create the schedule tasks for a brand-new plant (call inside plant creation). */
export async function createTasksForPlant(plant: Plant, garden: Garden, lastWatered: LastWatered, envIn?: Env): Promise<CareTask[]> {
  const env = envIn ?? (await loadEnv());
  const tasks = generateTasks(plant, garden, env.today, { lastWatered }).map((t) => recompute(t, ctxFor(plant, garden, env)));
  const db = await getDb();
  const tx = db.transaction("careTasks", "readwrite");
  await Promise.all(tasks.map((t) => tx.store.put(t)));
  await tx.done;
  emitDbChanged("careTasks");
  return tasks;
}

/** After the care profile or garden changed: sync base intervals, add missing, drop obsolete, recompute. */
export async function syncTasksForPlant(plantId: ID, envIn?: Env): Promise<void> {
  const env = envIn ?? (await loadEnv());
  const db = await getDb();
  const tx = db.transaction([...REC_STORES], "readwrite");
  const plant = await tx.objectStore("plants").get(plantId);
  const garden = plant ? await tx.objectStore("gardens").get(plant.gardenId) : undefined;
  if (!plant || !garden) {
    await tx.done;
    return;
  }
  const store = tx.objectStore("careTasks");
  const existing = (await store.index("by-plant").getAll(plantId)).filter((t) => t.origin === "schedule");
  const wanted = applicableTypes(plant.careProfile, garden);
  const now = nowISO();
  for (const w of wanted) {
    const t = existing.find((x) => x.type === w.type);
    if (t) {
      const updated: CareTask = { ...t, baseIntervalDays: w.base };
      await store.put(t.status === "completed" ? updated : recompute(updated, ctxFor(plant, garden, env)));
    } else {
      const fresh: CareTask = {
        id: uuid(),
        plantId,
        type: w.type,
        origin: "schedule",
        baseIntervalDays: w.base,
        userIntervalDays: null,
        intervalDays: w.base,
        nextDue: initialDue(w.type, w.base, env.today, { lastWatered: "unknown", acquiredAt: plant.acquiredAt }),
        lastDoneAt: null,
        status: "active",
        pausedReason: null,
        adjustments: [],
        treatment: null,
        createdAt: now,
        updatedAt: now,
      };
      await store.put(recompute(fresh, ctxFor(plant, garden, env)));
    }
  }
  for (const t of existing) {
    if (!wanted.some((w) => w.type === t.type)) await store.delete(t.id);
  }
  await tx.done;
  emitDbChanged("careTasks");
}

// ---------- User actions ----------

export interface LogCareOptions {
  forDate?: LocalDate;
  note?: string | null;
  source?: CareLog["source"];
  taskId?: ID | null;
  photoId?: ID | null;
}
export interface LogCareResult {
  log: CareLog;
  task: CareTask | null;
  treatmentCompleted: boolean;
}

const ACTION_STORES = ["gardens", "plants", "careTasks", "careLogs", "treatmentPlans"] as const;

function findTask(tasks: CareTask[], type: CareType, taskId?: ID | null): CareTask | undefined {
  if (taskId) return tasks.find((t) => t.id === taskId);
  const active = tasks.filter((t) => t.type === type && t.status !== "completed");
  if (type === "treatment") {
    return active.filter((t) => t.origin === "treatment").sort((a, b) => (a.nextDue < b.nextDue ? -1 : 1))[0];
  }
  return active.find((t) => t.origin === "schedule") ?? active.sort((a, b) => (a.nextDue < b.nextDue ? -1 : 1))[0];
}

function withoutMarkers(adj: CareAdjustment[]): CareAdjustment[] {
  return adj.filter((a) => !isShiftMarker(a));
}

/** Mark a care action as done. SPEC 7.7 "Done" and "Chat confirm". */
export async function logCare(plantId: ID, type: CareType, opts: LogCareOptions = {}, envIn?: Env): Promise<LogCareResult> {
  const env = envIn ?? (await loadEnv());
  const forDate = opts.forDate ?? env.today;
  const db = await getDb();
  const tx = db.transaction([...ACTION_STORES], "readwrite");
  const plant = await tx.objectStore("plants").get(plantId);
  if (!plant) throw new Error("Plant not found");
  const garden = await tx.objectStore("gardens").get(plant.gardenId);
  const tasks = await tx.objectStore("careTasks").index("by-plant").getAll(plantId);
  const task = findTask(tasks, type, opts.taskId);

  const log: CareLog = {
    id: uuid(),
    plantId,
    taskId: task?.id ?? null,
    type,
    action: "done",
    at: nowISO(),
    forDate,
    note: opts.note ?? null,
    source: opts.source ?? "user",
    photoId: opts.photoId ?? null,
  };
  await tx.objectStore("careLogs").put(log);

  let updated: CareTask | null = null;
  let treatmentCompleted = false;
  if (task && garden) {
    if (task.origin === "treatment" && task.treatment) {
      const remaining = Math.max(0, task.treatment.remainingOccurrences - 1);
      const repeat = task.treatment.repeatEveryDays;
      const finished = remaining === 0 || repeat == null;
      updated = {
        ...task,
        lastDoneAt: noonISO(forDate),
        adjustments: [],
        status: finished ? "completed" : "active",
        nextDue: finished ? task.nextDue : addDays(env.today, repeat as number),
        treatment: { ...task.treatment, remainingOccurrences: remaining },
        updatedAt: nowISO(),
      };
      const plan = await tx.objectStore("treatmentPlans").get(task.treatment.treatmentPlanId);
      if (plan) {
        const steps = plan.steps.map((s) =>
          s.taskId === task.id
            ? { ...s, completedOccurrences: Math.min(s.occurrences, s.completedOccurrences + 1) }
            : s,
        );
        let next: TreatmentPlan = { ...plan, steps };
        const allTasks = tasks.map((t) => (t.id === task.id ? updated! : t));
        const allDone = steps.every((s) => {
          const st = allTasks.find((t) => t.id === s.taskId);
          return st ? st.status === "completed" : s.completedOccurrences >= s.occurrences;
        });
        if (allDone && plan.status === "active") {
          next = { ...next, status: "completed", completedAt: nowISO() };
          treatmentCompleted = true;
          await tx.objectStore("plants").put({ ...plant, health: "recovering", updatedAt: nowISO() });
        }
        await tx.objectStore("treatmentPlans").put(next);
      }
    } else {
      const base: CareTask = { ...task, lastDoneAt: noonISO(forDate), adjustments: withoutMarkers(task.adjustments) };
      let r = recompute(base, ctxFor(plant, garden, env));
      if (r.status === "active" && r.nextDue < env.today) r = { ...r, nextDue: addDays(env.today, 1) };
      updated = r;
    }
    await tx.objectStore("careTasks").put(updated);
  }
  await tx.done;
  emitDbChanged("*");
  return { log, task: updated, treatmentCompleted };
}

async function shiftTask(
  taskId: ID,
  action: "skipped" | "snoozed",
  envIn?: Env,
): Promise<{ log: CareLog; task: CareTask }> {
  const env = envIn ?? (await loadEnv());
  const db = await getDb();
  const tx = db.transaction(["careTasks", "careLogs"], "readwrite");
  const task = await tx.objectStore("careTasks").get(taskId);
  if (!task) throw new Error("Task not found");
  const interval = task.intervalDays ?? task.baseIntervalDays ?? 2;
  const days = action === "skipped" ? Math.max(1, Math.round(interval * 0.5)) : 1;
  const nextDue = addDays(env.today, days);
  const marker: CareAdjustment = {
    factor: "user_override",
    multiplier: null,
    shiftDays: days,
    reasonKey: action === "skipped" ? "care.reason.skipped" : "care.reason.snoozed",
  };
  const updated: CareTask = {
    ...task,
    nextDue,
    adjustments: [...withoutMarkers(task.adjustments), marker],
    updatedAt: nowISO(),
  };
  const log: CareLog = {
    id: uuid(),
    plantId: task.plantId,
    taskId: task.id,
    type: task.type,
    action,
    at: nowISO(),
    forDate: env.today,
    note: null,
    source: "user",
    photoId: null,
  };
  await tx.objectStore("careTasks").put(updated);
  await tx.objectStore("careLogs").put(log);
  await tx.done;
  emitDbChanged("*");
  return { log, task: updated };
}

export const skipTask = (taskId: ID, env?: Env) => shiftTask(taskId, "skipped", env);
export const snoozeTask = (taskId: ID, env?: Env) => shiftTask(taskId, "snoozed", env);

async function mutateTask(taskId: ID, fn: (t: CareTask, p: Plant, g: Garden, env: Env) => CareTask, envIn?: Env): Promise<CareTask> {
  const env = envIn ?? (await loadEnv());
  const db = await getDb();
  const tx = db.transaction([...REC_STORES], "readwrite");
  const task = await tx.objectStore("careTasks").get(taskId);
  if (!task) throw new Error("Task not found");
  const plant = await tx.objectStore("plants").get(task.plantId);
  const garden = plant ? await tx.objectStore("gardens").get(plant.gardenId) : undefined;
  if (!plant || !garden) throw new Error("Plant not found");
  const next = fn(task, plant, garden, env);
  await tx.objectStore("careTasks").put(next);
  await tx.done;
  emitDbChanged("careTasks");
  return next;
}

/** Set (or clear with null) the user's interval override. */
export function setUserInterval(taskId: ID, days: number | null, env?: Env) {
  return mutateTask(
    taskId,
    (t, p, g, e) => {
      const cleaned = { ...t, userIntervalDays: days, adjustments: withoutMarkers(t.adjustments) };
      return recompute(cleaned, ctxFor(p, g, e));
    },
    env,
  );
}

export function pauseTask(taskId: ID, env?: Env) {
  return mutateTask(taskId, (t) => ({ ...t, status: "paused", pausedReason: "user", updatedAt: nowISO() }), env);
}

export function resumeTask(taskId: ID, env?: Env) {
  return mutateTask(
    taskId,
    (t, p, g, e) => {
      const resumed: CareTask = { ...t, status: "active", pausedReason: null, nextDue: e.today };
      return recompute(resumed, ctxFor(p, g, e));
    },
    env,
  );
}

/** Water-check apply (SPEC 2.3): marker `water_check`. */
export async function applyWaterCheck(
  plantId: ID,
  verdict: "now" | "soon" | "not_yet" | "overwatered",
  checkAgainInDays: number | null,
  envIn?: Env,
): Promise<CareTask | null> {
  const env = envIn ?? (await loadEnv());
  const db = await getDb();
  const tasks = await db.getAllFromIndex("careTasks", "by-plant", plantId);
  const task = tasks.find((t) => t.type === "water" && t.origin === "schedule" && t.status !== "completed");
  if (!task) return null;
  const days = verdict === "now" ? 0 : verdict === "overwatered" ? (checkAgainInDays ?? 5) : (checkAgainInDays ?? 2);
  const updated: CareTask = {
    ...task,
    status: task.pausedReason === "user" ? task.status : "active",
    nextDue: addDays(env.today, days),
    adjustments: [
      ...withoutMarkers(task.adjustments),
      { factor: "water_check", multiplier: null, shiftDays: days, reasonKey: "care.reason.waterCheck" },
    ],
    updatedAt: nowISO(),
  };
  await db.put("careTasks", updated);
  emitDbChanged("careTasks");
  return updated;
}

export function logDate(l: CareLog): LocalDate {
  return localDateOfISO(l.at);
}
