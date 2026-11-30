// SPEC 7.7: treatment tasks are created from a TreatmentPlan (one CareTask per step).
import { getDb } from "../db/db";
import { emitDbChanged } from "../db/events";
import type { CareTask, Diagnosis, DiagnoseResult, ID, LocalDate, TreatmentPlan, TreatmentStep } from "./types";
import { addDays, nowISO, today as todayFn, uuid } from "./dates";

export interface StartTreatmentInput {
  plantId: ID;
  scanId: ID;
  photoIds?: ID[];
  result: DiagnoseResult;
  startedOn?: LocalDate;
}

/** Creates Diagnosis + TreatmentPlan + CareTasks and sets plant health. */
export async function startTreatment(input: StartTreatmentInput): Promise<{ diagnosis: Diagnosis; plan: TreatmentPlan; tasks: CareTask[] }> {
  const { result } = input;
  if (!result.treatmentPlan) throw new Error("Result has no treatment plan");
  const startedOn = input.startedOn ?? todayFn();
  const now = nowISO();
  const planId = uuid();
  const diagnosisId = uuid();
  const primary = result.primaryIssueIndex != null ? result.issues[result.primaryIssueIndex] : undefined;

  const tasks: CareTask[] = [];
  const steps: TreatmentStep[] = result.treatmentPlan.steps.map((s) => {
    const taskId = uuid();
    tasks.push({
      id: taskId,
      plantId: input.plantId,
      type: s.careType,
      origin: "treatment",
      baseIntervalDays: s.repeatEveryDays,
      userIntervalDays: null,
      intervalDays: s.repeatEveryDays,
      nextDue: addDays(startedOn, s.dayOffset),
      lastDoneAt: null,
      status: "active",
      pausedReason: null,
      adjustments: [],
      treatment: {
        treatmentPlanId: planId,
        stepOrder: s.order,
        title: s.title,
        instructions: s.instructions,
        repeatEveryDays: s.repeatEveryDays,
        remainingOccurrences: s.occurrences,
      },
      createdAt: now,
      updatedAt: now,
    });
    return {
      order: s.order,
      title: s.title,
      instructions: s.instructions,
      dayOffset: s.dayOffset,
      repeatEveryDays: s.repeatEveryDays,
      occurrences: s.occurrences,
      careType: s.careType,
      taskId,
      completedOccurrences: 0,
    };
  });

  const diagnosis: Diagnosis = {
    id: diagnosisId,
    plantId: input.plantId,
    scanId: input.scanId,
    photoIds: input.photoIds ?? [],
    result,
    status: "active",
    treatmentPlanId: planId,
    createdAt: now,
    resolvedAt: null,
  };
  const plan: TreatmentPlan = {
    id: planId,
    diagnosisId,
    plantId: input.plantId,
    title: primary?.name ?? result.treatmentPlan.summary.slice(0, 60),
    summary: result.treatmentPlan.summary,
    steps,
    prevention: result.treatmentPlan.prevention,
    startedOn,
    status: "active",
    completedAt: null,
  };

  const db = await getDb();
  const tx = db.transaction(["diagnoses", "treatmentPlans", "careTasks", "plants", "journal"], "readwrite");
  await tx.objectStore("diagnoses").put(diagnosis);
  await tx.objectStore("treatmentPlans").put(plan);
  for (const t of tasks) await tx.objectStore("careTasks").put(t);
  const plant = await tx.objectStore("plants").get(input.plantId);
  const health = result.overallHealth === "minor_issues" ? "needs_attention" : "sick";
  if (plant) await tx.objectStore("plants").put({ ...plant, health, updatedAt: now });
  await tx.objectStore("journal").put({
    id: uuid(),
    plantId: input.plantId,
    date: startedOn,
    kind: "diagnosis",
    text: plan.title,
    photoIds: input.photoIds ?? [],
    health,
    heightCm: null,
    diagnosisId,
    createdAt: now,
  });
  await tx.done;
  emitDbChanged("*");
  return { diagnosis, plan, tasks };
}
