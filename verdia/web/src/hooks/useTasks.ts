import { getDb } from "../db/db";
import { useLiveQuery } from "./useLiveQuery";
import type { CareTask, Garden, LocalDate, Plant, TreatmentPlan } from "../domain/types";
import { addDays, compare, today as todayFn } from "../domain/dates";

export interface TaskView {
  task: CareTask;
  plant: Plant;
  garden: Garden;
}
export interface TreatmentView {
  plan: TreatmentPlan;
  plant: Plant;
  done: number;
  total: number;
}
export interface TasksData {
  today: LocalDate;
  gardens: Garden[];
  plants: Plant[];
  /** overdue + due today, grouped by garden (garden order) */
  dueGroups: Array<{ garden: Garden; items: TaskView[] }>;
  dueCount: number;
  overdueCount: number;
  /** next 7 days (after today), grouped by day */
  upcoming: Array<{ date: LocalDate; items: TaskView[] }>;
  treatments: TreatmentView[];
}

export async function loadTasksData(): Promise<TasksData> {
  const db = await getDb();
  const today = todayFn();
  const [gardens, plantsAll, tasks, plans] = await Promise.all([
    db.getAllFromIndex("gardens", "by-sort"),
    db.getAll("plants"),
    db.getAllFromIndex("careTasks", "by-due"),
    db.getAll("treatmentPlans"),
  ]);
  const plants = plantsAll.filter((p) => !p.archivedAt);
  const pMap = new Map(plants.map((p) => [p.id, p]));
  const gMap = new Map(gardens.map((g) => [g.id, g]));
  const views: TaskView[] = [];
  for (const task of tasks) {
    if (task.status !== "active") continue;
    const plant = pMap.get(task.plantId);
    const garden = plant ? gMap.get(plant.gardenId) : undefined;
    if (plant && garden) views.push({ task, plant, garden });
  }
  const due = views.filter((v) => compare(v.task.nextDue, today) <= 0);
  const dueGroups = gardens
    .map((garden) => ({ garden, items: due.filter((v) => v.garden.id === garden.id) }))
    .filter((g) => g.items.length > 0);
  const horizon = addDays(today, 7);
  const upcomingViews = views.filter((v) => compare(v.task.nextDue, today) > 0 && compare(v.task.nextDue, horizon) <= 0);
  const days = [...new Set(upcomingViews.map((v) => v.task.nextDue))].sort();
  const treatments: TreatmentView[] = plans
    .filter((p) => p.status === "active" && pMap.has(p.plantId))
    .map((plan) => ({
      plan,
      plant: pMap.get(plan.plantId) as Plant,
      done: plan.steps.reduce((a, s) => a + s.completedOccurrences, 0),
      total: plan.steps.reduce((a, s) => a + s.occurrences, 0),
    }));
  return {
    today,
    gardens,
    plants,
    dueGroups,
    dueCount: due.length,
    overdueCount: due.filter((v) => compare(v.task.nextDue, today) < 0).length,
    upcoming: days.map((date) => ({ date, items: upcomingViews.filter((v) => v.task.nextDue === date) })),
    treatments,
  };
}

export function useTasks() {
  return useLiveQuery(loadTasksData, []);
}
