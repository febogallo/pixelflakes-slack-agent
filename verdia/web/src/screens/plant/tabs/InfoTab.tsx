import { useTranslation } from "react-i18next";
import type { PlantData } from "../../../hooks/usePlant";
import type { IdentifyResult, ToxLevel } from "../../../domain/types";
import { useLiveQuery } from "../../../hooks/useLiveQuery";
import { getScan } from "../../../db/repos/scans";
import { Icon } from "../../../components/Icon";

const TOX_CLASS: Record<ToxLevel, string> = {
  non_toxic: "tag--ok",
  mild: "tag--clay",
  moderate: "tag--danger",
  severe: "tag--danger",
  unknown: "",
};

function Tox({ who, level }: { who: string; level: ToxLevel }) {
  const { t } = useTranslation();
  return (
    <div className="tox">
      <span>{who}</span>
      <span className={"tag " + TOX_CLASS[level]}>{t(`tox.${level}`)}</span>
    </div>
  );
}

export default function InfoTab({ data }: { data: PlantData }) {
  const { t } = useTranslation();
  const { plant } = data;
  const scan = useLiveQuery(async () => (plant.scanId ? getScan(plant.scanId) : undefined), [plant.scanId]);
  const alts = scan.data && scan.data.mode === "identify" ? (scan.data.result as IdentifyResult).alternatives : [];
  const measured = plant.placement.lightBand;
  const needed = plant.careProfile.light;

  return (
    <>
      <section className="card stack" style={{ gap: 10 }}>
        <h2 className="card__title" style={{ margin: 0 }}>
          <Icon name="paw" size={20} style={{ display: "inline", verticalAlign: "-4px" }} /> {t("info.toxicity")}
        </h2>
        {plant.toxicity ? (
          <>
            <Tox who={t("info.cats")} level={plant.toxicity.cats} />
            <Tox who={t("info.dogs")} level={plant.toxicity.dogs} />
            <Tox who={t("info.children")} level={plant.toxicity.children} />
            {plant.toxicity.note && <p className="small muted">{plant.toxicity.note}</p>}
            <p className="small muted">{t("info.toxDisclaimer")}</p>
          </>
        ) : (
          <p className="muted">{t("info.toxUnknown")}</p>
        )}
      </section>

      <section className="card stack" style={{ gap: 6 }}>
        <h2 className="card__title" style={{ margin: 0 }}>
          <Icon name="sun" size={20} style={{ display: "inline", verticalAlign: "-4px" }} /> {t("info.light")}
        </h2>
        <p>{t("info.lightNeeded", { band: t(`light.${needed}`) })}</p>
        <p>
          {measured ? t("info.lightPlaced", { band: t(`light.${measured}`) }) : t("info.lightNotSet")}
          {measured && (measured === needed ? <span className="tag tag--ok" style={{ marginLeft: 8 }}>{t("info.lightMatch")}</span> : <span className="tag tag--clay" style={{ marginLeft: 8 }}>{t("info.lightMismatch")}</span>)}
        </p>
      </section>

      {plant.funFact && (
        <section className="card card--tint">
          <h2 className="card__title">{t("info.funFact")}</h2>
          <p>{plant.funFact}</p>
        </section>
      )}

      {alts.length > 0 && (
        <section className="card stack" style={{ gap: 8 }}>
          <h2 className="card__title" style={{ margin: 0 }}>{t("info.alternatives")}</h2>
          <ul className="history">
            {alts.map((a) => (
              <li key={a.scientificName}>
                <span className="grow"><strong>{a.commonName}</strong> <em className="muted">{a.scientificName}</em><span className="small muted" style={{ display: "block" }}>{a.distinguishingFeature}</span></span>
                <span className="small">{Math.round(a.confidence * 100)}%</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <dl className="facts">
        {plant.family && <div><dt>{t("info.family")}</dt><dd>{plant.family}</dd></div>}
        <div><dt>{t("info.pot")}</dt><dd>{t(`plant.pot.${plant.pot.type}`)}{plant.pot.sizeCm ? ` · ${plant.pot.sizeCm} cm` : ""}{plant.pot.hasDrainage ? "" : ` · ${t("info.noDrainage")}`}</dd></div>
        {plant.acquiredAt && <div><dt>{t("info.acquired")}</dt><dd>{plant.acquiredAt}</dd></div>}
      </dl>
      {plant.notes && (
        <section className="card card--flat">
          <h2 className="card__title">{t("plant.notes")}</h2>
          <p style={{ whiteSpace: "pre-wrap" }}>{plant.notes}</p>
        </section>
      )}
    </>
  );
}
