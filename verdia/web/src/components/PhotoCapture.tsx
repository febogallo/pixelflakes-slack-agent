import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { useCamera } from "../hooks/useCamera";
import { Icon } from "./Icon";
import { Moss } from "./Moss";

export interface CapturedPhoto {
  id: string;
  url: string;
}

/**
 * Camera + upload capture (SPEC 2.3). Live camera when getUserMedia works, always an "Upload photo" file input
 * (the fallback and what the e2e uses). Up to `max` photos with a thumb strip.
 */
export function PhotoCapture({
  max,
  photos,
  onAdd,
  onRemove,
  disabled,
  hint,
  busy,
}: {
  max: number;
  photos: CapturedPhoto[];
  onAdd: (file: Blob) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
  hint: string;
  busy?: boolean;
}) {
  const { t } = useTranslation();
  const cam = useCamera(true);
  const fileRef = useRef<HTMLInputElement>(null);
  const full = photos.length >= max;
  const live = cam.state === "ready";

  const shutter = async () => {
    const b = await cam.snap();
    if (b) onAdd(b);
  };

  return (
    <div className="capture">
      <div className={"viewfinder" + (live ? " viewfinder--live" : "")}>
        <video ref={cam.videoRef} className="viewfinder__video" playsInline muted aria-label={t("scan.cameraPreview")} hidden={!live} />
        {!live && (
          <div className="viewfinder__fallback" role="status">
            <Moss mood={cam.state === "starting" ? "thinking" : "happy"} size={84} decorative />
            <p>
              {cam.state === "starting"
                ? t("scan.camera.starting")
                : cam.state === "denied"
                  ? t("scan.camera.denied")
                  : t("scan.camera.unavailable")}
            </p>
          </div>
        )}
        <p className="viewfinder__hint">{hint}</p>
        {live && (
          <button type="button" className="shutter" onClick={shutter} disabled={disabled || full || busy} aria-label={t("scan.shutter")}>
            <span />
          </button>
        )}
      </div>

      <div className="capture__row">
        <label className={"btn btn--secondary" + (disabled || full ? " is-disabled" : "")}>
          <Icon name="upload" size={20} /> {photos.length ? t("scan.addAngle") : t("scan.upload")}
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="sr-only"
            data-testid="photo-input"
            disabled={disabled || full}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) onAdd(f);
            }}
          />
        </label>
        {max > 1 && (
          <span className="small muted" aria-live="polite">
            {t("scan.photoCount", { n: photos.length, max })}
          </span>
        )}
      </div>

      {photos.length > 0 && (
        <ul className="thumbs" aria-label={t("scan.photos")}>
          {photos.map((p, i) => (
            <li key={p.id} className="thumbs__item">
              <img src={p.url} alt={t("scan.photoN", { n: i + 1 })} />
              <button type="button" className="thumbs__x" onClick={() => onRemove(p.id)} disabled={disabled} aria-label={t("scan.removePhoto", { n: i + 1 })}>
                <Icon name="close" size={14} strokeWidth={3} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
