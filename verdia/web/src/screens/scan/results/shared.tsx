import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { ScanRecord, ToxLevel } from "../../../domain/types";
import { PhotoImg } from "../../../components/PhotoImg";
import { Moss, type MossMood } from "../../../components/Moss";
import { Icon, type IconName } from "../../../components/Icon";

export interface ResultProps<R> {
  result: R;
  scan: ScanRecord;
  /** Demo image URL (the demo has no stored photo). */
  photoSrc?: string | null;
  /** Demo: the Demo screen provides the call-to-action buttons. */
  demo?: boolean;
  onAgain?: () => void;
}

export function ResultPhoto({ scan, photoSrc }: { scan: ScanRecord; photoSrc?: string | null }) {
  const { t } = useTranslation();
  if (photoSrc) return <img className="result__photo" src={photoSrc} alt={t("scan.demoPhotoAlt")} />;
  if (!scan.photoIds.length) return null;
  return <PhotoImg photoId={scan.photoIds[0]} variant="full" alt={t("scan.yourPhoto")} className="result__photo" size={44} />;
}

export function Banner({ tone = "info", icon = "info", children, role }: { tone?: "info" | "warn" | "danger" | "ok"; icon?: IconName; children: ReactNode; role?: "alert" | "status" }) {
  return (
    <div className={`banner banner--${tone}`} role={role}>
      <Icon name={icon} size={20} />
      <div>{children}</div>
    </div>
  );
}

/** Friendly "this isn't a plant" / "can't tell" panel with a retake action. */
export function NotPlant({ onAgain, text }: { onAgain?: () => void; text?: string }) {
  const { t } = useTranslation();
  return (
    <div className="empty" data-testid="not-plant">
      <Moss mood="thinking" size={104} decorative />
      <h2>{t("scan.notPlant.title")}</h2>
      <p>{text ?? t("scan.notPlant.text")}</p>
      {onAgain && (
        <div className="empty__actions">
          <button type="button" className="btn" onClick={onAgain}>
            {t("scan.again")}
          </button>
        </div>
      )}
    </div>
  );
}

export function toxTag(level: ToxLevel): string {
  return level === "non_toxic" ? "tag tag--ok" : level === "mild" ? "tag" : level === "unknown" ? "tag" : "tag tag--danger";
}

export function ToxBadge({ level }: { level: ToxLevel }) {
  const { t } = useTranslation();
  return <span className={toxTag(level)}>{t(`tox.${level}`)}</span>;
}

export function mossForHealth(h: "healthy" | "minor_issues" | "sick" | "critical"): MossMood {
  return h === "healthy" ? "happy" : h === "minor_issues" ? "thinking" : "worried";
}
