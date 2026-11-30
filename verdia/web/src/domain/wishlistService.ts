import { getDb } from "../db/db";
import { putWishlist } from "../db/repos/wishlist";
import type { CareProfile, ID, ToxicitySummary, WishlistItem } from "./types";
import { nowISO, uuid } from "./dates";

export interface WishlistInput {
  commonName: string;
  scientificName: string | null;
  source: WishlistItem["source"];
  photoId?: ID | null;
  careProfile?: CareProfile | null;
  toxicity?: ToxicitySummary | null;
  note?: string;
  priority?: WishlistItem["priority"];
}

const norm = (s: string | null | undefined) => (s ?? "").trim().toLowerCase();

/** Adds a wishlist item unless the same species (scientific or common name) is already there. */
export async function addToWishlist(input: WishlistInput): Promise<{ item: WishlistItem; added: boolean }> {
  const db = await getDb();
  const all = await db.getAll("wishlist");
  const sci = norm(input.scientificName);
  const common = norm(input.commonName);
  const existing = all.find((w) => (sci && norm(w.scientificName) === sci) || norm(w.commonName) === common);
  if (existing) return { item: existing, added: false };
  const item: WishlistItem = {
    id: uuid(),
    commonName: input.commonName.trim(),
    scientificName: input.scientificName,
    note: input.note ?? "",
    photoId: input.photoId ?? null,
    careProfile: input.careProfile ?? null,
    toxicity: input.toxicity ?? null,
    priority: input.priority ?? "medium",
    source: input.source,
    addedAt: nowISO(),
  };
  await putWishlist(item);
  return { item, added: true };
}
