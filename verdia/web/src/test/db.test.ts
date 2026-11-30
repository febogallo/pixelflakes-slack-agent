import { beforeEach, describe, expect, it } from "vitest";
import { deleteAll, exportAll, getDb, importAll, resetDb } from "../db/db";
import { createGarden, deleteGarden } from "../db/repos/gardens";
import { deletePlantCascade, listPlants } from "../db/repos/plants";
import { savePhoto } from "../db/repos/photos";
import { listTasksByPlant, listLogsByPlant } from "../db/repos/care";
import { putJournal, listJournalByPlant } from "../db/repos/journal";
import { putScan } from "../db/repos/scans";
import { createPlant } from "../domain/plantService";
import { logCare } from "../domain/care/careService";
import { startTreatment } from "../domain/treatment";
import { nowISO, today, uuid } from "../domain/dates";
import type { DiagnoseResult, Garden, Plant } from "../domain/types";
import { makePlant } from "./helpers";

let g: Garden;
async function mk(name: string, gardenId = g.id): Promise<Plant> {
  const b = makePlant();
  return createPlant({
    gardenId, nickname: name, scientificName: null, commonName: "Monstera", family: null, coverPhotoId: null, toxicity: null,
    pot: b.pot, placement: b.placement, source: "manual", scanId: null, acquiredAt: null, notes: "", funFact: null,
  });
}
const tinyBlob = () => new Blob([new Uint8Array([0xff, 0xd8, 0xff, 0xd9])], { type: "image/jpeg" });

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
  g = await createGarden({ name: "Home", type: "indoor_room" });
});

describe("IndexedDB layout", () => {
  it("creates every store and index from SPEC 3.1", async () => {
    const db = await getDb();
    const expected: Record<string, string[]> = {
      gardens: ["by-sort"], plants: ["by-garden", "by-created"], photos: ["by-plant"], careTasks: ["by-plant", "by-due"],
      careLogs: ["by-plant", "by-at"], journal: ["by-plant", "by-date"], diagnoses: ["by-plant"], treatmentPlans: ["by-plant"],
      scans: ["by-created"], chatThreads: ["by-updated"], chatMessages: ["by-thread", "by-thread-created"],
      wishlist: ["by-added"], memories: ["by-date"], meta: [],
    };
    expect([...db.objectStoreNames].sort()).toEqual(Object.keys(expected).sort());
    for (const [store, idx] of Object.entries(expected)) {
      const s = db.transaction(store as never).objectStore(store as never) as unknown as IDBObjectStore;
      expect([...s.indexNames].sort()).toEqual([...idx].sort());
    }
  });
});

describe("cascade delete", () => {
  it("removes tasks, logs, journal, photos, diagnoses and plans; scans keep with plantId null", async () => {
    const p = await mk("Doomed");
    const keep = await mk("Survivor");
    await savePhoto({ blob: tinyBlob(), thumb: tinyBlob(), width: 1, height: 1 }, p.id);
    await logCare(p.id, "water");
    await putJournal({ id: uuid(), plantId: p.id, date: today(), kind: "note", text: "hi", photoIds: [], health: null, heightCm: null, diagnosisId: null, createdAt: nowISO() });
    const result = {
      status: "confident", isPlant: true, plantGuess: null, overallHealth: "sick", issues: [], primaryIssueIndex: null,
      treatmentPlan: { summary: "s", steps: [{ order: 1, title: "t", instructions: "i", dayOffset: 0, repeatEveryDays: null, occurrences: 1, careType: "treatment" }], prevention: [], recoveryWeeks: null, whenToSeekExpert: "" },
      needsAnotherPhoto: false, photoTip: null,
    } as DiagnoseResult;
    await startTreatment({ plantId: p.id, scanId: "scan1", result });
    await putScan({ id: "scan1", mode: "diagnose", createdAt: nowISO(), photoIds: [], plantId: p.id, input: { speciesName: null }, result, isDemo: false });

    await deletePlantCascade(p.id);
    const db = await getDb();
    expect(await db.get("plants", p.id)).toBeUndefined();
    expect(await listTasksByPlant(p.id)).toHaveLength(0);
    expect(await listLogsByPlant(p.id)).toHaveLength(0);
    expect((await listJournalByPlant(p.id)).length).toBe(0);
    expect(await db.getAllFromIndex("photos", "by-plant", p.id)).toHaveLength(0);
    expect(await db.getAllFromIndex("diagnoses", "by-plant", p.id)).toHaveLength(0);
    expect(await db.getAllFromIndex("treatmentPlans", "by-plant", p.id)).toHaveLength(0);
    expect((await db.get("scans", "scan1"))!.plantId).toBeNull();
    expect((await listTasksByPlant(keep.id)).length).toBeGreaterThan(0);
    expect((await listPlants()).map((x) => x.id)).toEqual([keep.id]);
  });

  it("deleting a garden moves plants to a target or deletes them", async () => {
    const other = await createGarden({ name: "Balcony", type: "balcony" });
    const a = await mk("A");
    await deleteGarden(g.id, other.id);
    expect((await (await getDb()).get("plants", a.id))!.gardenId).toBe(other.id);
    const b = await mk("B", other.id);
    await deleteGarden(other.id, null);
    expect(await listPlants({ includeArchived: true })).toHaveLength(0);
    expect(await listTasksByPlant(b.id)).toHaveLength(0);
  });
});

describe("export / import / delete all", () => {
  it("round-trips plants, photos (blobs) and tasks", async () => {
    const p = await mk("Monty");
    const ph = await savePhoto({ blob: tinyBlob(), thumb: tinyBlob(), width: 4, height: 3 }, p.id);
    await logCare(p.id, "water");
    const before = (await listTasksByPlant(p.id)).length;
    const dump = JSON.parse(JSON.stringify(await exportAll()));
    expect(dump.app).toBe("verdia");
    expect(typeof dump.stores.photos[0].blob.data).toBe("string");

    await deleteAll();
    expect(await listPlants({ includeArchived: true })).toHaveLength(0);
    expect(await (await getDb()).getAll("gardens")).toHaveLength(0);

    await importAll(dump);
    const plants = await listPlants();
    expect(plants.map((x) => x.nickname)).toEqual(["Monty"]);
    expect(await listTasksByPlant(p.id)).toHaveLength(before);
    const photo = await (await getDb()).get("photos", ph.id);
    expect(photo!.blob).toBeInstanceOf(Blob);
    expect(photo!.blob.size).toBe(4);
    expect(photo!.width).toBe(4);
    expect(await listLogsByPlant(p.id)).toHaveLength(1);
  });
  it("rejects files that are not Verdia exports", async () => {
    await expect(importAll({ hello: "world" })).rejects.toThrow();
    await expect(importAll(null)).rejects.toThrow();
  });
});
