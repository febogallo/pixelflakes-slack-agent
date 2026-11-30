import { openDB, type IDBPDatabase } from "idb";
import { DATA_STORES, DB_NAME, DB_VERSION, upgrade, type VerdiaDB } from "./schema";
import { emitDbChanged } from "./events";

let dbPromise: Promise<IDBPDatabase<VerdiaDB>> | null = null;

export function getDb(): Promise<IDBPDatabase<VerdiaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<VerdiaDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        upgrade(db);
      },
    });
  }
  return dbPromise;
}

/** Tests: close and forget the singleton, optionally deleting the database. */
export async function resetDb(deleteDatabase = true): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
  if (deleteDatabase) {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.deleteDatabase(DB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      req.onblocked = () => resolve();
    });
  }
}

// ---------- Export / import / delete all ----------

const BLOB_TAG = "__blob__";
interface BlobJson {
  [BLOB_TAG]: true;
  type: string;
  data: string; // base64
}

async function blobToBase64(blob: Blob): Promise<string> {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(bin);
}

function base64ToBlob(b64: string, type: string): Blob {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

async function encodeValue(v: unknown): Promise<unknown> {
  if (v instanceof Blob) {
    const j: BlobJson = { [BLOB_TAG]: true, type: v.type, data: await blobToBase64(v) };
    return j;
  }
  if (Array.isArray(v)) return Promise.all(v.map(encodeValue));
  if (v && typeof v === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(v)) out[k] = await encodeValue(val);
    return out;
  }
  return v;
}

function decodeValue(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(decodeValue);
  if (v && typeof v === "object") {
    const o = v as Record<string, unknown>;
    if (o[BLOB_TAG] === true) return base64ToBlob(String(o.data), String(o.type));
    const out: Record<string, unknown> = {};
    for (const [k, val] of Object.entries(o)) out[k] = decodeValue(val);
    return out;
  }
  return v;
}

export interface ExportFile {
  app: "verdia";
  version: 1;
  exportedAt: string;
  settings: unknown;
  usage: unknown;
  stores: Record<string, unknown[]>;
  meta: Array<{ key: string; value: unknown }>;
}

export async function exportAll(): Promise<ExportFile> {
  const db = await getDb();
  const stores: Record<string, unknown[]> = {};
  for (const name of DATA_STORES) {
    if (name === "meta") continue;
    const rows = await db.getAll(name);
    stores[name] = (await Promise.all(rows.map(encodeValue))) as unknown[];
  }
  const keys = await db.getAllKeys("meta");
  const meta: ExportFile["meta"] = [];
  for (const key of keys) meta.push({ key: String(key), value: await db.get("meta", key) });
  const read = (k: string) => {
    try {
      const raw = localStorage.getItem(k);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  };
  return {
    app: "verdia",
    version: 1,
    exportedAt: new Date().toISOString(),
    settings: read("verdia.settings"),
    usage: read("verdia.usage"),
    stores,
    meta,
  };
}

export class ImportError extends Error {}

/** Replace everything in the database with the contents of an export. */
export async function importAll(file: unknown): Promise<void> {
  const f = file as Partial<ExportFile> | null;
  if (!f || f.app !== "verdia" || f.version !== 1 || typeof f.stores !== "object" || !f.stores) {
    throw new ImportError("Not a Verdia export file");
  }
  const db = await getDb();
  const names = DATA_STORES.filter((n) => n !== "meta");
  const tx = db.transaction([...names, "meta"], "readwrite");
  await Promise.all([...names.map((n) => tx.objectStore(n).clear()), tx.objectStore("meta").clear()]);
  for (const n of names) {
    const rows = (f.stores[n] ?? []) as unknown[];
    for (const row of rows) {
      await tx.objectStore(n).put(decodeValue(row) as never);
    }
  }
  for (const m of f.meta ?? []) {
    await tx.objectStore("meta").put(m.value as never, m.key as never);
  }
  await tx.done;
  try {
    if (f.settings) localStorage.setItem("verdia.settings", JSON.stringify(f.settings));
    if (f.usage) localStorage.setItem("verdia.usage", JSON.stringify(f.usage));
  } catch {
    /* storage unavailable */
  }
  emitDbChanged("*");
}

export async function deleteAll(): Promise<void> {
  const db = await getDb();
  const names = DATA_STORES;
  const tx = db.transaction([...names], "readwrite");
  await Promise.all(names.map((n) => tx.objectStore(n).clear()));
  await tx.done;
  try {
    localStorage.removeItem("verdia.settings");
    localStorage.removeItem("verdia.usage");
    localStorage.removeItem("verdia.recentSearches");
  } catch {
    /* ignore */
  }
  emitDbChanged("*");
}
