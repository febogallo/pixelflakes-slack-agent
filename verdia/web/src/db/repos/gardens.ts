import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { Garden, GardenType, ID } from "../../domain/types";
import { nowISO, uuid } from "../../domain/dates";
import { deletePlantCascadeInTx } from "./plants";

export async function listGardens(): Promise<Garden[]> {
  const db = await getDb();
  return db.getAllFromIndex("gardens", "by-sort");
}

export async function getGarden(id: ID): Promise<Garden | undefined> {
  return (await getDb()).get("gardens", id);
}

export async function putGarden(g: Garden): Promise<void> {
  await (await getDb()).put("gardens", { ...g, updatedAt: nowISO() });
  emitDbChanged("gardens");
}

export async function createGarden(input: {
  name: string;
  type: GardenType;
  icon?: string;
  covered?: boolean;
}): Promise<Garden> {
  const db = await getDb();
  const all = await db.getAll("gardens");
  const now = nowISO();
  const g: Garden = {
    id: uuid(),
    name: input.name.trim().slice(0, 40),
    type: input.type,
    icon: input.icon ?? defaultIcon(input.type),
    covered: input.covered ?? false,
    lightBand: null,
    sortOrder: all.length ? Math.max(...all.map((x) => x.sortOrder)) + 1 : 0,
    createdAt: now,
    updatedAt: now,
  };
  await db.put("gardens", g);
  emitDbChanged("gardens");
  return g;
}

export function defaultIcon(t: GardenType): string {
  return { indoor_room: "🛋️", office: "💼", greenhouse: "🏡", balcony: "🌇", outdoor_garden: "🌳" }[t];
}

/**
 * Delete a garden. Plants are moved to `moveTo`, or (when null) deleted with full cascade.
 */
export async function deleteGarden(id: ID, moveTo: ID | null): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ["gardens", "plants", "photos", "careTasks", "careLogs", "journal", "diagnoses", "treatmentPlans", "scans"],
    "readwrite",
  );
  const plants = await tx.objectStore("plants").index("by-garden").getAll(id);
  for (const p of plants) {
    if (moveTo) await tx.objectStore("plants").put({ ...p, gardenId: moveTo, updatedAt: nowISO() });
    else await deletePlantCascadeInTx(tx, p.id);
  }
  await tx.objectStore("gardens").delete(id);
  await tx.done;
  emitDbChanged("*");
}
