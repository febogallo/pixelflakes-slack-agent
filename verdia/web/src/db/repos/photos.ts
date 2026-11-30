import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { ID, Photo } from "../../domain/types";
import { nowISO, uuid } from "../../domain/dates";

export interface ProcessedImage {
  blob: Blob;
  thumb: Blob;
  base64: string;
  width: number;
  height: number;
}

export async function savePhoto(img: Pick<ProcessedImage, "blob" | "thumb" | "width" | "height">, plantId: ID | null): Promise<Photo> {
  const photo: Photo = {
    id: uuid(),
    plantId,
    blob: img.blob,
    thumb: img.thumb,
    width: img.width,
    height: img.height,
    takenAt: nowISO(),
  };
  await (await getDb()).put("photos", photo);
  emitDbChanged("photos");
  return photo;
}

export async function getPhoto(id: ID): Promise<Photo | undefined> {
  return (await getDb()).get("photos", id);
}

export async function listPhotosByPlant(plantId: ID): Promise<Photo[]> {
  return (await getDb()).getAllFromIndex("photos", "by-plant", plantId);
}

export async function setPhotoPlant(id: ID, plantId: ID | null): Promise<void> {
  const db = await getDb();
  const p = await db.get("photos", id);
  if (p) {
    await db.put("photos", { ...p, plantId });
    emitDbChanged("photos");
  }
}

export async function deletePhoto(id: ID): Promise<void> {
  await (await getDb()).delete("photos", id);
  emitDbChanged("photos");
}
