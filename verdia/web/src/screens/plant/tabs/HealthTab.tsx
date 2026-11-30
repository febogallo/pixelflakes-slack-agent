import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { PlantData } from "../../../hooks/usePlant";
import type { HealthStatus } from "../../../domain/types";
import { getDb } from "../../../db/db";
import { emitDbChanged } from "../../../db/events";
import { updatePlant } from "../../../domain/plantService";
import { checkMilestones } from "../../../domain/milestones";
import { nowISO, today as todayFn, uuid } from "../../../domain/dates";
import { ConfirmSheet } from "../../../components/Sheet";
import { Icon } from "../../../components/Icon";
import { HealthBadge } from "../../../components/HealthBadge";
import { fmtDate } from "../../../lib/format";
import { useSettings } from "../../../state/SettingsContext";
import { useToast } from "../../../state/ToastContext";

const STATES: HealthStatus[] = ["thriving", "ok", "needs_attention", "sick", "recovering"];

export default function HealthTab({ data }: { data: PlantData }) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const toast = useToast();
  const { plant, diagnoses, plans } = data;
  const [confirm, setConfirm] = useState(false);
  const activeDiag = diagnoses.find((d) => d.status === "active");
  const activePlan = plans.find((p) => p.status === "active");
  const pastDiag = diagnoses.filter((d) => d !== activeDiag);

  const setHealth = async (h: HealthStatus) => {
    if (h === plant.health) return;
    await updatePlant(plant.id, { health: h });
    const db = await getDb();
    await db.put("journal", {
      id: uuid(), plantId: plant.id, date: todayFn(), kind: "health", text: null, photoIds: [],
      health: h, heightCm: null, diagnosisId: null, createdAt: nowISO(),
    });
    emitDbChanged("journal");
    toast(t("health.updated"));
  };

  const markRecovered = async () => {
    const db = await getDb();
    const now = nowISO();
    const tx = db.transaction(["plants", "diagnoses", "treatmentPlans", "careTasks", "journal"], "readwrite");
    await tx.objectStore("plants").put({ ...plant, health: "thriving", updatedAt: now });
    for (const dg of diagnoses.filter((x) => x.status === "active")) {
      await tx.objectStore("diagnoses").put({ ...dg, status: "resolved", resolvedAt: now });
    }
    for (const pl of plans.filter((x) => x.status === "active")) {
      await tx.objectStore("treatmentPlans").put({ ...pl, status: "completed", completedAt: now });
      for (const s of pl.steps) {
        const task = s.taskId ? await tx.objectStore("careTasks").get(s.taskId) : undefined;
        if (task && task.status !== "completed") await tx.objectStore("careTasks").put({ ...task, status: "completed", updatedAt: now });
      }
    }
    await tx.objectStore("journal").put({
      id: uuid(), plantId: plant.id, date: todayFn(), kind: "health", text: t("health.recoveredNote"), photoIds: [],
      health: "thriving", heightCm: null, diagnosisId: null, createdAt: now,
    });
    await tx.done;
    emitDbChanged("*");
    setConfirm(false);
    toast(t("health.recoveredToast", { name: plant.nickname }));
    void checkMilestones(["plant_recovered"]);
  };

  return (
    <>
      <section className="card stack" style={{ gap: 10 }}>
        <div className="row row--between">
          <h2 className="card__title" style={{ margin: 0 }}>{t("health.current")}</h2>
          <HealthBadge health={plant.health} />
        </div>
        <div className="chip-wrap" role="radiogroup" aria-label={t("health.current")}>
          {STATES.map((s) => (
            <button key={s} type="button" role="radio" aria-checked={plant.health === s} className="chip" onClick={() => setHealth(s)}>
              {t(`health.${s}`)}
            </button>
          ))}
        </div>
      </section>

      {activeDiag && activePlan ? (
        <section className="card stack" style={{ gap: 10 }} aria-label={t("health.activeDiagnosis")}>
          <div className="row row--between">
            <h2 className="card__title" style={{ margin: 0 }}>{activePlan.title}</h2>
            <span className="tag tag--clay">{t("health.active")}</span>
          </div>
          <p className="muted small">{activePlan.summary}</p>
          <ol className="steps">
            {activePlan.steps.map((s) => {
              const done = s.completedOccurrences >= s.occurrences;
              return (
                <li key={s.order} className={done ? "steps__done" : ""}>
                  <span className="steps__check" aria-hidden="true">{done ? <Icon name="check" size={16} strokeWidth={3} /> : s.order}</span>
                  <div>
                    <strong>{s.title}</strong>
                    <span className="small muted" style={{ display: "block" }}>{s.instructions}</span>
                    <span className="small">{t("health.stepProgress", { done: s.completedOccurrences, total: s.occurrences })}</span>
                    {done && <span className="sr-only">{t("health.stepDone")}</span>}
                  </div>
                </li>
              );
            })}
          </ol>
          <button type="button" className="btn btn--soft" onClick={() => setConfirm(true)}>
            <Icon name="heart" size={20} /> {t("health.markRecovered")}
          </button>
        </section>
      ) : (
        <section className="card center stack" style={{ gap: 8 }}>
          <p>{t("health.noActive")}</p>
          {plant.health === "recovering" && (
            <button type="button" className="btn btn--soft" onClick={() => setConfirm(true)}>
              <Icon name="heart" size={20} /> {t("health.markRecovered")}
            </button>
          )}
        </section>
      )}

      <Link to={`/scan/diagnose?plantId=${plant.id}`} className="btn btn--block">
        <Icon name="treatment" size={20} /> {t("health.diagnoseAgain")}
      </Link>

      {pastDiag.length > 0 && (
        <>
          <h2 className="section-title">{t("health.past")}</h2>
          <ul className="history">
            {pastDiag.map((d) => {
              const issue = d.result.primaryIssueIndex != null ? d.result.issues[d.result.primaryIssueIndex] : null;
              return (
                <li key={d.id}>
                  <span className="history__icon" aria-hidden="true"><Icon name="treatment" size={18} /></span>
                  <span className="grow">
                    {issue?.name ?? t("health.healthyResult")} <span className="muted">· {t(`health.diagStatus.${d.status}`)}</span>
                  </span>
                  <time className="small muted" dateTime={d.createdAt}>{fmtDate(d.createdAt.slice(0, 10), settings.locale)}</time>
                </li>
              );
            })}
          </ul>
        </>
      )}

      <ConfirmSheet
        open={confirm}
        title={t("health.recoveredTitle", { name: plant.nickname })}
        text={t("health.recoveredText")}
        confirmLabel={t("health.markRecovered")}
        onConfirm={markRecovered}
        onCancel={() => setConfirm(false)}
      />
    </>
  );
}
