import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { PlantData } from "../../../hooks/usePlant";
import { Icon, type IconName } from "../../../components/Icon";
import { PhotoImg } from "../../../components/PhotoImg";
import { HealthBadge } from "../../../components/HealthBadge";
import { EmptyState } from "../../../components/States";
import { fmtDate } from "../../../lib/format";
import { useSettings } from "../../../state/SettingsContext";

const KIND_ICON: Record<string, IconName> = {
  note: "edit",
  photo: "camera",
  health: "heart",
  diagnosis: "treatment",
  added: "plus",
  milestone: "star",
};

export default function JournalTab({ data }: { data: PlantData }) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const { plant, journal } = data;
  const addLink = (
    <Link to={`/plant/${plant.id}/journal/new`} className="btn btn--soft btn--block">
      <Icon name="plus" size={20} /> {t("journal.add")}
    </Link>
  );
  const onlyAdded = journal.length === 0 || (journal.length === 1 && journal[0].kind === "added" && journal[0].photoIds.length === 0);
  return (
    <>
      {addLink}
      {onlyAdded && (
        <EmptyState mood="happy" title={t("journal.emptyTitle")} text={t("journal.emptyText")} />
      )}
      {journal.length > 0 && (
        <ol className="timeline">
          {journal.map((e) => (
            <li key={e.id} className="timeline__item">
              <span className="timeline__dot" aria-hidden="true"><Icon name={KIND_ICON[e.kind] ?? "edit"} size={16} /></span>
              <div className="timeline__body">
                <div className="row row--between">
                  <strong>{t(`journal.kind.${e.kind}`)}</strong>
                  <time className="small muted" dateTime={e.date}>{fmtDate(e.date, settings.locale, { day: "numeric", month: "short", year: "numeric" })}</time>
                </div>
                {e.text && <p>{e.text}</p>}
                {e.health && <HealthBadge health={e.health} />}
                {e.heightCm != null && <p className="small muted">{t("journal.height", { cm: e.heightCm })}</p>}
                {e.photoIds.length > 0 && (
                  <div className="timeline__photos">
                    {e.photoIds.map((id) => (
                      <PhotoImg key={id} photoId={id} alt={t("journal.photoAlt")} className="timeline__photo" fallbackIcon="image" />
                    ))}
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </>
  );
}
