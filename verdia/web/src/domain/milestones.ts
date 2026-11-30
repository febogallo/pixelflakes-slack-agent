// SPEC 7.10: milestone detection. Idempotent: state derives from the DB, reached keys live in meta.milestones.
import { getDb } from "../db/db";
import { emitDbChanged } from "../db/events";
import { getMeta, setMeta } from "../db/repos/meta";
import i18n, { initI18n } from "../i18n";
import type { MilestoneKey, Memory } from "./types";
import { diffDays, nowISO, today as todayFn, uuid } from "./dates";
import { careStreak } from "./streak";

export interface MilestoneEvent {
  key: MilestoneKey;
  memory: Memory;
}

type Listener = (e: MilestoneEvent) => void;
const listeners = new Set<Listener>();
export function onMilestone(fn: Listener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

let chain: Promise<unknown> = Promise.resolve();

/**
 * Evaluate every milestone against the current data. Newly reached keys are stored, a Memory is created
 * and listeners (celebration overlay) are notified. Calls are serialised so a key fires exactly once.
 * `extra` lets callers assert event-driven keys (e.g. plant_recovered).
 */
export function checkMilestones(extra: MilestoneKey[] = []): Promise<MilestoneEvent[]> {
  const run = chain.then(() => evaluate(extra));
  chain = run.catch(() => undefined);
  return run;
}

async function evaluate(extra: MilestoneKey[]): Promise<MilestoneEvent[]> {
  initI18n();
  const db = await getDb();
  const reached = { ...((await getMeta("milestones")) ?? {}) };
  const today = todayFn();

  const [plants, gardens, scans, logs, journal, messages] = await Promise.all([
    db.getAll("plants"),
    db.getAll("gardens"),
    db.getAll("scans"),
    db.getAll("careLogs"),
    db.getAll("journal"),
    db.getAll("chatMessages"),
  ]);
  const real = plants.filter((p) => p.source !== "demo");
  const liveScans = scans.filter((s) => !s.isDemo);
  const doneLogs = logs.filter((l) => l.action === "done");
  const streak = careStreak(logs, today);

  const hit = new Set<MilestoneKey>(extra);
  const n = real.length;
  if (n >= 1) hit.add("first_plant");
  if (n >= 5) hit.add("plants_5");
  if (n >= 10) hit.add("plants_10");
  if (n >= 25) hit.add("plants_25");
  if (liveScans.some((s) => s.mode === "identify")) hit.add("first_identification");
  if (liveScans.some((s) => s.mode === "diagnose")) hit.add("first_diagnosis");
  if (gardens.length >= 2) hit.add("first_garden_extra");
  if (streak >= 7) hit.add("streak_7");
  if (streak >= 30) hit.add("streak_30");
  if (doneLogs.length >= 50) hit.add("care_logs_50");
  if (doneLogs.length >= 200) hit.add("care_logs_200");
  if (journal.some((j) => j.kind === "photo" && j.photoIds.length > 0)) hit.add("first_journal_photo");
  if (messages.some((m) => m.role === "user")) hit.add("first_chat");
  const anniversaryPlant = (days: number) =>
    real.find((p) => diffDays((p.acquiredAt ?? p.createdAt.slice(0, 10)) as string, today) >= days);
  const p1m = anniversaryPlant(30);
  const p1y = anniversaryPlant(365);
  if (p1m) hit.add("plant_anniversary_1m");
  if (p1y) hit.add("plant_anniversary_1y");

  const fresh = [...hit].filter((k) => !reached[k]);
  if (!fresh.length) return [];

  const out: MilestoneEvent[] = [];
  const newest = [...real].sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))[0];
  for (const key of fresh) {
    reached[key] = nowISO();
    const plant =
      key === "plant_anniversary_1m" ? p1m : key === "plant_anniversary_1y" ? p1y : newest;
    const mem: Memory = {
      id: uuid(),
      kind: "milestone",
      milestoneKey: key,
      title: i18n.t(`milestones.${key}.title`),
      body: i18n.t(`milestones.${key}.body`, { name: plant?.nickname ?? "" }),
      date: today,
      plantIds: plant ? [plant.id] : [],
      photoIds: plant?.coverPhotoId ? [plant.coverPhotoId] : [],
      coverPhotoId: plant?.coverPhotoId ?? null,
      createdAt: nowISO(),
      lastSharedAt: null,
    };
    await db.put("memories", mem);
    out.push({ key, memory: mem });
  }
  await setMeta("milestones", reached);
  emitDbChanged("memories");
  for (const e of out) listeners.forEach((l) => l(e));
  return out;
}


