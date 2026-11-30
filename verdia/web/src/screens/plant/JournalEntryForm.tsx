import { useRef, useState, type FormEvent } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon } from "../../components/Icon";
import { processImage, type ProcessedImage } from "../../lib/image";
import { savePhoto } from "../../db/repos/photos";
import { putJournal } from "../../db/repos/journal";
import { getPlant } from "../../db/repos/plants";
import { updatePlant } from "../../domain/plantService";
import { checkMilestones } from "../../domain/milestones";
import { nowISO, today as todayFn, uuid } from "../../domain/dates";
import type { HealthStatus } from "../../domain/types";
import { useToast } from "../../state/ToastContext";

const MAX_PHOTOS = 6;
const STATES: HealthStatus[] = ["thriving", "ok", "needs_attention", "sick", "recovering"];

export default function JournalEntryForm() {
  const { t } = useTranslation();
  const { plantId } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const [photos, setPhotos] = useState<Array<{ img: ProcessedImage; url: string }>>([]);
  const [text, setText] = useState("");
  const [health, setHealth] = useState<HealthStatus | "">("");
  const [height, setHeight] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const add = async (files: FileList | null) => {
    if (!files) return;
    for (const f of Array.from(files).slice(0, MAX_PHOTOS - photos.length)) {
      try {
        const img = await processImage(f);
        setPhotos((cur) => (cur.length >= MAX_PHOTOS ? cur : [...cur, { img, url: URL.createObjectURL(img.thumb) }]));
      } catch {
        toast(t("plant.photoError"));
      }
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!plantId) return;
    const h = height.trim() ? Number(height) : null;
    if (!photos.length && !text.trim() && !health && h == null) {
      setError(t("journal.emptyError"));
      return;
    }
    if (h != null && (!Number.isFinite(h) || h < 0 || h > 1000)) {
      setError(t("journal.heightError"));
      return;
    }
    setSaving(true);
    try {
      const plant = await getPlant(plantId);
      if (!plant) throw new Error("missing");
      const saved = [];
      for (const p of photos) saved.push(await savePhoto(p.img, plantId));
      const changedHealth = health && health !== plant.health ? health : null;
      await putJournal({
        id: uuid(),
        plantId,
        date: todayFn(),
        kind: saved.length ? "photo" : changedHealth ? "health" : "note",
        text: text.trim() || null,
        photoIds: saved.map((s) => s.id),
        health: health || null,
        heightCm: h,
        diagnosisId: null,
        createdAt: nowISO(),
      });
      const patch: Partial<typeof plant> = {};
      if (changedHealth) patch.health = changedHealth;
      if (!plant.coverPhotoId && saved[0]) patch.coverPhotoId = saved[0].id;
      if (Object.keys(patch).length) await updatePlant(plantId, patch);
      photos.forEach((p) => URL.revokeObjectURL(p.url));
      toast(t("journal.saved"));
      void checkMilestones();
      navigate(`/plant/${plantId}?tab=journal`, { replace: true });
    } catch {
      toast(t("errors.generic"));
      setSaving(false);
    }
  };

  return (
    <>
      <TopBar title={t("journal.newTitle")} back />
      <form className="page stack" onSubmit={submit} noValidate>
        <div className="field">
          <span className="field__label">{t("journal.photos")}</span>
          <div className="thumbs">
            {photos.map((p, i) => (
              <div key={p.url} className="thumbs__item">
                <img src={p.url} alt={t("journal.photoN", { n: i + 1 })} />
                <button
                  type="button"
                  className="thumbs__remove"
                  aria-label={t("journal.removePhoto", { n: i + 1 })}
                  onClick={() => {
                    URL.revokeObjectURL(p.url);
                    setPhotos((cur) => cur.filter((x) => x !== p));
                  }}
                >
                  <Icon name="close" size={16} strokeWidth={3} />
                </button>
              </div>
            ))}
            {photos.length < MAX_PHOTOS && (
              <button type="button" className="thumbs__add" onClick={() => fileRef.current?.click()}>
                <Icon name="camera" size={26} />
                <span className="small">{t("journal.addPhoto")}</span>
              </button>
            )}
          </div>
          <input ref={fileRef} type="file" accept="image/*" multiple hidden aria-label={t("journal.addPhoto")} data-testid="journal-photo-input" onChange={(e) => { void add(e.target.files); e.target.value = ""; }} />
        </div>

        <div className="field">
          <label htmlFor="j-text">{t("journal.note")}</label>
          <textarea id="j-text" className="input" value={text} maxLength={2000} onChange={(e) => { setText(e.target.value); setError(null); }} placeholder={t("journal.notePlaceholder")} />
        </div>

        <div className="field">
          <label htmlFor="j-health">{t("journal.health")}</label>
          <select id="j-health" className="input" value={health} onChange={(e) => { setHealth(e.target.value as HealthStatus | ""); setError(null); }}>
            <option value="">{t("journal.noChange")}</option>
            {STATES.map((s) => <option key={s} value={s}>{t(`health.${s}`)}</option>)}
          </select>
        </div>

        <div className="field">
          <label htmlFor="j-height">{t("journal.heightLabel")}</label>
          <input id="j-height" className="input" type="number" inputMode="decimal" min={0} step="0.5" value={height} onChange={(e) => { setHeight(e.target.value); setError(null); }} />
        </div>

        {error && <p className="field__error" role="alert">{error}</p>}
        <div className="form-actions">
          <button type="submit" className="btn btn--block" disabled={saving}>{t("common.save")}</button>
        </div>
      </form>
    </>
  );
}
