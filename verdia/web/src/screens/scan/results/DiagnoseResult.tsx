import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { DiagnoseResult } from "../../../api/types";
import { Icon, type IconName } from "../../../components/Icon";
import { Moss } from "../../../components/Moss";
import { ConfidenceMeter } from "../../../components/ConfidenceMeter";
import { PlantPickerSheet } from "../../../components/PlantPickerSheet";
import { startTreatment } from "../../../domain/treatment";
import { putDiagnosis } from "../../../db/repos/diagnoses";
import { putScan } from "../../../db/repos/scans";
import { checkMilestones } from "../../../domain/milestones";
import { nowISO, uuid } from "../../../domain/dates";
import { useToast } from "../../../state/ToastContext";
import { Banner, mossForHealth, NotPlant, ResultPhoto, type ResultProps } from "./shared";

const CAT_ICON: Record<string, IconName> = {
  fungal: "flask",
  bacterial: "flask",
  viral: "flask",
  pest: "warning",
  nutrient: "fertilize",
  watering: "drop",
  light: "sun",
  temperature: "sun",
  physical: "prune",
  other: "info",
};

export default function DiagnoseResultView({ result, scan, photoSrc, demo, onAgain }: ResultProps<DiagnoseResult>) {
  const { t } = useTranslation();
  const toast = useToast();
  const [picker, setPicker] = useState(false);
  const [busy, setBusy] = useState(false);
  const [startedFor, setStartedFor] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  if (!result.isPlant || result.status === "not_plant") {
    return (
      <div className="result stack">
        <ResultPhoto scan={scan} photoSrc={photoSrc} />
        <NotPlant onAgain={onAgain} />
      </div>
    );
  }
  const healthy = result.status === "healthy" || result.overallHealth === "healthy";
  const uncertain = result.status === "uncertain";
  const plan = result.treatmentPlan;

  const start = async (plantId: string) => {
    setPicker(false);
    if (!plan) return;
    setBusy(true);
    try {
      await startTreatment({ plantId, scanId: scan.id, photoIds: scan.photoIds, result });
      await putScan({ ...scan, plantId });
      setStartedFor(plantId);
      toast(t("scan.diagnose.started"));
      void checkMilestones();
    } catch {
      toast(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const saveOnly = async () => {
    if (scan.plantId) {
      await putDiagnosis({
        id: uuid(),
        plantId: scan.plantId,
        scanId: scan.id,
        photoIds: scan.photoIds,
        result,
        status: "active",
        treatmentPlanId: null,
        createdAt: nowISO(),
        resolvedAt: null,
      });
    }
    setSaved(true);
    toast(t("scan.diagnose.saved"));
  };

  return (
    <div className="result stack" data-testid="diagnose-result">
      <ResultPhoto scan={scan} photoSrc={photoSrc} />

      <section className={"card health-banner health-banner--" + result.overallHealth}>
        <Moss mood={mossForHealth(result.overallHealth)} size={72} decorative />
        <div className="grow">
          <p className="small muted">{t("scan.diagnose.overall")}</p>
          <h2 className="result__title">{t(`scan.diagnose.health.${result.overallHealth}`)}</h2>
          {result.plantGuess && <p className="small italic muted">{result.plantGuess.commonName}</p>}
        </div>
      </section>

      {(result.needsAnotherPhoto || result.photoTip) && (
        <Banner tone="warn" icon="camera" role="status">{result.photoTip ?? t("scan.diagnose.anotherPhoto")}</Banner>
      )}
      {uncertain && <Banner tone="warn" icon="info" role="status">{t("scan.diagnose.uncertain")}</Banner>}

      {healthy && result.issues.length === 0 && (
        <section className="card card--tint stack" style={{ gap: 6 }}>
          <h3 className="card__title">{t("scan.diagnose.healthyTitle")}</h3>
          <ul className="bullets">
            {[1, 2, 3].map((n) => <li key={n}>{t(`scan.diagnose.healthyTip${n}`)}</li>)}
          </ul>
        </section>
      )}

      {result.issues.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <h3 className="section-title">{t("scan.diagnose.issues")}</h3>
          <ul className="issues">
            {result.issues.map((issue, i) => (
              <li key={issue.name + i}>
                <details className="issue card card--flat" open={i === result.primaryIssueIndex}>
                  <summary>
                    <Icon name={CAT_ICON[issue.category] ?? "info"} size={22} />
                    <span className="grow">
                      <strong>{uncertain && i === result.primaryIssueIndex ? t("scan.diagnose.possible", { name: issue.name }) : issue.name}</strong>
                      <span className="small muted" style={{ display: "block" }}>{t(`scan.diagnose.category.${issue.category}`)}</span>
                    </span>
                    <span className="tag">{Math.round(issue.confidence * 100)}%</span>
                    <span className={"tag " + (issue.severity === "high" ? "tag--danger" : issue.severity === "medium" ? "tag--clay" : "")}>{t(`scan.diagnose.severity.${issue.severity}`)}</span>
                  </summary>
                  <div className="stack" style={{ gap: 8, marginTop: 10 }}>
                    <ConfidenceMeter value={issue.confidence} />
                    <p>{issue.evidence}</p>
                    {issue.causes.length > 0 && (
                      <div>
                        <h4 className="card__title">{t("scan.diagnose.causes")}</h4>
                        <ul className="bullets">{issue.causes.map((c) => <li key={c}>{c}</li>)}</ul>
                      </div>
                    )}
                  </div>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}

      {plan && (
        <section className="stack" style={{ gap: 8 }} data-testid="treatment-plan">
          <h3 className="section-title">{t("scan.diagnose.plan")}</h3>
          <p>{plan.summary}</p>
          <ol className="steps">
            {plan.steps.map((s) => (
              <li key={s.order} className="step">
                <span className="step__n" aria-hidden="true">{s.order}</span>
                <div>
                  <strong>{s.title}</strong>
                  <p className="small">{s.instructions}</p>
                  <p className="small muted">
                    {s.dayOffset === 0 ? t("scan.diagnose.today") : t("scan.diagnose.inDays", { count: s.dayOffset })}
                    {s.repeatEveryDays ? ` · ${t("scan.diagnose.repeat", { every: s.repeatEveryDays, times: s.occurrences })}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
          {plan.prevention.length > 0 && (
            <div className="card card--flat">
              <h4 className="card__title">{t("scan.diagnose.prevention")}</h4>
              <ul className="bullets">{plan.prevention.map((p) => <li key={p}>{p}</li>)}</ul>
            </div>
          )}
          <Banner tone="info" icon="info">
            <strong>{t("scan.diagnose.expert")}</strong> {plan.whenToSeekExpert}
          </Banner>
        </section>
      )}

      {!demo && (
        <div className="stack">
          {plan && !startedFor && (
            <button type="button" className="btn btn--block" disabled={busy} onClick={() => (scan.plantId ? void start(scan.plantId) : setPicker(true))} data-testid="add-treatment">
              <Icon name="treatment" size={20} /> {t("scan.diagnose.addTreatment")}
            </button>
          )}
          {startedFor && (
            <Link to={`/plant/${startedFor}?tab=health`} className="btn btn--soft btn--block">
              {t("scan.diagnose.viewTreatment")}
            </Link>
          )}
          {plan && !startedFor && (
            <button type="button" className="btn btn--soft btn--block" onClick={saveOnly} disabled={saved}>
              {saved ? t("common.saved") : t("scan.diagnose.saveOnly")}
            </button>
          )}
          <button type="button" className="btn btn--secondary btn--block" onClick={onAgain}>{t("scan.again")}</button>
        </div>
      )}
      <PlantPickerSheet open={picker} title={t("scan.diagnose.pickPlant")} onClose={() => setPicker(false)} onPick={start} />
    </div>
  );
}
