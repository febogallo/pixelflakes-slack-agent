import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { ConfirmSheet } from "../../components/Sheet";
import { Skeleton } from "../../components/States";
import { createGarden, deleteGarden, getGarden, listGardens, putGarden } from "../../db/repos/gardens";
import { listPlantsByGarden } from "../../db/repos/plants";
import { recomputeAll } from "../../domain/care/careService";
import { checkMilestones } from "../../domain/milestones";
import type { Garden, GardenType } from "../../domain/types";
import { useToast } from "../../state/ToastContext";

export const GARDEN_TYPES: GardenType[] = ["indoor_room", "office", "greenhouse", "balcony", "outdoor_garden"];
export const GARDEN_ICONS = ["🛋️", "🌿", "🪴", "🌳", "🌇", "🏡", "💼", "🍃", "🌻", "🌵", "🚪", "🪟"];

export default function GardenForm() {
  const { t } = useTranslation();
  const { gardenId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const editing = !!gardenId;
  const [loading, setLoading] = useState(editing);
  const [name, setName] = useState("");
  const [type, setType] = useState<GardenType>("indoor_room");
  const [icon, setIcon] = useState(GARDEN_ICONS[0]);
  const [covered, setCovered] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [existing, setExisting] = useState<Garden | null>(null);
  const [others, setOthers] = useState<Garden[]>([]);
  const [plantCount, setPlantCount] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [moveTo, setMoveTo] = useState<string>("");

  useEffect(() => {
    (async () => {
      if (!gardenId) return;
      const g = await getGarden(gardenId);
      if (!g) return navigate("/garden", { replace: true });
      setExisting(g);
      setName(g.name);
      setType(g.type);
      setIcon(g.icon);
      setCovered(g.covered);
      const all = await listGardens();
      setOthers(all.filter((x) => x.id !== gardenId));
      setPlantCount((await listPlantsByGarden(gardenId)).length);
      setMoveTo(all.find((x) => x.id !== gardenId)?.id ?? "");
      setLoading(false);
    })().catch(() => setLoading(false));
  }, [gardenId, navigate]);

  const coverable = type === "balcony" || type === "outdoor_garden";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const n = name.trim();
    if (n.length < 1 || n.length > 40) {
      setError(t("garden.nameError"));
      return;
    }
    setSaving(true);
    try {
      if (existing) {
        await putGarden({ ...existing, name: n, type, icon, covered: coverable ? covered : false });
        await recomputeAll({ gardenId: existing.id });
        toast(t("common.saved"));
        navigate(`/garden/${existing.id}`, { replace: true });
      } else {
        const g = await createGarden({ name: n, type, icon, covered: coverable ? covered : false });
        void checkMilestones();
        toast(t("garden.created", { name: g.name }));
        navigate(`/garden/${g.id}`, { replace: true });
      }
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    if (!existing) return;
    const target = plantCount > 0 && moveTo ? moveTo : null;
    await deleteGarden(existing.id, target);
    await recomputeAll();
    setConfirmDelete(false);
    toast(t("garden.deleted"));
    navigate("/garden", { replace: true });
  };

  return (
    <>
      <TopBar title={editing ? t("garden.editTitle") : t("garden.newTitle")} back />
      <form className="page stack" onSubmit={submit} noValidate>
        {loading ? (
          <Skeleton h={220} r={18} />
        ) : (
          <>
            <div className="field">
              <label htmlFor="g-name">{t("garden.name")}</label>
              <input
                id="g-name"
                className="input"
                value={name}
                maxLength={40}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                aria-invalid={!!error}
                aria-describedby={error ? "g-name-err" : undefined}
                placeholder={t("garden.namePlaceholder")}
                autoComplete="off"
              />
              {error && (
                <span id="g-name-err" className="field__error" role="alert">
                  {error}
                </span>
              )}
            </div>

            <fieldset className="field fieldset">
              <legend className="field__label">{t("garden.typeLabel")}</legend>
              <div className="chip-wrap">
                {GARDEN_TYPES.map((gt) => (
                  <button key={gt} type="button" className="chip" aria-pressed={type === gt} onClick={() => setType(gt)}>
                    {t(`garden.type.${gt}`)}
                  </button>
                ))}
              </div>
            </fieldset>

            <fieldset className="field fieldset">
              <legend className="field__label">{t("garden.icon")}</legend>
              <div className="chip-wrap">
                {GARDEN_ICONS.map((ic) => (
                  <button key={ic} type="button" className="emoji-btn" aria-pressed={icon === ic} aria-label={ic} onClick={() => setIcon(ic)}>
                    {ic}
                  </button>
                ))}
              </div>
            </fieldset>

            {coverable && (
              <label className="check">
                <input type="checkbox" checked={covered} onChange={(e) => setCovered(e.target.checked)} />
                <span>
                  {t("garden.covered")}
                  <span className="field__hint" style={{ display: "block", fontWeight: 400 }}>
                    {t("garden.coveredHint")}
                  </span>
                </span>
              </label>
            )}

            <div className="form-actions">
              <button type="submit" className="btn btn--block" disabled={saving}>
                {t("common.save")}
              </button>
              {editing && (
                <button type="button" className="btn btn--secondary btn--block danger-text" onClick={() => setConfirmDelete(true)}>
                  {t("garden.delete")}
                </button>
              )}
            </div>
          </>
        )}
      </form>

      <ConfirmSheet
        open={confirmDelete}
        title={t("garden.deleteTitle", { name: existing?.name ?? "" })}
        text={plantCount > 0 ? t("garden.deleteWithPlants", { count: plantCount }) : t("garden.deleteEmpty")}
        confirmLabel={plantCount > 0 && moveTo ? t("garden.moveAndDelete") : plantCount > 0 ? t("garden.deleteAll") : t("garden.delete")}
        danger
        onConfirm={remove}
        onCancel={() => setConfirmDelete(false)}
      >
        {plantCount > 0 && others.length > 0 && (
          <div className="field">
            <label htmlFor="g-move">{t("garden.moveTo")}</label>
            <select id="g-move" className="input" value={moveTo} onChange={(e) => setMoveTo(e.target.value)}>
              {others.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.icon} {o.name}
                </option>
              ))}
              <option value="">{t("garden.deletePlantsOption")}</option>
            </select>
          </div>
        )}
      </ConfirmSheet>
    </>
  );
}
