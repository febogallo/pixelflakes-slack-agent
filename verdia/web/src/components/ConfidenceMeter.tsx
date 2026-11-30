import { useTranslation } from "react-i18next";

/** Horizontal confidence bar with a percentage and a status label (SPEC 2.3 identify). */
export function ConfidenceMeter({
  value,
  label,
  tone,
}: {
  value: number;
  label?: string;
  tone?: "ok" | "warn" | "low";
}) {
  const { t } = useTranslation();
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 100);
  const kind = tone ?? (value >= 0.75 ? "ok" : value >= 0.5 ? "warn" : "low");
  return (
    <div className="conf" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={t("scan.confidence")} data-testid="confidence-meter">
      <div className="conf__bar" aria-hidden="true">
        <div className={`conf__fill conf__fill--${kind}`} style={{ width: `${pct}%` }} />
      </div>
      <div className="conf__text">
        <strong>{pct}%</strong>
        {label && <span className="small muted">{label}</span>}
      </div>
    </div>
  );
}
