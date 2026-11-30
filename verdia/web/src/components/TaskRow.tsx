import { useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { CareTask, Plant } from "../domain/types";
import { logCare, skipTask, snoozeTask } from "../domain/care/careService";
import { checkMilestones } from "../domain/milestones";
import { dueDelta, fmtDate, CARE_ICON, reasonKeys } from "../lib/format";
import { Icon } from "./Icon";
import { PhotoImg } from "./PhotoImg";
import { useToast } from "../state/ToastContext";
import { useSettings } from "../state/SettingsContext";

const reduceMotion = () => typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

export function dueLabel(t: (k: string, o?: Record<string, unknown>) => string, nextDue: string, today: string, locale: string): string {
  const d = dueDelta(nextDue, today);
  if (d < 0) return t("care.overdueBy", { count: -d });
  if (d === 0) return t("care.dueToday");
  if (d === 1) return t("care.dueTomorrow");
  return t("care.dueOn", { date: fmtDate(nextDue, locale, { weekday: "short", day: "numeric", month: "short" }) });
}

export function TaskRow({
  task,
  plant,
  today,
  showPlant = true,
  actions = true,
  readOnlyReason,
  extra,
}: {
  task: CareTask;
  plant: Plant;
  today: string;
  showPlant?: boolean;
  actions?: boolean;
  readOnlyReason?: string;
  extra?: ReactNode;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { settings } = useSettings();
  const [leaving, setLeaving] = useState(false);
  const [busy, setBusy] = useState(false);
  const overdue = task.status === "active" && task.nextDue < today;
  const title =
    task.origin === "treatment" && task.treatment ? task.treatment.title : t(`care.type.${task.type}`);
  const reasons = reasonKeys(task);

  const done = async () => {
    if (busy) return;
    setBusy(true);
    setLeaving(true);
    if (!reduceMotion()) await new Promise((r) => setTimeout(r, 260));
    try {
      const res = await logCare(plant.id, task.type, { taskId: task.id });
      toast(t("care.doneToast", { name: plant.nickname }));
      if (res.treatmentCompleted) toast(t("care.treatmentFinished"));
      void checkMilestones();
    } catch {
      toast(t("errors.generic"));
    } finally {
      // Rows that stay mounted (plant Care tab, "Coming up") must become visible again with the new due date.
      setLeaving(false);
      setBusy(false);
    }
  };
  const shiftBy = async (kind: "skip" | "snooze") => {
    if (busy) return;
    setBusy(true);
    try {
      if (kind === "skip") await skipTask(task.id);
      else await snoozeTask(task.id);
      toast(t(kind === "skip" ? "care.skippedToast" : "care.snoozedToast", { name: plant.nickname }));
    } catch {
      toast(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={"task" + (leaving ? " task--leaving" : "") + (overdue ? " task--overdue" : "")}>
      <div className="task__main">
        <Link to={`/plant/${plant.id}`} className="task__thumb" aria-label={plant.nickname}>
          <PhotoImg photoId={plant.coverPhotoId} />
        </Link>
        <div className="task__body">
          <div className="task__title">
            <span className="task__icon" aria-hidden="true">
              <Icon name={CARE_ICON[task.type]} size={18} strokeWidth={2.2} />
            </span>
            <strong className="truncate">{title}</strong>
          </div>
          <div className="task__sub truncate">
            {showPlant && <span>{plant.nickname}</span>}
            {showPlant && <span aria-hidden="true"> · </span>}
            <span className={overdue ? "task__overdue" : ""}>{dueLabel(t, task.nextDue, today, settings.locale)}</span>
          </div>
          {(reasons.length > 0 || task.treatment) && (
            <div className="task__chips">
              {task.treatment && <span className="tag tag--clay">{t("care.treatmentTag")}</span>}
              {reasons.map((k) => (
                <span key={k} className="tag">
                  {t(k)}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      {actions && task.status === "active" && (
        <div className="task__actions">
          <button type="button" className="btn btn--sm task__done" onClick={done} disabled={busy} aria-label={t("care.doneFor", { task: title, name: plant.nickname })}>
            <Icon name="check" size={18} strokeWidth={2.6} />
            {t("care.done")}
          </button>
          <button type="button" className="btn btn--sm btn--soft" onClick={() => shiftBy("snooze")} disabled={busy} aria-label={t("care.snoozeFor", { task: title, name: plant.nickname })}>
            <Icon name="clock" size={17} />
            {t("care.snooze")}
          </button>
          <button type="button" className="btn btn--sm btn--ghost" onClick={() => shiftBy("skip")} disabled={busy} aria-label={t("care.skipFor", { task: title, name: plant.nickname })}>
            {t("care.skip")}
          </button>
        </div>
      )}
      {readOnlyReason && <div className="task__note small muted">{readOnlyReason}</div>}
      {extra}
    </li>
  );
}
