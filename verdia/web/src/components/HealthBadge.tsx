import { useTranslation } from "react-i18next";
import type { HealthStatus } from "../domain/types";
import { Icon } from "./Icon";
import { HEALTH_ICON } from "../lib/format";

export function HealthBadge({ health }: { health: HealthStatus }) {
  const { t } = useTranslation();
  return (
    <span className={`health health--${health}`}>
      <Icon name={HEALTH_ICON[health]} size={14} strokeWidth={2.4} />
      {t(`health.${health}`)}
    </span>
  );
}
