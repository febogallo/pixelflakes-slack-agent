import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { WaterCheckResult } from "../../../api/types";
import { Icon } from "../../../components/Icon";
import { ConfidenceMeter } from "../../../components/ConfidenceMeter";
import { applyWaterCheck, logCare } from "../../../domain/care/careService";
import { getDb } from "../../../db/db";
import { emitDbChanged } from "../../../db/events";
import { getPlant } from "../../../db/repos/plants";
import { useLiveQuery } from "../../../hooks/useLiveQuery";
import { nowISO, today as todayFn, uuid } from "../../../domain/dates";
import { useToast } from "../../../state/ToastContext";
import { Banner, ResultPhoto, type ResultProps } from "./shared";

const MOSS_TONE: Record<WaterCheckResult["needsWater"], string> = {
  now: "water-verdict--now",
  soon: "water-verdict--soon",
  not_yet: "water-verdict--ok",
  overwatered: "water-verdict--over",
  unclear: "",
};

export default function WaterResultView({ result, scan, photoSrc, demo, onAgain }: ResultProps<WaterCheckResult>) {
  const { t } = useTranslation();
  const toast = useToast();
  const plant = useLiveQuery(() => (scan.plantId ? getPlant(scan.plantId) : Promise.resolve(undefined)), [scan.plantId]);
  const [applied, setApplied] = useState(false);
  const [logged, setLogged] = useState(false);
  const verdict = result.needsWater;
  const actionable = verdict !== "unclear" && !!scan.plantId && !!plant.data && !demo;

  const update = async () => {
    if (!scan.plantId || verdict === "unclear") return;
    const task = await applyWaterCheck(scan.plantId, verdict, result.checkAgainInDays);
    if (!task) {
      toast(t("scan.water.noTask"));
      return;
    }
    if (verdict === "overwatered") {
      const db = await getDb();
      await db.put("journal", {
        id: uuid(),
        plantId: scan.plantId,
        date: todayFn(),
        kind: "health",
        text: t("scan.water.overwateredNote"),
        photoIds: [],
        health: plant.data?.health ?? null,
        heightCm: null,
        diagnosisId: null,
        createdAt: nowISO(),
      });
      emitDbChanged("journal");
    }
    setApplied(true);
    toast(t("scan.water.updated", { name: plant.data?.nickname ?? "" }));
  };

  const log = async () => {
    if (!scan.plantId) return;
    await logCare(scan.plantId, "water", { source: "water_check" });
    setLogged(true);
    toast(t("care.doneToast", { name: plant.data?.nickname ?? "" }));
  };

  return (
    <div className="result stack" data-testid="water-result">
      <ResultPhoto scan={scan} photoSrc={photoSrc} />
      <section className={"water-verdict " + MOSS_TONE[verdict]}>
        <Icon name={verdict === "overwatered" ? "warning" : "drop"} size={34} />
        <h2 className="result__title">{t(`scan.water.verdict.${verdict}`)}</h2>
        <p className="small">{t(`scan.water.moisture.${result.soilMoisture}`)}</p>
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <ConfidenceMeter value={result.confidence} label={t(`scan.status.${result.status}`)} />
        <p>{result.recommendation}</p>
        {result.waterAmountHint && <p className="small muted"><Icon name="drop" size={14} /> {result.waterAmountHint}</p>}
        {result.signs.length > 0 && (
          <div>
            <h3 className="card__title">{t("scan.water.signs")}</h3>
            <ul className="bullets">{result.signs.map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        )}
        {result.checkAgainInDays != null && <p className="small muted">{t("scan.water.checkAgain", { count: result.checkAgainInDays })}</p>}
      </section>

      {result.overwateringWarning && <Banner tone="warn" icon="warning" role="status">{result.overwateringWarning}</Banner>}

      {!demo && (
        <div className="stack">
          {actionable && (
            <>
              <button type="button" className="btn btn--block" onClick={update} disabled={applied}>
                {applied ? t("scan.water.scheduleUpdated") : t("scan.water.updateSchedule")}
              </button>
              {verdict === "now" && (
                <button type="button" className="btn btn--soft btn--block" onClick={log} disabled={logged}>
                  <Icon name="drop" size={20} /> {logged ? t("moss.proposal.logged") : t("scan.water.logWatering")}
                </button>
              )}
              <Link to={`/plant/${scan.plantId}`} className="link-btn center">{t("scan.openPlant", { name: plant.data?.nickname ?? "" })}</Link>
            </>
          )}
          {!scan.plantId && <p className="small muted center">{t("scan.water.linkHint")}</p>}
          <button type="button" className="btn btn--secondary btn--block" onClick={onAgain}>{t("scan.again")}</button>
        </div>
      )}
    </div>
  );
}
