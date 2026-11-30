import { beforeEach, describe, expect, it } from "vitest";
import { getDb, resetDb } from "../db/db";
import { createGarden } from "../db/repos/gardens";
import { listMemories } from "../db/repos/memories";
import { createPlant } from "../domain/plantService";
import { checkMilestones, onMilestone } from "../domain/milestones";
import { makePlant } from "./helpers";
import { initI18n } from "../i18n";

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
  initI18n("en");
});

async function plant(gardenId: string, name: string) {
  const b = makePlant();
  return createPlant({
    gardenId,
    nickname: name,
    scientificName: b.scientificName,
    commonName: b.commonName,
    family: null,
    coverPhotoId: null,
    toxicity: null,
    pot: b.pot,
    placement: b.placement,
    source: "manual",
    scanId: null,
    acquiredAt: null,
    notes: "",
    funFact: null,
  });
}

describe("milestones", () => {
  it("first plant creates exactly one first_plant memory", async () => {
    const heard: string[] = [];
    const off = onMilestone((e) => heard.push(e.key));
    const g = await createGarden({ name: "Home", type: "indoor_room" });
    await plant(g.id, "Monty");
    await Promise.all([checkMilestones(), checkMilestones(), checkMilestones()]);
    const mems = (await listMemories()).filter((m) => m.milestoneKey === "first_plant");
    expect(mems).toHaveLength(1);
    expect(mems[0].kind).toBe("milestone");
    expect(mems[0].title.length).toBeGreaterThan(0);
    expect(heard.filter((k) => k === "first_plant")).toHaveLength(1);
    off();
  });
  it("fires plants_5 at five plants and a second garden milestone", async () => {
    const g = await createGarden({ name: "Home", type: "indoor_room" });
    for (let i = 0; i < 5; i++) await plant(g.id, "P" + i);
    await createGarden({ name: "Balcony", type: "balcony" });
    await checkMilestones();
    const keys = (await listMemories()).map((m) => m.milestoneKey);
    expect(keys).toContain("plants_5");
    expect(keys).toContain("first_garden_extra");
    expect(keys.filter((k) => k === "first_plant")).toHaveLength(1);
  });
  it("is idempotent across calls and keeps state in meta", async () => {
    const g = await createGarden({ name: "Home", type: "indoor_room" });
    await plant(g.id, "A");
    await checkMilestones();
    const again = await checkMilestones();
    expect(again).toEqual([]);
    const db = await getDb();
    expect((await db.get("meta", "milestones")) as Record<string, string>).toHaveProperty("first_plant");
  });
});
