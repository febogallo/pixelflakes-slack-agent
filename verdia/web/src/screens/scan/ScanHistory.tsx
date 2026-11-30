import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { EmptyState, ErrorState, SkeletonList } from "../../components/States";
import { PhotoImg } from "../../components/PhotoImg";
import { Icon, type IconName } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { listScans } from "../../db/repos/scans";
import type { ScanRecord } from "../../domain/types";
import type { DiagnoseResult, IdentifyResult, ToxicityResult, WaterCheckResult, WeedResult } from "../../api/types";
import { fmtDate } from "../../lib/format";
import { localDateOfISO } from "../../domain/dates";
import { ResultView } from "./ResultView";

const ICON: Record<ScanRecord["mode"], IconName> = { identify: "scan", diagnose: "treatment", weed: "garden", water: "drop", toxicity: "paw" };

function summaryOf(s: ScanRecord, t: (k: string) => string): string {
  switch (s.mode) {
    case "identify": {
      const r = s.result as IdentifyResult;
      return r.top ? (r.top.commonNames[0] ?? r.top.scientificName) : t("scan.notPlant.title");
    }
    case "diagnose": {
      const r = s.result as DiagnoseResult;
      const i = r.primaryIssueIndex != null ? r.issues[r.primaryIssueIndex] : undefined;
      return i?.name ?? t(`scan.diagnose.health.${r.overallHealth}`);
    }
    case "weed": {
      const r = s.result as WeedResult;
      return r.commonName ?? r.scientificName ?? t(`scan.weed.class.${r.classification}`);
    }
    case "water":
      return t(`scan.water.verdict.${(s.result as WaterCheckResult).needsWater}`);
    case "toxicity": {
      const r = s.result as ToxicityResult;
      return r.identifiedPlant?.commonName ?? s.input.speciesName ?? t("scan.mode.toxicity.title");
    }
  }
}

export default function ScanHistory() {
  const { t, i18n } = useTranslation();
  const scans = useLiveQuery(() => listScans(60), []);
  const [open, setOpen] = useState<ScanRecord | null>(null);
  const navigate = useNavigate();

  return (
    <>
      <TopBar title={t("scan.history")} backTo="/scan" />
      <div className="page stack">
        {scans.loading && !scans.data ? (
          <SkeletonList rows={4} h={72} />
        ) : scans.error ? (
          <ErrorState onRetry={scans.reload} />
        ) : scans.data && scans.data.length === 0 ? (
          <EmptyState mood="thinking" title={t("scan.historyEmpty.title")} text={t("scan.historyEmpty.text")}>
            <Link to="/scan" className="btn">{t("scan.historyEmpty.cta")}</Link>
          </EmptyState>
        ) : (
          <ul className="history">
            {scans.data?.map((s) => (
              <li key={s.id}>
                <button type="button" className="history__row" onClick={() => setOpen(s)}>
                  <span className="history__thumb">
                    <PhotoImg photoId={s.photoIds[0]} alt="" fallbackIcon={ICON[s.mode]} size={24} />
                  </span>
                  <span className="grow" style={{ textAlign: "left" }}>
                    <strong className="truncate" style={{ display: "block" }}>{summaryOf(s, t as never)}</strong>
                    <span className="small muted">{t(`scan.mode.${s.mode}.title`)} · {fmtDate(localDateOfISO(s.createdAt), i18n.language)}{s.isDemo ? ` · ${t("demo.ribbon")}` : ""}</span>
                  </span>
                  <Icon name="chevron" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? t(`scan.mode.${open.mode}.title`) : ""}>
        {open && <ResultView scan={open} onAgain={() => navigate(`/scan/${open.mode}`)} />}
      </Sheet>
    </>
  );
}
