import { getDb } from "../db";
import { emitDbChanged } from "../events";
import type { ID, WishlistItem } from "../../domain/types";

export async function listWishlist(): Promise<WishlistItem[]> {
  return (await (await getDb()).getAllFromIndex("wishlist", "by-added")).reverse();
}
export async function putWishlist(w: WishlistItem): Promise<void> {
  await (await getDb()).put("wishlist", w);
  emitDbChanged("wishlist");
}
export async function deleteWishlist(id: ID): Promise<void> {
  await (await getDb()).delete("wishlist", id);
  emitDbChanged("wishlist");
}
