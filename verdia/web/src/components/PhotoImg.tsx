import { usePhotoUrl } from "../hooks/usePhotoUrl";
import { Icon, type IconName } from "./Icon";

export function PhotoImg({
  photoId,
  variant = "thumb",
  alt = "",
  className,
  fallbackIcon = "garden",
  size,
}: {
  photoId: string | null | undefined;
  variant?: "thumb" | "full";
  alt?: string;
  className?: string;
  fallbackIcon?: IconName;
  size?: number;
}) {
  const url = usePhotoUrl(photoId, variant);
  if (url) return <img src={url} alt={alt} className={className} loading="lazy" draggable={false} />;
  return (
    <div className={"photo-ph " + (className ?? "")} role={alt ? "img" : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true}>
      <Icon name={fallbackIcon} size={size ?? 28} />
    </div>
  );
}
