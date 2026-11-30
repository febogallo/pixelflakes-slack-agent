import { useTranslation } from "react-i18next";
import type { QuotaFeature } from "../domain/types";
import { FREE_LIMITS } from "../domain/quota";
import { useQuota } from "../hooks/useQuota";
import { fmtDate } from "../lib/format";

const WINDOW: Record<QuotaFeature, "week" | "day"> = { identify: "week", diagnose: "week", quickScan: "week", chat: "day" };

/** "2 of 3 left this week" / "Premium: unlimited" / "None left, resets 8 Dec". */
export function QuotaBadge({ feature }: { feature: QuotaFeature }) {
  const { t, i18n } = useTranslation();
  const q = useQuota(feature);
  const total = FREE_LIMITS[feature];
  let text: string;
  if (q.remaining == null) text = t("scan.quota.unlimited");
  else if (q.remaining === 0) text = t("scan.quota.none", { date: fmtDate(q.resetsOn, i18n.language) });
  else text = t(`scan.quota.left_${WINDOW[feature]}`, { left: q.remaining, total });
  return (
    <span className={"tag" + (q.remaining === 0 ? " tag--clay" : q.remaining == null ? " tag--ok" : "")} data-testid={`quota-${feature}`}>
      {text}
    </span>
  );
}
