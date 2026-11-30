import type { ScanRecord } from "../../domain/types";
import IdentifyResultView from "./results/IdentifyResult";
import DiagnoseResultView from "./results/DiagnoseResult";
import WeedResultView from "./results/WeedResult";
import WaterResultView from "./results/WaterResult";
import ToxicityResultView from "./results/ToxicityResult";
import type { DiagnoseResult, IdentifyResult, ToxicityResult, WaterCheckResult, WeedResult } from "../../api/types";

/** Renders the right result screen for a stored ScanRecord (history and demo). */
export function ResultView({ scan, demo, photoSrc, onAgain }: { scan: ScanRecord; demo?: boolean; photoSrc?: string | null; onAgain?: () => void }) {
  const p = { scan, demo, photoSrc, onAgain };
  switch (scan.mode) {
    case "identify":
      return <IdentifyResultView result={scan.result as IdentifyResult} {...p} />;
    case "diagnose":
      return <DiagnoseResultView result={scan.result as DiagnoseResult} {...p} />;
    case "weed":
      return <WeedResultView result={scan.result as WeedResult} {...p} />;
    case "water":
      return <WaterResultView result={scan.result as WaterCheckResult} {...p} />;
    case "toxicity":
      return <ToxicityResultView result={scan.result as ToxicityResult} {...p} />;
  }
}
