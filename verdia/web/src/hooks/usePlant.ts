import { getDb } from "../db/db";
import { useLiveQuery } from "./useLiveQuery";
import type { CareLog, CareTask, Diagnosis, Garden, JournalEntry, Plant, TreatmentPlan } from "../domain/types";

export interface PlantData {
  plant: Plant;
  garden: Garden | undefined;
  gardens: Garden[];
  tasks: CareTask[];
  logs: CareLog[];
  journal: JournalEntry[];
  diagnoses: Diagnosis[];
  plans: TreatmentPlan[];
}

export function usePlant(plantId: string | undefined) {
  return useLiveQuery<PlantData | null>(async () => {
    if (!plantId) return null;
    const db = await getDb();
    const plant = await db.get("plants", plantId);
    if (!plant) return null;
    const [garden, gardens, tasks, logs, journal, diagnoses, plans] = await Promise.all([
      db.get("gardens", plant.gardenId),
      db.getAllFromIndex("gardens", "by-sort"),
      db.getAllFromIndex("careTasks", "by-plant", plantId),
      db.getAllFromIndex("careLogs", "by-plant", plantId),
      db.getAllFromIndex("journal", "by-plant", plantId),
      db.getAllFromIndex("diagnoses", "by-plant", plantId),
      db.getAllFromIndex("treatmentPlans", "by-plant", plantId),
    ]);
    return {
      plant,
      garden,
      gardens,
      tasks: tasks.sort((a, b) => (a.nextDue < b.nextDue ? -1 : 1)),
      logs: logs.sort((a, b) => (a.at < b.at ? 1 : -1)),
      journal: journal.sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1)),
      diagnoses: diagnoses.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
      plans,
    };
  }, [plantId]);
}
