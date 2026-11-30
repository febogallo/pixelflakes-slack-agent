import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { Diagnosis, ID, TreatmentPlan } from "../../domain/types";

export async function listDiagnosesByPlant(plantId: ID): Promise<Diagnosis[]> {
  const rows = await (await getDb()).getAllFromIndex("diagnoses", "by-plant", plantId);
  return rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}
export async function getDiagnosis(id: ID): Promise<Diagnosis | undefined> {
  return (await getDb()).get("diagnoses", id);
}
export async function putDiagnosis(d: Diagnosis): Promise<void> {
  await (await getDb()).put("diagnoses", d);
  emitDbChanged("diagnoses");
}
export async function listPlansByPlant(plantId: ID): Promise<TreatmentPlan[]> {
  return (await getDb()).getAllFromIndex("treatmentPlans", "by-plant", plantId);
}
export async function listPlans(): Promise<TreatmentPlan[]> {
  return (await getDb()).getAll("treatmentPlans");
}
export async function getPlan(id: ID): Promise<TreatmentPlan | undefined> {
  return (await getDb()).get("treatmentPlans", id);
}
export async function putPlan(p: TreatmentPlan): Promise<void> {
  await (await getDb()).put("treatmentPlans", p);
  emitDbChanged("treatmentPlans");
}
