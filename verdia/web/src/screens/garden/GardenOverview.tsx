import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon } from "../../components/Icon";
import { Sheet } from "../../components/Sheet";
import { PlantCard, nextTaskOf } from "../../components/PlantCard";
import { EmptyState, ErrorState, SkeletonList } from "../../components/States";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { getDb } from "../../db/db";
import { today as todayFn } from "../../domain/dates";
import type { CareTask, Garden, Plant } from "../../domain/types";

type Sort = "next" | "name" | "recent";

interface GardenData {
  gardens: Garden[];
  plants: Plant[];
  tasks: CareTask[];
}

async function load(): Promise<GardenData> {
  const db = await getDb();
  const [gardens, plants, tasks] = await Promise.all([
    db.getAllFromIndex("gardens", "by-sort"),
    db.getAll("plants"),
    db.getAll("careTasks"),
  ]);
  return { gardens, plants: plants.filter((p) => !p.archivedAt), tasks };
}

export default function GardenOverview() {
  const { t } = useTranslation();
  const { gardenId } = useParams();
  const navigate = useNavigate();
  const q = useLiveQuery(load, []);
  const [sort, setSort] = useState<Sort>("next");
  const [attentionOnly, setAttentionOnly] = useState(false);
  const [fab, setFab] = useState(false);
  const today = todayFn();

  const data = q.data;
  const garden = data?.gardens.find((g) => g.id === gardenId);

  const view = useMemo(() => {
    if (!data) return [];
    let list = data.plants.filter((p) => !gardenId || p.gardenId === gardenId);
    if (attentionOnly) list = list.filter((p) => p.health === "needs_attention" || p.health === "sick");
    const nextOf = (p: Plant) => nextTaskOf(data.tasks.filter((x) => x.plantId === p.id));
    const withNext = list.map((p) => ({ plant: p, next: nextOf(p) }));
    withNext.sort((a, b) => {
      if (sort === "name") return a.plant.nickname.localeCompare(b.plant.nickname);
      if (sort === "recent") return a.plant.createdAt < b.plant.createdAt ? 1 : -1;
      const da = a.next?.nextDue ?? "9999";
      const db_ = b.next?.nextDue ?? "9999";
      return da === db_ ? a.plant.nickname.localeCompare(b.plant.nickname) : da < db_ ? -1 : 1;
    });
    return withNext;
  }, [data, gardenId, sort, attentionOnly]);

  const countIn = (id: string) => data?.plants.filter((p) => p.gardenId === id).length ?? 0;

  if (q.error) return (<><TopBar title={t("nav.garden")} search /><ErrorState onRetry={q.reload} /></>);

  if (gardenId && data && !garden) {
    return (
      <>
        <TopBar title={t("nav.garden")} backTo="/garden" />
        <EmptyState mood="worried" title={t("garden.notFound")}>
          <Link to="/garden" className="btn">{t("garden.backToAll")}</Link>
        </EmptyState>
      </>
    );
  }

  const addTo = gardenId ? `?gardenId=${gardenId}` : "";

  return (
    <>
      <TopBar title={garden ? garden.name : t("nav.garden")} back={!!garden} backTo={garden ? "/garden" : undefined} search />
      <div className="page stack">
        {!data ? (
          <SkeletonList rows={4} h={120} />
        ) : (
          <>
            <nav className="chip-row" aria-label={t("garden.gardens")}>
              <Link to="/garden" aria-current={!gardenId ? "page" : undefined} className={"chip" + (!gardenId ? " chip--selected" : "")}>
                {t("garden.all")}
                <span className="chip__count">{data.plants.length}</span>
              </Link>
              {data.gardens.map((g) => (
                <Link
                  key={g.id}
                  to={`/garden/${g.id}`}
                  aria-current={g.id === gardenId ? "page" : undefined}
                  className={"chip" + (g.id === gardenId ? " chip--selected" : "")}
                >
                  <span aria-hidden="true">{g.icon}</span> {g.name}
                  <span className="chip__count">{countIn(g.id)}</span>
                </Link>
              ))}
              <Link to="/garden/new" className="chip" aria-label={t("garden.newGarden")}>
                <Icon name="plus" size={18} strokeWidth={2.6} />
              </Link>
            </nav>

            {garden && (
              <section className="card ghead">
                <div className="ghead__icon" aria-hidden="true">{garden.icon}</div>
                <div className="grow">
                  <h2>{garden.name}</h2>
                  <p className="muted small">
                    {t(`garden.type.${garden.type}`)}
                    {garden.covered ? ` · ${t("garden.coveredShort")}` : ""} · {t("garden.plantCount", { count: countIn(garden.id) })}
                  </p>
                  {garden.lightBand && (
                    <p className="small">
                      <Icon name="sun" size={14} style={{ display: "inline", verticalAlign: "-2px" }} /> {t("garden.lightSaved", { band: t(`light.${garden.lightBand}`) })}
                    </p>
                  )}
                </div>
                <Link to={`/garden/${garden.id}/edit`} className="icon-btn icon-btn--filled" aria-label={t("garden.edit")}>
                  <Icon name="edit" size={20} />
                </Link>
              </section>
            )}

            {data.plants.length === 0 ? (
              <EmptyState mood="happy" title={t("today.emptyTitle")} text={t("today.emptyText")}>
                <Link to="/scan/identify" className="btn"><Icon name="scan" size={20} /> {t("today.identify")}</Link>
                <Link to="/plant/new" className="btn btn--secondary">{t("today.addManually")}</Link>
                <Link to="/demo" className="btn btn--ghost">{t("today.seeExample")}</Link>
              </EmptyState>
            ) : (
              <>
                <div className="row row--between row--wrap">
                  <label className="sortsel">
                    <span className="sr-only">{t("garden.sort")}</span>
                    <select className="input input--sm" value={sort} onChange={(e) => setSort(e.target.value as Sort)}>
                      <option value="next">{t("garden.sortNext")}</option>
                      <option value="name">{t("garden.sortName")}</option>
                      <option value="recent">{t("garden.sortRecent")}</option>
                    </select>
                  </label>
                  <button type="button" className="chip" aria-pressed={attentionOnly} onClick={() => setAttentionOnly((v) => !v)}>
                    <Icon name="warning" size={16} /> {t("garden.needsAttention")}
                  </button>
                </div>

                {view.length === 0 ? (
                  <EmptyState mood="happy" title={garden && !attentionOnly ? t("garden.emptyGardenTitle") : t("garden.nothingHere")} text={garden && !attentionOnly ? t("garden.emptyGardenText") : undefined}>
                    {garden && !attentionOnly && (
                      <button type="button" className="btn" onClick={() => setFab(true)}>
                        <Icon name="plus" size={20} /> {t("garden.addPlant")}
                      </button>
                    )}
                  </EmptyState>
                ) : (
                  <ul className="pgrid">
                    {view.map(({ plant, next }) => (
                      <li key={plant.id}>
                        <PlantCard plant={plant} next={next} today={today} />
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </>
        )}
      </div>

      <button type="button" className="fab" onClick={() => setFab(true)} aria-label={t("garden.addPlant")}>
        <Icon name="plus" size={28} strokeWidth={2.6} />
      </button>

      <Sheet open={fab} onClose={() => setFab(false)} title={t("garden.addPlant")}>
        <ul className="menu-list">
          <li>
            <button type="button" onClick={() => navigate("/scan/identify")}>
              <Icon name="camera" /> {t("garden.fabIdentify")}
            </button>
          </li>
          <li>
            <button type="button" onClick={() => navigate(`/plant/new${addTo}`)}>
              <Icon name="edit" /> {t("garden.fabManual")}
            </button>
          </li>
          <li>
            <button type="button" onClick={() => navigate("/wishlist")}>
              <Icon name="heart" /> {t("garden.fabWishlist")}
            </button>
          </li>
        </ul>
      </Sheet>
    </>
  );
}
