import type { IDBPTransaction } from "idb";
import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { ID, Plant } from "../../domain/types";
import { nowISO } from "../../domain/dates";
import type { VerdiaDB } from "../schema";

export async function listPlants(opts: { includeArchived?: boolean } = {}): Promise<Plant[]> {
  const all = await (await getDb()).getAllFromIndex("plants", "by-created");
  return opts.includeArchived ? all : all.filter((p) => !p.archivedAt);
}

export async function getPlant(id: ID): Promise<Plant | undefined> {
  return (await getDb()).get("plants", id);
}

export async function listPlantsByGarden(gardenId: ID): Promise<Plant[]> {
  const all = await (await getDb()).getAllFromIndex("plants", "by-garden", gardenId);
  return all.filter((p) => !p.archivedAt);
}

export async function putPlant(p: Plant): Promise<void> {
  await (await getDb()).put("plants", { ...p, updatedAt: nowISO() });
  emitDbChanged("plants");
}

type CascadeTx = IDBPTransaction<
  VerdiaDB,
  ("plants" | "photos" | "careTasks" | "careLogs" | "journal" | "diagnoses" | "treatmentPlans" | "scans" | "gardens")[],
  "readwrite"
>;

/** Cascade inside an existing transaction (scans keep but plantId = null). */
export async function deletePlantCascadeInTx(tx: CascadeTx, id: ID): Promise<void> {
  const delAll = async (
    store: "photos" | "careTasks" | "careLogs" | "journal" | "diagnoses" | "treatmentPlans",
  ) => {
    const s = tx.objectStore(store);
    const keys = await s.index("by-plant").getAllKeys(id);
    for (const k of keys) await s.delete(k);
  };
  for (const s of ["photos", "careTasks", "careLogs", "journal", "diagnoses", "treatmentPlans"] as const) {
    await delAll(s);
  }
  const scans = tx.objectStore("scans");
  for (const sc of await scans.getAll()) {
    if (sc.plantId === id) await scans.put({ ...sc, plantId: null });
  }
  await tx.objectStore("plants").delete(id);
}

export async function deletePlantCascade(id: ID): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ["plants", "photos", "careTasks", "careLogs", "journal", "diagnoses", "treatmentPlans", "scans", "gardens"],
    "readwrite",
  );
  await deletePlantCascadeInTx(tx, id);
  await tx.done;
  emitDbChanged("*");
}
