import { useEffect, useState } from "react";
import { getPhoto } from "../db/repos/photos";

/** Object URL for a stored photo (thumb or full size). Revoked on unmount. */
export function usePhotoUrl(photoId: string | null | undefined, variant: "thumb" | "full" = "thumb"): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    let created: string | null = null;
    setUrl(null);
    if (!photoId) return;
    getPhoto(photoId)
      .then((p) => {
        if (!alive || !p) return;
        created = URL.createObjectURL(variant === "thumb" ? p.thumb : p.blob);
        setUrl(created);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [photoId, variant]);
  return url;
}
