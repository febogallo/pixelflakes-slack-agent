import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { CarePlanResult, IdentifyResult } from "../../../api/types";
import * as api from "../../../api/endpoints";
import { Icon } from "../../../components/Icon";
import { ConfidenceMeter } from "../../../components/ConfidenceMeter";
import { addToWishlist } from "../../../domain/wishlistService";
import { useSettings } from "../../../state/SettingsContext";
import { useToast } from "../../../state/ToastContext";
import { useOnline } from "../../../hooks/useOnline";
import { Banner, NotPlant, ResultPhoto, ToxBadge, type ResultProps } from "./shared";

interface Candidate {
  scientificName: string;
  commonName: string;
  confidence: number;
  note: string | null;
}

export default function IdentifyResultView({ result, scan, photoSrc, demo, onAgain }: ResultProps<IdentifyResult>) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const toast = useToast();
  const online = useOnline();
  const [picked, setPicked] = useState(0); // 0 = top match, n = alternatives[n - 1]
  const [plans, setPlans] = useState<Record<number, { state: "loading" | "done" | "error"; plan?: CarePlanResult }>>({});

  const top = result.top;
  const candidates: Candidate[] = top
    ? [
        { scientificName: top.scientificName, commonName: top.commonNames[0] ?? top.scientificName, confidence: top.confidence, note: top.reasoning },
        ...result.alternatives.map((a) => ({ scientificName: a.scientificName, commonName: a.commonName, confidence: a.confidence, note: a.distinguishingFeature })),
      ]
    : [];
  const chosen = candidates[picked];

  // Swapping to an alternative swaps the care profile only after it was re-requested via /api/care-plan.
  useEffect(() => {
    if (picked === 0 || demo || !chosen || plans[picked] || !online) return;
    let alive = true;
    setPlans((p) => ({ ...p, [picked]: { state: "loading" } }));
    api
      .carePlan({ speciesName: chosen.scientificName, locale: settings.locale }, { timeoutMs: 60_000 })
      .then((r) => alive && setPlans((p) => ({ ...p, [picked]: { state: "done", plan: r.result } })))
      .catch(() => alive && setPlans((p) => ({ ...p, [picked]: { state: "error" } })));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picked]);

  if (!result.isPlant || !top || result.status === "not_plant") {
    return (
      <div className="result stack">
        <ResultPhoto scan={scan} photoSrc={photoSrc} />
        <NotPlant onAgain={onAgain} />
      </div>
    );
  }

  const care = picked === 0 ? result.careProfile : (plans[picked]?.plan?.careProfile ?? null);
  const tox = picked === 0 ? result.toxicity : (plans[picked]?.plan?.toxicity ?? null);
  const status = result.status;
  const name = chosen.commonName;
  const heading = picked > 0 ? name : status === "confident" ? name : status === "likely" ? t("scan.identify.probably", { name }) : t("scan.identify.possible", { name });
  const statusLabel =
    picked > 0 ? t("scan.identify.alternative") : status === "confident" ? t("scan.identify.confident") : status === "likely" ? t("scan.identify.likely") : t("scan.identify.uncertain");

  const wishlist = async () => {
    const { added } = await addToWishlist({
      commonName: name,
      scientificName: chosen.scientificName,
      source: "identify",
      photoId: scan.photoIds[0] ?? null,
      careProfile: care,
      toxicity: tox,
    });
    toast(added ? t("wishlist.added", { name }) : t("wishlist.exists", { name }));
  };

  return (
    <div className="result stack" data-testid="identify-result">
      <ResultPhoto scan={scan} photoSrc={photoSrc} />

      <section className="card stack" style={{ gap: 10 }}>
        <div>
          <p className="small muted">{statusLabel}</p>
          <h2 className="result__title" data-testid="identify-name">{heading}</h2>
          <p className="italic muted">{chosen.scientificName}{picked === 0 && top.family ? ` · ${top.family}` : ""}</p>
        </div>
        <ConfidenceMeter value={chosen.confidence} label={statusLabel} tone={picked > 0 ? "low" : undefined} />
        {chosen.note && <p className="small">{chosen.note}</p>}
      </section>

      {(result.needsAnotherPhoto || result.photoTip) && picked === 0 && (
        <Banner tone="warn" icon="camera" role="status">
          {result.photoTip ?? t("scan.identify.anotherPhoto")}
        </Banner>
      )}

      {candidates.length > 1 && (
        <section className="stack" style={{ gap: 8 }}>
          <h3 className="section-title">{t("scan.identify.alternatives")}</h3>
          <p className="small muted">{t("scan.identify.alternativesHint")}</p>
          <ul className="alts" role="radiogroup" aria-label={t("scan.identify.alternatives")}>
            {candidates.map((c, i) => (
              <li key={c.scientificName + i}>
                <button type="button" role="radio" aria-checked={picked === i} className="alt" onClick={() => setPicked(i)}>
                  <span className="grow" style={{ textAlign: "left" }}>
                    <strong>{c.commonName}</strong>
                    <span className="small muted italic" style={{ display: "block" }}>{c.scientificName}</span>
                    {i > 0 && c.note && <span className="small muted" style={{ display: "block" }}>{c.note}</span>}
                  </span>
                  <span className="tag">{Math.round(c.confidence * 100)}%</span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="card stack" style={{ gap: 10 }}>
        <h3 className="card__title" style={{ margin: 0 }}>{t("scan.identify.care")}</h3>
        {care ? (
          <div className="chip-wrap">
            <span className="tag"><Icon name="sun" size={14} /> {t(`light.${care.light}`)}</span>
            <span className="tag"><Icon name="drop" size={14} /> {t("scan.identify.waterEvery", { count: care.waterIntervalDays })}</span>
            <span className="tag">{t(`scan.identify.difficulty.${care.difficulty}`)}</span>
          </div>
        ) : plans[picked]?.state === "loading" ? (
          <p className="small muted" role="status">{t("scan.identify.loadingCare")}</p>
        ) : (
          <p className="small muted">{demo ? t("scan.identify.demoCare") : t("scan.identify.careOnAdd")}</p>
        )}
        {tox ? (
          <div className="stack" style={{ gap: 6 }}>
            <div className="row row--wrap" aria-label={t("info.toxicity")}>
              <Icon name="paw" size={18} />
              <span className="small">{t("info.cats")}</span><ToxBadge level={tox.cats} />
              <span className="small">{t("info.dogs")}</span><ToxBadge level={tox.dogs} />
              <span className="small">{t("info.children")}</span><ToxBadge level={tox.children} />
            </div>
            {tox.note && <p className="small muted">{tox.note}</p>}
          </div>
        ) : null}
      </section>

      {result.funFact && picked === 0 && (
        <section className="card card--tint">
          <h3 className="card__title">{t("info.funFact")}</h3>
          <p>{result.funFact}</p>
        </section>
      )}

      {!demo && (
        <div className="stack">
          <Link to={`/plant/new?scanId=${scan.id}${picked > 0 ? `&alt=${picked - 1}` : ""}`} className="btn btn--block" data-testid="add-to-garden">
            <Icon name="plus" size={20} /> {t("scan.identify.addToGarden")}
          </Link>
          <button type="button" className="btn btn--soft btn--block" onClick={wishlist}>
            <Icon name="heart" size={20} /> {t("scan.identify.addToWishlist")}
          </button>
          <button type="button" className="btn btn--secondary btn--block" onClick={onAgain}>
            {t("scan.again")}
          </button>
        </div>
      )}
    </div>
  );
}
