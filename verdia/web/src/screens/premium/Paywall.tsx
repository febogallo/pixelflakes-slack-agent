import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Moss } from "../../components/Moss";
import { Icon } from "../../components/Icon";
import { useSettings } from "../../state/SettingsContext";
import { useToast } from "../../state/ToastContext";
import { FREE_LIMITS } from "../../domain/quota";
import type { QuotaFeature } from "../../domain/types";

type Plan = "weekly" | "yearly";
const FEATURES: QuotaFeature[] = ["identify", "diagnose", "quickScan", "chat"];

/** SPEC 8.2: mock paywall. No payment SDKs, no card fields. */
export default function Paywall() {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const [qs] = useSearchParams();
  const [plan, setPlan] = useState<Plan>("yearly");
  const reasonRaw = qs.get("reason");
  const reason = (FEATURES as string[]).includes(reasonRaw ?? "") ? (reasonRaw as QuotaFeature) : null;
  const premium = settings.premium.active;

  const close = () => (window.history.length > 1 ? navigate(-1) : navigate("/"));
  const start = () => {
    const now = Date.now();
    update({
      premium: {
        active: true,
        plan,
        trialEndsAt: new Date(now + 7 * 86400_000).toISOString(),
        startedAt: new Date(now).toISOString(),
        mock: true,
      },
    });
    toast(t("premium.activated"));
    close();
  };

  const benefits = ["unlimited", "weather", "memories", "chat"] as const;

  return (
    <div className="paywall">
      <button type="button" className="icon-btn paywall__close" onClick={close} aria-label={t("common.close")}>
        <Icon name="close" />
      </button>
      <div className="paywall__top">
        <Moss mood="celebrating" size={130} decorative />
        <h1>{reason ? t(`premium.reason.${reason}`, { count: FREE_LIMITS[reason] }) : t("premium.title")}</h1>
        <p className="muted">{t("premium.subtitle")}</p>
      </div>

      <ul className="benefits">
        {benefits.map((b) => (
          <li key={b}><Icon name="check" size={20} strokeWidth={3} /> {t(`premium.benefit.${b}`)}</li>
        ))}
      </ul>

      <div className="plans" role="radiogroup" aria-label={t("premium.plans")}>
        <button type="button" role="radio" aria-checked={plan === "yearly"} className="plan" onClick={() => setPlan("yearly")}>
          <span className="plan__badge">{t("premium.bestValue")}</span>
          <strong>{t("premium.yearly")}</strong>
          <span className="plan__price">€29.99</span>
          <span className="small muted">{t("premium.perWeek", { price: "€0.58" })}</span>
        </button>
        <button type="button" role="radio" aria-checked={plan === "weekly"} className="plan" onClick={() => setPlan("weekly")}>
          <strong>{t("premium.weekly")}</strong>
          <span className="plan__price">€4.99</span>
          <span className="small muted">{t("premium.perWeekOnly")}</span>
        </button>
      </div>

      <div className="stack paywall__cta">
        <button type="button" className="btn btn--accent btn--block" onClick={start} disabled={premium}>
          {premium ? t("premium.already") : t("premium.start")}
        </button>
        <p className="notice" role="note">
          <Icon name="info" size={18} /> {t("premium.demoNotice")}
        </p>
        <p className="small muted center">{t("premium.trialNote")}</p>
        <div className="row row--between">
          <button type="button" className="link-btn" onClick={() => toast(t("premium.nothingToRestore"))}>{t("premium.restore")}</button>
          <button type="button" className="link-btn" onClick={close}>{t("premium.later")}</button>
        </div>
      </div>
    </div>
  );
}
