import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { ID, ScanRecord } from "../../domain/types";

export async function listScans(limit = 50): Promise<ScanRecord[]> {
  const rows = await (await getDb()).getAllFromIndex("scans", "by-created");
  return rows.reverse().slice(0, limit);
}
export async function getScan(id: ID): Promise<ScanRecord | undefined> {
  return (await getDb()).get("scans", id);
}
export async function putScan(s: ScanRecord): Promise<void> {
  await (await getDb()).put("scans", s);
  emitDbChanged("scans");
}
