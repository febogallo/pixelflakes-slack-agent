import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { CareTask, Plant } from "../domain/types";
import { HealthBadge } from "./HealthBadge";
import { PhotoImg } from "./PhotoImg";
import { Icon } from "./Icon";
import { dueDelta, CARE_ICON } from "../lib/format";

/** The soonest active task, shown as "Water in 2 d". */
export function nextTaskOf(tasks: CareTask[]): CareTask | undefined {
  return tasks.filter((t) => t.status === "active").sort((a, b) => (a.nextDue < b.nextDue ? -1 : 1))[0];
}

export function PlantCard({ plant, next, today }: { plant: Plant; next?: CareTask; today: string }) {
  const { t } = useTranslation();
  let nextText: string | null = null;
  if (next) {
    const d = dueDelta(next.nextDue, today);
    const label = next.origin === "treatment" && next.treatment ? next.treatment.title : t(`care.type.${next.type}`);
    nextText = d < 0 ? t("garden.nextOverdue", { task: label }) : d === 0 ? t("garden.nextToday", { task: label }) : t("garden.nextIn", { task: label, count: d });
  }
  const overdue = !!next && next.nextDue <= today;
  return (
    <Link to={`/plant/${plant.id}`} className="pcard">
      <div className="pcard__photo">
        <PhotoImg photoId={plant.coverPhotoId} variant="thumb" alt="" fallbackIcon="garden" size={44} />
        <div className="pcard__health">
          <HealthBadge health={plant.health} />
        </div>
      </div>
      <div className="pcard__body">
        <strong className="pcard__name truncate">{plant.nickname}</strong>
        <span className="pcard__species truncate italic">{plant.scientificName ?? plant.commonName}</span>
        {nextText && (
          <span className={"pcard__next" + (overdue ? " pcard__next--due" : "")}>
            <Icon name={CARE_ICON[next!.type]} size={14} strokeWidth={2.4} />
            {nextText}
          </span>
        )}
      </div>
    </Link>
  );
}
