import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Moss, type MossMood } from "./Moss";

export function Skeleton({ h = 16, w = "100%", r }: { h?: number; w?: number | string; r?: number }) {
  return <div className="skeleton" style={{ height: h, width: w, borderRadius: r }} aria-hidden="true" />;
}

export function SkeletonList({ rows = 3, h = 84 }: { rows?: number; h?: number }) {
  const { t } = useTranslation();
  return (
    <div className="stack" role="status" aria-busy="true" aria-label={t("common.loading")}>
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} h={h} r={18} />
      ))}
    </div>
  );
}

export function EmptyState({
  mood = "happy",
  title,
  text,
  children,
}: {
  mood?: MossMood;
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Moss mood={mood} size={112} decorative />
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {children && <div className="empty__actions">{children}</div>}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message?: string; onRetry?: () => void }) {
  const { t } = useTranslation();
  return (
    <div className="empty" role="alert">
      <Moss mood="worried" size={104} decorative />
      <h2>{t("errors.generic")}</h2>
      <p>{message ?? t("errors.genericText")}</p>
      {onRetry && (
        <div className="empty__actions">
          <button type="button" className="btn" onClick={onRetry}>
            {t("common.retry")}
          </button>
        </div>
      )}
    </div>
  );
}
