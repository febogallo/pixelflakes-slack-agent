import { getDb } from "../db";
import type { MetaRecords } from "../../domain/types";

export async function getMeta<K extends keyof MetaRecords>(key: K): Promise<MetaRecords[K] | undefined> {
  return (await (await getDb()).get("meta", key)) as MetaRecords[K] | undefined;
}
export async function setMeta<K extends keyof MetaRecords>(key: K, value: MetaRecords[K]): Promise<void> {
  await (await getDb()).put("meta", value, key);
}
