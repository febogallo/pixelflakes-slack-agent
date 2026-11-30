import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PlantData } from "../../../hooks/usePlant";
import type { CareTask } from "../../../domain/types";
import { TaskRow } from "../../../components/TaskRow";
import { Sheet } from "../../../components/Sheet";
import { Icon } from "../../../components/Icon";
import { setUserInterval, pauseTask, resumeTask } from "../../../domain/care/careService";
import { today as todayFn } from "../../../domain/dates";
import { fmtDate, CARE_ICON } from "../../../lib/format";
import { useSettings } from "../../../state/SettingsContext";
import { useToast } from "../../../state/ToastContext";

function ScheduleEditor({ task, onClose }: { task: CareTask | null; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [val, setVal] = useState<string>("");
  const [lastId, setLastId] = useState<string | null>(null);
  if (task && task.id !== lastId) {
    setLastId(task.id);
    setVal(String(task.userIntervalDays ?? task.baseIntervalDays ?? ""));
  }
  if (!task) return null;
  const canInterval = task.baseIntervalDays != null && task.origin !== "treatment";
  const n = Number(val);
  const valid = Number.isInteger(n) && n >= 1 && n <= 365;
  const paused = task.status === "paused";
  return (
    <Sheet open onClose={onClose} title={t("care.editSchedule")}>
      <div className="stack">
        <p className="muted small">{t(`care.type.${task.type}`)} · {t("care.recommended", { count: task.baseIntervalDays ?? 0 })}</p>
        {canInterval && (
          <div className="field">
            <label htmlFor="sched-int">{t("care.everyDays")}</label>
            <input id="sched-int" className="input" type="number" inputMode="numeric" min={1} max={365} value={val} onChange={(e) => setVal(e.target.value)} aria-invalid={!valid} />
            <span className="field__hint">{t("care.overrideHint")}</span>
          </div>
        )}
        <div className="form-actions">
          {canInterval && (
            <button
              type="button"
              className="btn"
              disabled={!valid}
              onClick={async () => {
                await setUserInterval(task.id, n);
                toast(t("common.saved"));
                onClose();
              }}
            >
              {t("common.save")}
            </button>
          )}
          {canInterval && task.userIntervalDays != null && (
            <button
              type="button"
              className="btn btn--secondary"
              onClick={async () => {
                await setUserInterval(task.id, null);
                onClose();
              }}
            >
              {t("care.resetInterval")}
            </button>
          )}
          <button
            type="button"
            className="btn btn--secondary"
            onClick={async () => {
              if (paused && task.pausedReason !== "dormancy") await resumeTask(task.id);
              else if (paused) await resumeTask(task.id);
              else await pauseTask(task.id);
              onClose();
            }}
          >
            {paused ? t("care.resume") : t("care.pause")}
          </button>
        </div>
      </div>
    </Sheet>
  );
}

export default function CareTab({ data }: { data: PlantData }) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const [editing, setEditing] = useState<CareTask | null>(null);
  const today = todayFn();
  const { plant, tasks, logs } = data;
  const live = tasks.filter((x) => x.status !== "completed");
  const schedule = live.filter((x) => x.origin !== "treatment");
  const treatment = live.filter((x) => x.origin === "treatment");
  const p = plant.careProfile;

  const intervalLine = (task: CareTask) => {
    if (task.intervalDays == null) return t("care.oneOff");
    const base = task.userIntervalDays ?? task.baseIntervalDays;
    return base != null && base !== task.intervalDays
      ? t("care.intervalAdjusted", { interval: task.intervalDays, base })
      : t("care.interval", { interval: task.intervalDays });
  };

  const renderTask = (task: CareTask) => (
    <TaskRow
      key={task.id}
      task={task}
      plant={plant}
      today={today}
      showPlant={false}
      readOnlyReason={
        task.status === "paused"
          ? task.pausedReason === "dormancy"
            ? t("care.pausedDormancy", { date: fmtDate(task.nextDue, settings.locale) })
            : t("care.pausedUser")
          : undefined
      }
      extra={
        <div className="task__foot">
          <span className="small muted">
            {intervalLine(task)}
            {task.userIntervalDays != null && ` · ${t("care.customized")}`}
          </span>
          <button type="button" className="link-btn small" onClick={() => setEditing(task)}>
            {t("care.editSchedule")}
          </button>
        </div>
      }
    />
  );

  return (
    <>
      <h2 className="section-title">{t("care.schedule")}</h2>
      {schedule.length === 0 ? (
        <p className="muted">{t("care.noTasks")}</p>
      ) : (
        <ul className="tasklist">{schedule.map(renderTask)}</ul>
      )}

      {treatment.length > 0 && (
        <>
          <h2 className="section-title">{t("care.treatments")}</h2>
          <ul className="tasklist">{treatment.map(renderTask)}</ul>
        </>
      )}

      <h2 className="section-title">{t("care.history")}</h2>
      {logs.length === 0 ? (
        <p className="muted">{t("care.noHistory")}</p>
      ) : (
        <ul className="history" data-testid="care-history">
          {logs.slice(0, 20).map((l) => (
            <li key={l.id}>
              <span className="history__icon" aria-hidden="true"><Icon name={CARE_ICON[l.type]} size={18} /></span>
              <span className="grow">
                {t(`care.type.${l.type}`)} · <span className="muted">{t(`care.action.${l.action}`)}</span>
                {l.source === "chat" && <span className="tag" style={{ marginLeft: 6 }}>Moss</span>}
                {l.note && <span className="small muted" style={{ display: "block" }}>{l.note}</span>}
              </span>
              <time className="small muted" dateTime={l.forDate}>{fmtDate(l.forDate, settings.locale)}</time>
            </li>
          ))}
        </ul>
      )}

      <h2 className="section-title">{t("care.profile")}</h2>
      <dl className="facts">
        <div><dt>{t("care.light")}</dt><dd>{t(`light.${p.light}`)} · {p.lightLuxMin}–{p.lightLuxMax} lux</dd></div>
        <div><dt>{t("care.water")}</dt><dd>{t("care.interval", { interval: p.waterIntervalDays })}{p.waterNotes ? ` · ${p.waterNotes}` : ""}</dd></div>
        <div><dt>{t("care.humidity")}</dt><dd>{t(`care.humidityLevel.${p.humidity}`)}</dd></div>
        <div><dt>{t("care.temp")}</dt><dd>{p.tempMinC}–{p.tempMaxC} °C</dd></div>
        <div><dt>{t("care.soil")}</dt><dd>{p.soil}</dd></div>
        <div><dt>{t("care.difficulty")}</dt><dd>{t(`care.difficultyLevel.${p.difficulty}`)}</dd></div>
      </dl>
      {p.tips.length > 0 && (
        <ul className="tips">
          {p.tips.map((tip, i) => <li key={i}>{tip}</li>)}
        </ul>
      )}

      <ScheduleEditor task={editing} onClose={() => setEditing(null)} />
    </>
  );
}
