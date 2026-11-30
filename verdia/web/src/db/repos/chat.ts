import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { ChatMessage, ChatThread, ID } from "../../domain/types";

export async function listThreads(): Promise<ChatThread[]> {
  const rows = await (await getDb()).getAllFromIndex("chatThreads", "by-updated");
  return rows.reverse();
}
export async function getThread(id: ID): Promise<ChatThread | undefined> {
  return (await getDb()).get("chatThreads", id);
}
export async function putThread(t: ChatThread): Promise<void> {
  await (await getDb()).put("chatThreads", t);
  emitDbChanged("chatThreads");
}
export async function listMessages(threadId: ID): Promise<ChatMessage[]> {
  const db = await getDb();
  return db.getAllFromIndex(
    "chatMessages",
    "by-thread-created",
    IDBKeyRange.bound([threadId, ""], [threadId, "￿"]),
  );
}
export async function putMessage(m: ChatMessage): Promise<void> {
  await (await getDb()).put("chatMessages", m);
  emitDbChanged("chatMessages");
}
export async function deleteThread(id: ID): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["chatThreads", "chatMessages"], "readwrite");
  const keys = await tx.objectStore("chatMessages").index("by-thread").getAllKeys(id);
  for (const k of keys) await tx.objectStore("chatMessages").delete(k);
  await tx.objectStore("chatThreads").delete(id);
  await tx.done;
  emitDbChanged("chatThreads");
  emitDbChanged("chatMessages");
}
