import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon } from "../../components/Icon";
import { Sheet, ConfirmSheet } from "../../components/Sheet";
import { HealthBadge } from "../../components/HealthBadge";
import { PhotoImg } from "../../components/PhotoImg";
import { EmptyState, ErrorState, Skeleton } from "../../components/States";
import { usePlant } from "../../hooks/usePlant";
import { archivePlant, updatePlant } from "../../domain/plantService";
import { deletePlantCascade } from "../../db/repos/plants";
import { recomputeAll } from "../../domain/care/careService";
import { useToast } from "../../state/ToastContext";
import CareTab from "./tabs/CareTab";
import JournalTab from "./tabs/JournalTab";
import HealthTab from "./tabs/HealthTab";
import InfoTab from "./tabs/InfoTab";

const TABS = ["care", "journal", "health", "info"] as const;
type Tab = (typeof TABS)[number];

export default function PlantDetail() {
  const { t } = useTranslation();
  const { plantId } = useParams();
  const [qs, setQs] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const q = usePlant(plantId);
  const [menu, setMenu] = useState(false);
  const [moving, setMoving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [gallery, setGallery] = useState(false);

  const tab: Tab = (TABS as readonly string[]).includes(qs.get("tab") ?? "") ? (qs.get("tab") as Tab) : "care";
  const setTab = (next: Tab) => setQs({ tab: next }, { replace: true });

  if (q.loading && !q.data) {
    return (
      <>
        <TopBar title="" back />
        <div className="page stack"><Skeleton h={220} r={26} /><Skeleton h={40} /><Skeleton h={120} r={18} /></div>
      </>
    );
  }
  if (q.error) return (<><TopBar title="" back /><ErrorState onRetry={q.reload} /></>);
  const d = q.data;
  if (!d) {
    return (
      <>
        <TopBar title="" backTo="/garden" />
        <EmptyState mood="worried" title={t("plant.notFound")}>
          <Link to="/garden" className="btn">{t("garden.backToAll")}</Link>
        </EmptyState>
      </>
    );
  }
  const { plant, garden } = d;

  const doDelete = async () => {
    await deletePlantCascade(plant.id);
    setConfirmDelete(false);
    toast(t("plant.deleted", { name: plant.nickname }));
    navigate("/garden", { replace: true });
  };

  return (
    <>
      <TopBar
        title=""
        back
        actions={
          <button type="button" className="icon-btn icon-btn--filled" aria-label={t("plant.more")} onClick={() => setMenu(true)}>
            <Icon name="more" />
          </button>
        }
      />
      <div className="page stack" style={{ paddingTop: 0 }}>
        <section className="phero">
          <button
            type="button"
            className="phero__photo"
            onClick={() => plant.coverPhotoId && setGallery(true)}
            aria-label={plant.coverPhotoId ? t("plant.openPhoto") : t("plant.noPhoto")}
            disabled={!plant.coverPhotoId}
          >
            <PhotoImg photoId={plant.coverPhotoId} variant="full" alt="" fallbackIcon="garden" size={56} />
          </button>
          <div className="phero__text">
            <h1>{plant.nickname}</h1>
            <p className="italic muted">{plant.scientificName ?? plant.commonName}</p>
            <div className="row row--wrap" style={{ marginTop: 6 }}>
              <HealthBadge health={plant.health} />
              {garden && (
                <Link to={`/garden/${garden.id}`} className="tag tag--link">
                  <span aria-hidden="true">{garden.icon}</span> {garden.name}
                </Link>
              )}
            </div>
          </div>
        </section>

        <Link to={`/moss?plantId=${plant.id}`} className="btn btn--soft btn--block">
          <Icon name="chat" size={20} /> {t("plant.askMoss")}
        </Link>

        <div className="tabs" role="tablist" aria-label={t("plant.sections")}>
          {TABS.map((x) => (
            <button
              key={x}
              type="button"
              role="tab"
              id={`tab-${x}`}
              aria-selected={tab === x}
              aria-controls={`panel-${x}`}
              tabIndex={tab === x ? 0 : -1}
              className="tabs__tab"
              onClick={() => setTab(x)}
              onKeyDown={(e) => {
                const i = TABS.indexOf(x);
                if (e.key === "ArrowRight") setTab(TABS[(i + 1) % TABS.length]);
                if (e.key === "ArrowLeft") setTab(TABS[(i + TABS.length - 1) % TABS.length]);
              }}
            >
              {t(`plant.tab.${x}`)}
            </button>
          ))}
        </div>

        <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="stack">
          {tab === "care" && <CareTab data={d} />}
          {tab === "journal" && <JournalTab data={d} />}
          {tab === "health" && <HealthTab data={d} />}
          {tab === "info" && <InfoTab data={d} />}
        </div>
      </div>

      <Sheet open={menu} onClose={() => setMenu(false)} title={plant.nickname}>
        <ul className="menu-list">
          <li>
            <Link to={`/plant/${plant.id}/edit`}><Icon name="edit" /> {t("plant.edit")}</Link>
          </li>
          <li>
            <button type="button" onClick={() => { setMenu(false); setMoving(true); }}>
              <Icon name="garden" /> {t("plant.move")}
            </button>
          </li>
          <li>
            <button
              type="button"
              onClick={async () => {
                await archivePlant(plant.id);
                setMenu(false);
                toast(t("plant.archived", { name: plant.nickname }));
                navigate("/garden", { replace: true });
              }}
            >
              <Icon name="download" /> {t("plant.archive")}
            </button>
          </li>
          <li>
            <button type="button" className="danger" onClick={() => { setMenu(false); setConfirmDelete(true); }}>
              <Icon name="trash" /> {t("plant.delete")}
            </button>
          </li>
        </ul>
      </Sheet>

      <Sheet open={moving} onClose={() => setMoving(false)} title={t("plant.move")}>
        <ul className="menu-list">
          {d.gardens.map((g) => (
            <li key={g.id}>
              <button
                type="button"
                aria-current={g.id === plant.gardenId ? "true" : undefined}
                onClick={async () => {
                  await updatePlant(plant.id, { gardenId: g.id });
                  await recomputeAll({ plantId: plant.id });
                  setMoving(false);
                  toast(t("plant.moved", { garden: g.name }));
                }}
              >
                <span aria-hidden="true">{g.icon}</span> {g.name} {g.id === plant.gardenId && <Icon name="check" size={18} />}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>

      <ConfirmSheet
        open={confirmDelete}
        title={t("plant.deleteTitle", { name: plant.nickname })}
        text={t("plant.deleteText")}
        confirmLabel={t("plant.delete")}
        danger
        onConfirm={doDelete}
        onCancel={() => setConfirmDelete(false)}
      />

      <Sheet open={gallery} onClose={() => setGallery(false)} title={plant.nickname}>
        <PhotoImg photoId={plant.coverPhotoId} variant="full" alt={plant.nickname} className="gallery-img" />
      </Sheet>
    </>
  );
}
