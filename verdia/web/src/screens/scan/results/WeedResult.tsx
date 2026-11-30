import { useTranslation } from "react-i18next";
import type { WeedResult } from "../../../api/types";
import { Icon } from "../../../components/Icon";
import { ConfidenceMeter } from "../../../components/ConfidenceMeter";
import { addToWishlist } from "../../../domain/wishlistService";
import { useToast } from "../../../state/ToastContext";
import { Banner, NotPlant, ResultPhoto, type ResultProps } from "./shared";

export default function WeedResultView({ result, scan, photoSrc, demo, onAgain }: ResultProps<WeedResult>) {
  const { t } = useTranslation();
  const toast = useToast();
  if (!result.isPlant || result.status === "not_plant") {
    return (
      <div className="result stack">
        <ResultPhoto scan={scan} photoSrc={photoSrc} />
        <NotPlant onAgain={onAgain} />
      </div>
    );
  }
  const cls = result.classification;
  const name = result.commonName ?? result.scientificName ?? t("scan.weed.unknownName");
  const canWish = (cls === "wildflower" || cls === "cultivated") && !demo;
  const wish = async () => {
    const { added } = await addToWishlist({ commonName: name, scientificName: result.scientificName, source: "weed", photoId: scan.photoIds[0] ?? null });
    toast(added ? t("wishlist.added", { name }) : t("wishlist.exists", { name }));
  };
  return (
    <div className="result stack" data-testid="weed-result">
      <ResultPhoto scan={scan} photoSrc={photoSrc} />
      <section className="card stack" style={{ gap: 10 }}>
        <span className={"tag " + (cls === "weed" ? "tag--clay" : cls === "uncertain" ? "" : "tag--ok")} style={{ alignSelf: "flex-start", fontSize: "0.95rem" }}>
          {t(`scan.weed.class.${cls}`)}
        </span>
        <h2 className="result__title">{name}</h2>
        {result.scientificName && <p className="italic muted">{result.scientificName}</p>}
        <ConfidenceMeter value={result.confidence} label={t(`scan.status.${result.status}`)} />
        <p className="small">{result.reasoning}</p>
      </section>

      <section className="card stack" style={{ gap: 10 }}>
        <div className="chip-wrap">
          <span className="tag">{t("scan.weed.invasiveness")}: {t(`scan.weed.level.${result.invasiveness}`)}</span>
          <span className="tag">{t("scan.weed.pollinators")}: {t(`scan.weed.level.${result.pollinatorValue}`)}</span>
        </div>
        <div>
          <h3 className="card__title">{t(`scan.weed.rec.${result.recommendation}`)}</h3>
          {result.removalMethod && <p>{result.removalMethod}</p>}
        </div>
        {result.usefulness && <p className="small muted">{result.usefulness}</p>}
        {result.regionNote && <p className="small muted">{result.regionNote}</p>}
      </section>

      {result.toxicityWarning && (
        <Banner tone="danger" icon="warning" role="alert">
          {result.toxicityWarning}
        </Banner>
      )}

      {!demo && (
        <div className="stack">
          {canWish && (
            <button type="button" className="btn btn--soft btn--block" onClick={wish}>
              <Icon name="heart" size={20} /> {t("scan.identify.addToWishlist")}
            </button>
          )}
          <button type="button" className="btn btn--secondary btn--block" onClick={onAgain}>
            {t("scan.again")}
          </button>
        </div>
      )}
    </div>
  );
}
