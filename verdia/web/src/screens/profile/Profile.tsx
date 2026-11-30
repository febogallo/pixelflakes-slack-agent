import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Moss } from "../../components/Moss";
import { Icon, type IconName } from "../../components/Icon";
import { TopBar } from "../../components/TopBar";
import { useQuota } from "../../hooks/useQuota";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { getDb } from "../../db/db";
import { careStreak } from "../../domain/streak";
import { today as todayFn } from "../../domain/dates";
import { FREE_LIMITS } from "../../domain/quota";
import { isPremium } from "../../state/settingsStore";
import { useSettings } from "../../state/SettingsContext";
import { fmtDate } from "../../lib/format";
import type { QuotaFeature } from "../../domain/types";

function Meter({ feature }: { feature: QuotaFeature }) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const q = useQuota(feature);
  const limit = FREE_LIMITS[feature];
  const used = q.remaining == null ? 0 : limit - q.remaining;
  const label = t(`quota.feature.${feature}`);
  return (
    <li className="meter">
      <div className="row row--between">
        <span>{label}</span>
        <span className="small">{q.remaining == null ? t("quota.unlimited") : t("quota.left", { left: q.remaining, total: limit })}</span>
      </div>
      <div className="progress" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={limit} aria-valuenow={q.remaining == null ? limit : used}>
        <span style={{ width: q.remaining == null ? "100%" : `${(used / limit) * 100}%` }} className={q.remaining === 0 ? "progress__full" : ""} />
      </div>
      {q.remaining != null && <span className="small muted">{t("quota.resets", { date: fmtDate(q.resetsOn, settings.locale, { weekday: "short", day: "numeric", month: "short" }) })}</span>}
    </li>
  );
}

export default function Profile() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const premium = isPremium(settings);
  const stats = useLiveQuery(async () => {
    const db = await getDb();
    const [plants, gardens, logs] = await Promise.all([db.getAll("plants"), db.getAll("gardens"), db.getAll("careLogs")]);
    return {
      plants: plants.filter((p) => !p.archivedAt).length,
      gardens: gardens.length,
      streak: careStreak(logs, todayFn()),
      logs: logs.filter((l) => l.action === "done").length,
    };
  }, []);

  const links: Array<{ to: string; icon: IconName; key: string }> = [
    { to: "/wishlist", icon: "heart", key: "wishlist" },
    { to: "/memories", icon: "star", key: "memories" },
    { to: "/scan/history", icon: "clock", key: "scanHistory" },
    { to: "/settings", icon: "gear", key: "settings" },
    { to: "/premium", icon: "crown", key: "premium" },
    { to: "/demo", icon: "sparkle", key: "demo" },
  ];

  return (
    <>
      <TopBar title={t("nav.profile")} />
      <div className="page stack">
        <section className="card phead">
          <Moss mood={premium ? "celebrating" : "happy"} size={84} decorative />
          <div className="grow">
            <h2>Verdia</h2>
            <span className={"tag " + (premium ? "tag--clay" : "")}>
              {premium ? <><Icon name="crown" size={14} /> {t("profile.premiumPlan")}</> : t("profile.freePlan")}
            </span>
            {premium && settings.premium.mock && <p className="small muted">{t("premium.demoShort")}</p>}
          </div>
          {!premium && <Link to="/premium" className="btn btn--sm btn--accent">{t("profile.goPremium")}</Link>}
        </section>

        <section className="stats" aria-label={t("profile.stats")}>
          {[
            ["plants", stats.data?.plants],
            ["gardens", stats.data?.gardens],
            ["streak", stats.data?.streak],
            ["logs", stats.data?.logs],
          ].map(([k, v]) => (
            <div key={k as string} className="stat">
              <strong>{v ?? "–"}</strong>
              <span className="small muted">{t(`profile.stat.${k}`)}</span>
            </div>
          ))}
        </section>

        <h2 className="section-title">{t("profile.usage")}</h2>
        <ul className="card meters">
          {(["identify", "diagnose", "quickScan", "chat"] as const).map((f) => <Meter key={f} feature={f} />)}
        </ul>

        <ul className="card card--flat menu-list" style={{ padding: 6 }}>
          {links.map((l) => (
            <li key={l.to}>
              <Link to={l.to}>
                <Icon name={l.icon} /> <span className="grow">{t(`profile.link.${l.key}`)}</span> <Icon name="chevron" size={18} />
              </Link>
            </li>
          ))}
        </ul>
        <p className="small muted center">{t("profile.about")}</p>
      </div>
    </>
  );
}
