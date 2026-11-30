import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { CareLog, CareTask, ID } from "../../domain/types";

export async function listTasks(): Promise<CareTask[]> {
  return (await getDb()).getAllFromIndex("careTasks", "by-due");
}
export async function listTasksByPlant(plantId: ID): Promise<CareTask[]> {
  return (await getDb()).getAllFromIndex("careTasks", "by-plant", plantId);
}
export async function getTask(id: ID): Promise<CareTask | undefined> {
  return (await getDb()).get("careTasks", id);
}
export async function putTask(t: CareTask): Promise<void> {
  await (await getDb()).put("careTasks", t);
  emitDbChanged("careTasks");
}
export async function putTasks(ts: CareTask[]): Promise<void> {
  const db = await getDb();
  const tx = db.transaction("careTasks", "readwrite");
  await Promise.all(ts.map((t) => tx.store.put(t)));
  await tx.done;
  emitDbChanged("careTasks");
}
export async function deleteTask(id: ID): Promise<void> {
  await (await getDb()).delete("careTasks", id);
  emitDbChanged("careTasks");
}

export async function listLogs(): Promise<CareLog[]> {
  return (await getDb()).getAllFromIndex("careLogs", "by-at");
}
export async function listLogsByPlant(plantId: ID): Promise<CareLog[]> {
  const rows = await (await getDb()).getAllFromIndex("careLogs", "by-plant", plantId);
  return rows.sort((a, b) => (a.at < b.at ? 1 : -1));
}
export async function putLog(l: CareLog): Promise<void> {
  await (await getDb()).put("careLogs", l);
  emitDbChanged("careLogs");
}
