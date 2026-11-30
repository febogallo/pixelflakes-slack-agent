import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { ToxicityResult } from "../../../api/types";
import { Icon } from "../../../components/Icon";
import { Moss } from "../../../components/Moss";
import { Banner, NotPlant, ResultPhoto, ToxBadge, type ResultProps } from "./shared";

const telHref = (phone: string) => "tel:" + phone.replace(/[^+\d]/g, "");

export default function ToxicityResultView({ result, scan, photoSrc, demo, onAgain }: ResultProps<ToxicityResult>) {
  const { t } = useTranslation();
  if (!result.isPlant || result.status === "not_plant") {
    return (
      <div className="result stack">
        <ResultPhoto scan={scan} photoSrc={photoSrc} />
        <NotPlant onAgain={onAgain} />
      </div>
    );
  }
  const risky = result.overallRisk === "moderate" || result.overallRisk === "severe";
  const name = result.identifiedPlant?.commonName ?? scan.input.speciesName ?? t("scan.tox.thisPlant");
  return (
    <div className="result stack" data-testid="toxicity-result">
      <ResultPhoto scan={scan} photoSrc={photoSrc} />

      <section className={"card stack tox-head tox-head--" + result.overallRisk} style={{ gap: 8 }}>
        <div className="row">
          <Moss mood={risky ? "worried" : result.overallRisk === "non_toxic" ? "happy" : "thinking"} size={64} decorative />
          <div className="grow">
            <p className="small muted">{t("scan.tox.overall")}</p>
            <h2 className="result__title">{name}</h2>
            {result.identifiedPlant && <p className="italic muted small">{result.identifiedPlant.scientificName}</p>}
          </div>
          <ToxBadge level={result.overallRisk} />
        </div>
        {result.status === "uncertain" && (
          <Banner tone="warn" icon="warning" role="alert">
            {t("scan.tox.uncertain")}
          </Banner>
        )}
      </section>

      {/* Safety box: always visible, red-bordered. */}
      <section className="ingested" data-testid="if-ingested" aria-labelledby="ingested-title">
        <h3 id="ingested-title" className="ingested__title">
          <Icon name="warning" size={22} /> {t("scan.tox.ifIngested")}
        </h3>
        <p>{result.ifIngested}</p>
        {result.emergencyContacts.length > 0 && (
          <ul className="contacts" aria-label={t("scan.tox.emergency")}>
            {result.emergencyContacts.map((c, i) => (
              <li key={c.label + i}>
                <a href={telHref(c.phone)} className="contact">
                  <span className="contact__for">{c.for === "pets" ? t("scan.tox.forPets") : t("scan.tox.forPeople")}</span>
                  <strong>{c.label}</strong>
                  <span className="contact__phone">{c.phone}</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h3 className="section-title">{t("scan.tox.groups")}</h3>
        <ul className="groups">
          {result.groups.map((g) => (
            <li key={g.group} className="card card--flat stack" style={{ gap: 6 }}>
              <div className="row row--between">
                <strong>{t(`scan.tox.group.${g.group}`)}</strong>
                <ToxBadge level={g.risk} />
              </div>
              {g.toxicParts.length > 0 && <p className="small"><span className="muted">{t("scan.tox.parts")}:</span> {g.toxicParts.join(", ")}</p>}
              {g.symptoms.length > 0 && <p className="small"><span className="muted">{t("scan.tox.symptoms")}:</span> {g.symptoms.join(", ")}</p>}
            </li>
          ))}
        </ul>
      </section>

      {result.skinContact && (
        <section className="card card--flat">
          <h3 className="card__title">{t("scan.tox.skin")}</h3>
          <p className="small">{result.skinContact}</p>
        </section>
      )}

      {result.safeAlternatives.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <h3 className="section-title">{t("scan.tox.safeAlternatives")}</h3>
          <div className="chip-wrap">
            {result.safeAlternatives.map((a) => (
              <Link key={a} to={`/search?q=${encodeURIComponent(a)}`} className="chip">
                {a}
              </Link>
            ))}
          </div>
        </section>
      )}

      <p className="small muted" role="note">{result.disclaimer}</p>

      {!demo && (
        <button type="button" className="btn btn--secondary btn--block" onClick={onAgain}>
          {t("scan.again")}
        </button>
      )}
    </div>
  );
}
