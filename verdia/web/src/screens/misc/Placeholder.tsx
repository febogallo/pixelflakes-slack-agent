import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { EmptyState } from "../../components/States";
import { Icon, type IconName } from "../../components/Icon";

export type PlaceholderKind =
  | "scanHub"
  | "scanFlow"
  | "light"
  | "scanHistory"
  | "demo"
  | "moss"
  | "mossHistory"
  | "search"
  | "wishlist"
  | "memories";

const TITLE: Record<PlaceholderKind, string> = {
  scanHub: "nav.scan",
  scanFlow: "nav.scan",
  light: "scan.light",
  scanHistory: "scan.history",
  demo: "scan.demo",
  moss: "nav.moss",
  mossHistory: "moss.history",
  search: "nav.search",
  wishlist: "profile.wishlist",
  memories: "profile.memories",
};

const TILES: Array<{ mode: string; icon: IconName }> = [
  { mode: "identify", icon: "scan" },
  { mode: "diagnose", icon: "treatment" },
  { mode: "weed", icon: "garden" },
  { mode: "water", icon: "drop" },
  { mode: "toxicity", icon: "paw" },
  { mode: "light", icon: "sun" },
];

/** Routed placeholder for screens built in T4 (scan, Moss chat, search, wishlist, memories, demo). */
export default function Placeholder({ kind }: { kind: PlaceholderKind }) {
  const { t } = useTranslation();
  const { mode } = useParams();
  const isTab = kind === "scanHub" || kind === "moss";
  return (
    <>
      <TopBar title={t(TITLE[kind])} back={!isTab} search={kind === "scanHub"} />
      <div className="page" data-testid={`placeholder-${kind}`} data-mode={mode}>
        {kind === "scanHub" ? (
          <div className="stack">
            <p className="muted">{t("placeholder.scanIntro")}</p>
            <ul className="scan-tiles">
              {TILES.map((x) => (
                <li key={x.mode}>
                  <Link to={`/scan/${x.mode}`} className="scan-tile">
                    <Icon name={x.icon} size={30} />
                    <strong>{t(`scan.mode.${x.mode}.title`)}</strong>
                    <span className="small muted">{t(`scan.mode.${x.mode}.text`)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <EmptyState mood="thinking" title={t("placeholder.title")} text={t("placeholder.text")}>
            <Link to="/" className="btn btn--secondary">
              {t("placeholder.home")}
            </Link>
          </EmptyState>
        )}
      </div>
    </>
  );
}
