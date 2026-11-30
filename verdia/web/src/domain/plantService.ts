import { getDb } from "../db/db";
import { emitDbChanged } from "../db/events";
import { listGardens } from "../db/repos/gardens";
import type { Garden, ID, Plant } from "./types";
import { nowISO, today as todayFn, uuid } from "./dates";
import { createTasksForPlant, loadEnv, syncTasksForPlant } from "./care/careService";
import type { LastWatered } from "./care/generate";
import { DEFAULT_CARE_PROFILE } from "./care/defaults";
import { checkMilestones } from "./milestones";

export type NewPlantInput = Omit<Plant, "id" | "createdAt" | "updatedAt" | "archivedAt" | "health" | "careProfile" | "careProfileSource"> &
  Partial<Pick<Plant, "health" | "careProfile" | "careProfileSource">>;

export async function createPlant(input: NewPlantInput, lastWatered: LastWatered = "unknown"): Promise<Plant> {
  const now = nowISO();
  const plant: Plant = {
    ...input,
    id: uuid(),
    careProfile: input.careProfile ?? DEFAULT_CARE_PROFILE,
    careProfileSource: input.careProfileSource ?? "default",
    health: input.health ?? "ok",
    createdAt: now,
    updatedAt: now,
    archivedAt: null,
  };
  const db = await getDb();
  const garden: Garden | undefined = await db.get("gardens", plant.gardenId);
  if (!garden) throw new Error("Garden not found");
  const tx = db.transaction(["plants", "journal", "photos"], "readwrite");
  await tx.objectStore("plants").put(plant);
  await tx.objectStore("journal").put({
    id: uuid(),
    plantId: plant.id,
    date: todayFn(),
    kind: "added",
    text: null,
    photoIds: plant.coverPhotoId ? [plant.coverPhotoId] : [],
    health: null,
    heightCm: null,
    diagnosisId: null,
    createdAt: now,
  });
  if (plant.coverPhotoId) {
    const ph = await tx.objectStore("photos").get(plant.coverPhotoId);
    if (ph) await tx.objectStore("photos").put({ ...ph, plantId: plant.id });
  }
  await tx.done;
  await createTasksForPlant(plant, garden, lastWatered, await loadEnv());
  emitDbChanged("*");
  await checkMilestones();
  return plant;
}

/** Update a plant; regenerates the schedule when the garden or care profile changed. */
export async function updatePlant(id: ID, patch: Partial<Plant>): Promise<Plant> {
  const db = await getDb();
  const old = await db.get("plants", id);
  if (!old) throw new Error("Plant not found");
  const next: Plant = { ...old, ...patch, id, updatedAt: nowISO() };
  await db.put("plants", next);
  emitDbChanged("plants");
  // care profile, garden, pot and placement all influence the schedule: re-sync and recompute
  await syncTasksForPlant(id);
  return next;
}

export async function archivePlant(id: ID, archived = true): Promise<void> {
  const db = await getDb();
  const p = await db.get("plants", id);
  if (!p) return;
  await db.put("plants", { ...p, archivedAt: archived ? nowISO() : null, updatedAt: nowISO() });
  emitDbChanged("*");
}

export async function ensureDefaultGarden(): Promise<Garden | null> {
  const g = await listGardens();
  return g[0] ?? null;
}
