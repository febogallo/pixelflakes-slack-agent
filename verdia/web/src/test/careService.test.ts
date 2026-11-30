import { beforeEach, describe, expect, it } from "vitest";
import { resetDb, getDb } from "../db/db";
import { createGarden } from "../db/repos/gardens";
import { listTasksByPlant, listLogsByPlant } from "../db/repos/care";
import { getPlant } from "../db/repos/plants";
import { createPlant } from "../domain/plantService";
import { logCare, skipTask, snoozeTask, setUserInterval, pauseTask, resumeTask, applyWaterCheck, recomputeAll } from "../domain/care/careService";
import { startTreatment } from "../domain/treatment";
import { addDays, today } from "../domain/dates";
import type { DiagnoseResult, Garden, Plant } from "../domain/types";
import { makePlant } from "./helpers";
import { DEFAULT_CARE_PROFILE } from "../domain/care/defaults";

let garden: Garden;
let plant: Plant;

async function newPlant() {
  const base = makePlant();
  return createPlant(
    {
      gardenId: garden.id,
      nickname: "Monty",
      scientificName: base.scientificName,
      commonName: base.commonName,
      family: null,
      coverPhotoId: null,
      toxicity: null,
      pot: base.pot,
      placement: base.placement,
      source: "manual",
      scanId: null,
      acquiredAt: null,
      notes: "",
      funFact: null,
      careProfile: { ...DEFAULT_CARE_PROFILE, fertilizeInWinter: true },
    },
    "unknown",
  );
}

beforeEach(async () => {
  await resetDb();
  localStorage.clear();
  garden = await createGarden({ name: "Living room", type: "indoor_room" });
  plant = await newPlant();
});

describe("task generation", () => {
  it("creates water/fertilize/rotate/repot for the default profile", async () => {
    const tasks = await listTasksByPlant(plant.id);
    expect(tasks.map((t) => t.type).sort()).toEqual(["fertilize", "repot", "rotate", "water"]);
    const water = tasks.find((t) => t.type === "water")!;
    expect(water.nextDue).toBe(addDays(today(), 1)); // unknown last watered -> today + 1
  });
  it("does not mist outdoors or rotate outdoors", async () => {
    const out = await createGarden({ name: "Yard", type: "outdoor_garden" });
    const p = await createPlant({
      ...(({ id, createdAt, updatedAt, archivedAt, health, careProfileSource, ...rest }) => (void id, void createdAt, void updatedAt, void archivedAt, void health, void careProfileSource, rest))(plant),
      gardenId: out.id,
      careProfile: { ...DEFAULT_CARE_PROFILE, mistIntervalDays: 3 },
    });
    const types = (await listTasksByPlant(p.id)).map((t) => t.type);
    expect(types).not.toContain("mist");
    expect(types).not.toContain("rotate");
  });
});

describe("user actions (SPEC 7.7)", () => {
  it("Done moves nextDue to today + interval and writes a log", async () => {
    const water = (await listTasksByPlant(plant.id)).find((t) => t.type === "water")!;
    const { task, log } = await logCare(plant.id, "water", { taskId: water.id });
    expect(log.action).toBe("done");
    expect(task!.nextDue).toBe(addDays(today(), task!.intervalDays as number));
    expect(task!.lastDoneAt).not.toBeNull();
    expect(await listLogsByPlant(plant.id)).toHaveLength(1);
  });
  it("Done for a past date (chat) anchors to that date, never earlier than tomorrow", async () => {
    const { task } = await logCare(plant.id, "water", { forDate: addDays(today(), -1), source: "chat" });
    expect(task!.nextDue).toBe(addDays(today(), (task!.intervalDays as number) - 1));
    const { task: t2 } = await logCare(plant.id, "water", { forDate: addDays(today(), -30) });
    expect(t2!.nextDue).toBe(addDays(today(), 1));
  });
  it("Done on a type without a task only writes the log", async () => {
    const res = await logCare(plant.id, "prune");
    expect(res.task).toBeNull();
    expect(await listLogsByPlant(plant.id)).toHaveLength(1);
  });
  it("Skip -> today + round(interval/2), min 1", async () => {
    const water = (await listTasksByPlant(plant.id)).find((t) => t.type === "water")!;
    const { task } = await skipTask(water.id);
    expect(task.nextDue).toBe(addDays(today(), Math.max(1, Math.round((water.intervalDays as number) * 0.5))));
    expect((await listLogsByPlant(plant.id))[0].action).toBe("skipped");
  });
  it("Snooze -> tomorrow, and the shift survives the engine", async () => {
    const water = (await listTasksByPlant(plant.id)).find((t) => t.type === "water")!;
    const { task } = await snoozeTask(water.id);
    expect(task.nextDue).toBe(addDays(today(), 1));
    const { recomputeAll } = await import("../domain/care/careService");
    await recomputeAll();
    const after = (await listTasksByPlant(plant.id)).find((t) => t.id === water.id)!;
    expect(after.nextDue).toBe(addDays(today(), 1));
  });
  it("user override, pause and resume", async () => {
    const water = (await listTasksByPlant(plant.id)).find((t) => t.type === "water")!;
    const ov = await setUserInterval(water.id, 12);
    expect(ov.userIntervalDays).toBe(12);
    const p = await pauseTask(water.id);
    expect(p.status).toBe("paused");
    expect(p.pausedReason).toBe("user");
    const r = await resumeTask(water.id);
    expect(r.status).toBe("active");
    expect(r.nextDue).toBe(today());
  });
  it("water-check 'now' makes the task due today", async () => {
    const t = await applyWaterCheck(plant.id, "now", null);
    expect(t!.nextDue).toBe(today());
    const o = await applyWaterCheck(plant.id, "overwatered", null);
    expect(o!.nextDue).toBe(addDays(today(), 5));
  });
  it("water-check 'now' survives a recompute on a task that was done before", async () => {
    await logCare(plant.id, "water"); // anchor -> computed due = today + interval
    const t = await applyWaterCheck(plant.id, "now", null);
    expect(t!.nextDue).toBe(today());
    await recomputeAll();
    const after = (await listTasksByPlant(plant.id)).find((x) => x.id === t!.id)!;
    expect(after.nextDue).toBe(today());
    // the next Done clears the marker and goes back to the normal interval
    const done = await logCare(plant.id, "water");
    expect(done.task!.nextDue > today()).toBe(true);
  });
});

describe("treatment plans", () => {
  const result: DiagnoseResult = {
    status: "confident",
    isPlant: true,
    plantGuess: null,
    overallHealth: "sick",
    issues: [{ name: "Root rot", category: "watering", confidence: 0.8, severity: "medium", evidence: "x", causes: [] }],
    primaryIssueIndex: 0,
    treatmentPlan: {
      summary: "Dry out and repot",
      steps: [
        { order: 1, title: "Neem oil", instructions: "Spray", dayOffset: 0, repeatEveryDays: 3, occurrences: 2, careType: "treatment" },
        { order: 2, title: "Repot", instructions: "Fresh soil", dayOffset: 1, repeatEveryDays: null, occurrences: 1, careType: "repot" },
      ],
      prevention: ["Water less"],
      recoveryWeeks: 4,
      whenToSeekExpert: "If it spreads",
    },
    needsAnotherPhoto: false,
    photoTip: null,
  };

  it("completes a task after its occurrences and the plan after all steps", async () => {
    const { plan, tasks } = await startTreatment({ plantId: plant.id, scanId: "s1", result });
    expect(tasks).toHaveLength(2);
    expect((await getPlant(plant.id))!.health).toBe("sick");
    const [a, b] = tasks;

    let r = await logCare(plant.id, "treatment", { taskId: a.id });
    expect(r.task!.status).toBe("active");
    expect(r.task!.nextDue).toBe(addDays(today(), 3));
    expect(r.task!.treatment!.remainingOccurrences).toBe(1);

    r = await logCare(plant.id, "treatment", { taskId: a.id });
    expect(r.task!.status).toBe("completed");
    expect(r.treatmentCompleted).toBe(false);

    r = await logCare(plant.id, "repot", { taskId: b.id });
    expect(r.task!.status).toBe("completed");
    expect(r.treatmentCompleted).toBe(true);

    const db = await getDb();
    const saved = await db.get("treatmentPlans", plan.id);
    expect(saved!.status).toBe("completed");
    expect(saved!.steps.map((s) => s.completedOccurrences)).toEqual([2, 1]);
    expect((await getPlant(plant.id))!.health).toBe("recovering");
  });
});
