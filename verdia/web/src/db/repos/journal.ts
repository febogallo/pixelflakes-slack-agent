import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { ID, JournalEntry } from "../../domain/types";

export async function listJournalByPlant(plantId: ID): Promise<JournalEntry[]> {
  const rows = await (await getDb()).getAllFromIndex("journal", "by-plant", plantId);
  return rows.sort((a, b) => (a.date === b.date ? (a.createdAt < b.createdAt ? 1 : -1) : a.date < b.date ? 1 : -1));
}
export async function listJournal(): Promise<JournalEntry[]> {
  return (await getDb()).getAllFromIndex("journal", "by-date");
}
export async function putJournal(e: JournalEntry): Promise<void> {
  await (await getDb()).put("journal", e);
  emitDbChanged("journal");
}
export async function deleteJournal(id: ID): Promise<void> {
  await (await getDb()).delete("journal", id);
  emitDbChanged("journal");
}
