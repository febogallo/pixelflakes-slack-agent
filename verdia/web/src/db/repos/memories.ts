import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { ID, Memory } from "../../domain/types";

export async function listMemories(): Promise<Memory[]> {
  return (await (await getDb()).getAllFromIndex("memories", "by-date")).reverse();
}
export async function getMemory(id: ID): Promise<Memory | undefined> {
  return (await getDb()).get("memories", id);
}
export async function putMemory(m: Memory): Promise<void> {
  await (await getDb()).put("memories", m);
  emitDbChanged("memories");
}
export async function deleteMemory(id: ID): Promise<void> {
  await (await getDb()).delete("memories", id);
  emitDbChanged("memories");
}
