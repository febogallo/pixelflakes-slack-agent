import type { DBSchema, IDBPDatabase } from "idb";
import type {
  CareLog,
  CareTask,
  ChatMessage,
  ChatThread,
  Diagnosis,
  Garden,
  JournalEntry,
  Memory,
  MetaRecords,
  Photo,
  Plant,
  ScanRecord,
  TreatmentPlan,
  WishlistItem,
} from "../domain/types";

export const DB_NAME = "verdia";
export const DB_VERSION = 1;

export interface VerdiaDB extends DBSchema {
  gardens: { key: string; value: Garden; indexes: { "by-sort": number } };
  plants: { key: string; value: Plant; indexes: { "by-garden": string; "by-created": string } };
  photos: { key: string; value: Photo; indexes: { "by-plant": string } };
  careTasks: { key: string; value: CareTask; indexes: { "by-plant": string; "by-due": string } };
  careLogs: { key: string; value: CareLog; indexes: { "by-plant": string; "by-at": string } };
  journal: { key: string; value: JournalEntry; indexes: { "by-plant": string; "by-date": string } };
  diagnoses: { key: string; value: Diagnosis; indexes: { "by-plant": string } };
  treatmentPlans: { key: string; value: TreatmentPlan; indexes: { "by-plant": string } };
  scans: { key: string; value: ScanRecord; indexes: { "by-created": string } };
  chatThreads: { key: string; value: ChatThread; indexes: { "by-updated": string } };
  chatMessages: {
    key: string;
    value: ChatMessage;
    indexes: { "by-thread": string; "by-thread-created": [string, string] };
  };
  wishlist: { key: string; value: WishlistItem; indexes: { "by-added": string } };
  memories: { key: string; value: Memory; indexes: { "by-date": string } };
  meta: { key: keyof MetaRecords; value: MetaRecords[keyof MetaRecords] };
}

export type StoreName = keyof VerdiaDB;

/** Data stores in export/delete order (meta handled separately). */
export const DATA_STORES = [
  "gardens",
  "plants",
  "photos",
  "careTasks",
  "careLogs",
  "journal",
  "diagnoses",
  "treatmentPlans",
  "scans",
  "chatThreads",
  "chatMessages",
  "wishlist",
  "memories",
  "meta",
] as const satisfies readonly StoreName[];

export function upgrade(db: IDBPDatabase<VerdiaDB>): void {
  db.createObjectStore("gardens", { keyPath: "id" }).createIndex("by-sort", "sortOrder");
  const plants = db.createObjectStore("plants", { keyPath: "id" });
  plants.createIndex("by-garden", "gardenId");
  plants.createIndex("by-created", "createdAt");
  db.createObjectStore("photos", { keyPath: "id" }).createIndex("by-plant", "plantId");
  const tasks = db.createObjectStore("careTasks", { keyPath: "id" });
  tasks.createIndex("by-plant", "plantId");
  tasks.createIndex("by-due", "nextDue");
  const logs = db.createObjectStore("careLogs", { keyPath: "id" });
  logs.createIndex("by-plant", "plantId");
  logs.createIndex("by-at", "at");
  const journal = db.createObjectStore("journal", { keyPath: "id" });
  journal.createIndex("by-plant", "plantId");
  journal.createIndex("by-date", "date");
  db.createObjectStore("diagnoses", { keyPath: "id" }).createIndex("by-plant", "plantId");
  db.createObjectStore("treatmentPlans", { keyPath: "id" }).createIndex("by-plant", "plantId");
  db.createObjectStore("scans", { keyPath: "id" }).createIndex("by-created", "createdAt");
  db.createObjectStore("chatThreads", { keyPath: "id" }).createIndex("by-updated", "updatedAt");
  const msgs = db.createObjectStore("chatMessages", { keyPath: "id" });
  msgs.createIndex("by-thread", "threadId");
  msgs.createIndex("by-thread-created", ["threadId", "createdAt"]);
  db.createObjectStore("wishlist", { keyPath: "id" }).createIndex("by-added", "addedAt");
  db.createObjectStore("memories", { keyPath: "id" }).createIndex("by-date", "date");
  db.createObjectStore("meta");
}
