import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon, type IconName } from "../../components/Icon";
import { QuotaBadge } from "../../components/QuotaBadge";
import { useQuota } from "../../hooks/useQuota";
import type { QuotaFeature } from "../../domain/types";

const TILES: Array<{ mode: string; icon: IconName; feature: QuotaFeature | null; to: string }> = [
  { mode: "identify", icon: "scan", feature: "identify", to: "/scan/identify" },
  { mode: "diagnose", icon: "treatment", feature: "diagnose", to: "/scan/diagnose" },
  { mode: "weed", icon: "garden", feature: "quickScan", to: "/scan/weed" },
  { mode: "water", icon: "drop", feature: "quickScan", to: "/scan/water" },
  { mode: "toxicity", icon: "paw", feature: "quickScan", to: "/scan/toxicity" },
  { mode: "light", icon: "sun", feature: null, to: "/scan/light" },
];

/** SPEC 2.3 Scan hub: 6 tiles, free quota under the AI tiles, links to recent scans and the demo. */
export default function ScanHub() {
  const { t } = useTranslation();
  const q = [useQuota("identify"), useQuota("diagnose"), useQuota("quickScan")];
  const exhausted = (["identify", "diagnose", "quickScan"] as const).filter((_, i) => q[i].remaining === 0);

  return (
    <>
      <TopBar title={t("nav.scan")} search />
      <div className="page stack">
        <p className="muted">{t("scan.hub.intro")}</p>
        {exhausted.length > 0 && (
          <Link to={`/premium?reason=${exhausted[0]}`} className="banner banner--warn" style={{ textDecoration: "none" }}>
            <Icon name="crown" size={20} />
            <div>
              <strong>{t("scan.hub.exhaustedTitle")}</strong>
              <span style={{ display: "block" }} className="small">{t("scan.hub.exhaustedText")}</span>
            </div>
          </Link>
        )}
        <ul className="scan-tiles">
          {TILES.map((x) => (
            <li key={x.mode}>
              <Link to={x.to} className="scan-tile">
                <Icon name={x.icon} size={30} />
                <strong>{t(`scan.mode.${x.mode}.title`)}</strong>
                <span className="small muted">{t(`scan.mode.${x.mode}.text`)}</span>
                {x.feature && <QuotaBadge feature={x.feature} />}
              </Link>
            </li>
          ))}
        </ul>
        <div className="row row--between">
          <Link to="/scan/history" className="btn btn--secondary btn--sm"><Icon name="clock" size={18} /> {t("scan.history")}</Link>
          <Link to="/demo" className="btn btn--soft btn--sm"><Icon name="sparkle" size={18} /> {t("scan.demo")}</Link>
        </div>
      </div>
    </>
  );
}
