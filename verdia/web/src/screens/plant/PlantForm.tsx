import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon } from "../../components/Icon";
import { Skeleton } from "../../components/States";
import { PhotoImg } from "../../components/PhotoImg";
import { listGardens } from "../../db/repos/gardens";
import { getPlant } from "../../db/repos/plants";
import { getScan } from "../../db/repos/scans";
import { deleteWishlist } from "../../db/repos/wishlist";
import { getDb } from "../../db/db";
import { savePhoto } from "../../db/repos/photos";
import * as api from "../../api/endpoints";
import { ApiClientError } from "../../api/client";
import { processImage, type ProcessedImage } from "../../lib/image";
import { createPlant, updatePlant } from "../../domain/plantService";
import { DEFAULT_CARE_PROFILE } from "../../domain/care/defaults";
import { today as todayFn } from "../../domain/dates";
import type { CareProfile, Garden, IdentifyResult, LightBand, Plant, PotType, ToxicitySummary } from "../../domain/types";
import type { LastWatered } from "../../domain/care/generate";
import { useToast } from "../../state/ToastContext";
import { useSettings } from "../../state/SettingsContext";
import { useOnline } from "../../hooks/useOnline";

const POTS: PotType[] = ["plastic", "terracotta", "ceramic_glazed", "self_watering", "fabric", "hanging_basket", "in_ground"];
const LIGHTS: LightBand[] = ["low", "medium", "bright_indirect", "direct"];
const LAST_WATERED: LastWatered[] = ["today", "1-3d", "4-7d", "gt1w", "unknown"];

export default function PlantForm() {
  const { t } = useTranslation();
  const { plantId } = useParams();
  const [qs] = useSearchParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { settings } = useSettings();
  const online = useOnline();
  const editing = !!plantId;

  const [loading, setLoading] = useState(true);
  const [gardens, setGardens] = useState<Garden[]>([]);
  const [existing, setExisting] = useState<Plant | null>(null);

  const [commonName, setCommonName] = useState("");
  const [scientificName, setScientificName] = useState<string | null>(null);
  const [family, setFamily] = useState<string | null>(null);
  const [nickname, setNickname] = useState("");
  const [gardenId, setGardenId] = useState("");
  const [careProfile, setCareProfile] = useState<CareProfile>(DEFAULT_CARE_PROFILE);
  const [profileSource, setProfileSource] = useState<Plant["careProfileSource"]>("default");
  const [toxicity, setToxicity] = useState<ToxicitySummary | null>(null);
  const [funFact, setFunFact] = useState<string | null>(null);
  const [source, setSource] = useState<Plant["source"]>("manual");
  const [scanId, setScanId] = useState<string | null>(null);
  const [coverPhotoId, setCoverPhotoId] = useState<string | null>(null);
  const [newPhoto, setNewPhoto] = useState<{ img: ProcessedImage; url: string } | null>(null);
  const [potType, setPotType] = useState<PotType>("plastic");
  const [potSize, setPotSize] = useState("");
  const [drainage, setDrainage] = useState(true);
  const [lightBand, setLightBand] = useState<LightBand | "">("");
  const [nearWindow, setNearWindow] = useState(false);
  const [lastWatered, setLastWatered] = useState<LastWatered>("unknown");
  const [acquiredAt, setAcquiredAt] = useState("");
  const [notes, setNotes] = useState("");

  const [errors, setErrors] = useState<{ name?: string; garden?: string }>({});
  const [planBusy, setPlanBusy] = useState(false);
  const [planMsg, setPlanMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [planSummary, setPlanSummary] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const autoPlan = useRef(false);
  const cameraRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const gs = await listGardens();
      if (!alive) return;
      setGardens(gs);
      const wantGarden = qs.get("gardenId");
      setGardenId(gs.find((g) => g.id === wantGarden)?.id ?? gs[0]?.id ?? "");

      if (plantId) {
        const p = await getPlant(plantId);
        if (!p) return navigate("/garden", { replace: true });
        if (!alive) return;
        setExisting(p);
        setCommonName(p.commonName);
        setScientificName(p.scientificName);
        setFamily(p.family);
        setNickname(p.nickname);
        setGardenId(p.gardenId);
        setCareProfile(p.careProfile);
        setProfileSource(p.careProfileSource);
        setToxicity(p.toxicity);
        setFunFact(p.funFact);
        setSource(p.source);
        setScanId(p.scanId);
        setCoverPhotoId(p.coverPhotoId);
        setPotType(p.pot.type);
        setPotSize(p.pot.sizeCm != null ? String(p.pot.sizeCm) : "");
        setDrainage(p.pot.hasDrainage);
        setLightBand(p.placement.lightBand ?? "");
        setNearWindow(p.placement.nearWindow);
        setAcquiredAt(p.acquiredAt ?? "");
        setNotes(p.notes);
      } else {
        const sid = qs.get("scanId");
        const species = qs.get("species");
        if (sid) {
          const scan = await getScan(sid);
          if (scan && scan.mode === "identify") {
            const r = scan.result as IdentifyResult;
            if (r.top) {
              setCommonName(r.top.commonNames[0] ?? r.top.scientificName);
              setScientificName(r.top.scientificName);
              setFamily(r.top.family);
              setNickname(r.top.commonNames[0] ?? r.top.scientificName);
            }
            if (r.careProfile) {
              setCareProfile(r.careProfile);
              setProfileSource(scan.isDemo ? "demo" : "identify");
            }
            setToxicity(r.toxicity);
            setFunFact(r.funFact);
            setSource(scan.isDemo ? "manual" : "identify");
            setScanId(scan.id);
            if (scan.photoIds[0]) setCoverPhotoId(scan.photoIds[0]);
            // an alternative was picked on the result screen: its care plan is re-requested below
            const altIdx = qs.get("alt");
            const alt = altIdx != null ? r.alternatives[Number(altIdx)] : undefined;
            if (alt) {
              setCommonName(alt.commonName);
              setScientificName(alt.scientificName);
              setFamily(null);
              setNickname(alt.commonName);
              setCareProfile(DEFAULT_CARE_PROFILE);
              setProfileSource("default");
              setToxicity(null);
              setFunFact(null);
              autoPlan.current = true;
            }
          }
        } else if (species) {
          setCommonName(species);
          setNickname(species);
          setSource(qs.get("from") === "wishlist" ? "wishlist" : "search");
          const wid = qs.get("wishlistId");
          const w = wid ? await (await getDb()).get("wishlist", wid) : undefined;
          if (w) {
            setScientificName(w.scientificName);
            if (w.careProfile) {
              setCareProfile(w.careProfile);
              setProfileSource(w.source === "identify" ? "identify" : "care_plan");
            }
            setToxicity(w.toxicity);
            if (w.photoId) setCoverPhotoId(w.photoId);
          }
        }
      }
      setLoading(false);
    })().catch(() => setLoading(false));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [plantId]);

  useEffect(() => () => {
    if (newPhoto) URL.revokeObjectURL(newPhoto.url);
  }, [newPhoto]);

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    try {
      const img = await processImage(file);
      if (newPhoto) URL.revokeObjectURL(newPhoto.url);
      setNewPhoto({ img, url: URL.createObjectURL(img.thumb) });
    } catch {
      toast(t("plant.photoError"));
    }
  };

  const generatePlan = async () => {
    const name = commonName.trim();
    if (name.length < 2) return;
    setPlanBusy(true);
    setPlanMsg(null);
    try {
      const res = await api.carePlan({ speciesName: name, locale: settings.locale }, { timeoutMs: 60_000 });
      const r = res.result;
      if (!r.matched || !r.careProfile) {
        setPlanMsg({ ok: false, text: t("plant.planNoMatch") });
      } else {
        setCareProfile(r.careProfile);
        setProfileSource("care_plan");
        if (r.toxicity) setToxicity(r.toxicity);
        if (r.scientificName) setScientificName(r.scientificName);
        setPlanSummary(r.summary);
        setPlanMsg({ ok: true, text: t("plant.planOk") });
      }
    } catch (e) {
      const code = e instanceof ApiClientError ? e.code : "NETWORK";
      setPlanMsg({ ok: false, text: code === "REFUSED" ? t("errors.refused") : t("plant.planError") });
    } finally {
      setPlanBusy(false);
    }
  };

  useEffect(() => {
    if (!loading && autoPlan.current && online) {
      autoPlan.current = false;
      void generatePlan();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!commonName.trim()) errs.name = t("plant.speciesError");
    if (!gardenId) errs.garden = t("plant.gardenError");
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(errs.name ? "p-species" : "p-garden")?.focus();
      return;
    }
    setSaving(true);
    try {
      let cover = coverPhotoId;
      if (newPhoto) cover = (await savePhoto(newPhoto.img, existing?.id ?? null)).id;
      const size = potSize.trim() ? Math.max(1, Math.min(200, Number(potSize))) : null;
      const base = {
        gardenId,
        nickname: nickname.trim() || commonName.trim(),
        scientificName,
        commonName: commonName.trim(),
        family,
        coverPhotoId: cover,
        careProfile,
        careProfileSource: profileSource,
        toxicity,
        pot: { type: potType, sizeCm: size != null && Number.isFinite(size) ? size : null, hasDrainage: drainage },
        placement: { lightBand: lightBand || null, lightLux: existing?.placement.lightLux ?? null, nearWindow },
        acquiredAt: acquiredAt || null,
        notes: notes.trim(),
        funFact,
      };
      if (existing) {
        await updatePlant(existing.id, base);
        toast(t("common.saved"));
        navigate(`/plant/${existing.id}`, { replace: true });
      } else {
        const p = await createPlant({ ...base, source, scanId }, lastWatered);
        const wid = qs.get("wishlistId");
        if (wid) await deleteWishlist(wid).catch(() => undefined);
        toast(t("plant.added", { name: p.nickname }));
        navigate(`/plant/${p.id}`, { replace: true });
      }
    } catch {
      toast(t("errors.generic"));
      setSaving(false);
    }
  };

  const photoView = newPhoto ? (
    <img src={newPhoto.url} alt={t("plant.photoPreview")} className="pform__photo-img" />
  ) : coverPhotoId ? (
    <PhotoImg photoId={coverPhotoId} variant="full" alt={t("plant.photoPreview")} className="pform__photo-img" size={44} />
  ) : (
    <div className="pform__photo-empty">
      <Icon name="camera" size={34} />
      <span>{t("plant.addPhoto")}</span>
    </div>
  );

  if (loading) {
    return (
      <>
        <TopBar title={editing ? t("plant.editTitle") : t("plant.newTitle")} back />
        <div className="page stack"><Skeleton h={220} r={22} /><Skeleton h={60} /><Skeleton h={60} /></div>
      </>
    );
  }

  if (gardens.length === 0) {
    return (
      <>
        <TopBar title={t("plant.newTitle")} back />
        <div className="page">
          <div className="card stack">
            <p>{t("plant.needGarden")}</p>
            <Link to="/garden/new" className="btn">{t("garden.newGarden")}</Link>
          </div>
        </div>
      </>
    );
  }

  const hasProfile = profileSource !== "default";
  const canGenerate = commonName.trim().length >= 2 && online;

  return (
    <>
      <TopBar title={editing ? t("plant.editTitle") : t("plant.newTitle")} back />
      <form className="page stack" onSubmit={submit} noValidate>
        {/* photo */}
        <div className="pform__photo">
          <div className="pform__photo-box">{photoView}</div>
          <div className="row" style={{ justifyContent: "center" }}>
            <button type="button" className="btn btn--sm btn--secondary" onClick={() => cameraRef.current?.click()}>
              <Icon name="camera" size={18} /> {t("plant.takePhoto")}
            </button>
            <button type="button" className="btn btn--sm btn--secondary" onClick={() => fileRef.current?.click()}>
              <Icon name="image" size={18} /> {t("plant.upload")}
            </button>
          </div>
          <input ref={cameraRef} type="file" accept="image/*" capture="environment" hidden aria-label={t("plant.takePhoto")} onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
          <input ref={fileRef} type="file" accept="image/*" hidden aria-label={t("plant.upload")} data-testid="plant-photo-input" onChange={(e) => { void pickPhoto(e.target.files?.[0]); e.target.value = ""; }} />
        </div>

        <div className="field">
          <label htmlFor="p-species">{t("plant.species")}</label>
          <input
            id="p-species"
            className="input"
            value={commonName}
            onChange={(e) => {
              setCommonName(e.target.value);
              setErrors((x) => ({ ...x, name: undefined }));
            }}
            placeholder={t("plant.speciesPlaceholder")}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "p-species-err" : "p-species-hint"}
            autoComplete="off"
          />
          {errors.name ? (
            <span id="p-species-err" className="field__error" role="alert">{errors.name}</span>
          ) : (
            <span id="p-species-hint" className="field__hint">
              {scientificName ? <em>{scientificName}</em> : t("plant.speciesHint")}
            </span>
          )}
        </div>

        <div className="field">
          <label htmlFor="p-nick">{t("plant.nickname")}</label>
          <input id="p-nick" className="input" value={nickname} onChange={(e) => setNickname(e.target.value)} placeholder={t("plant.nicknamePlaceholder")} maxLength={40} autoComplete="off" />
        </div>

        <div className="field">
          <label htmlFor="p-garden">{t("plant.garden")}</label>
          <select id="p-garden" className="input" value={gardenId} onChange={(e) => setGardenId(e.target.value)} aria-invalid={!!errors.garden}>
            {gardens.map((g) => (
              <option key={g.id} value={g.id}>{g.icon} {g.name}</option>
            ))}
          </select>
        </div>

        {/* care plan */}
        <section className="card card--tint stack" style={{ gap: 10 }} aria-live="polite">
          <div className="row">
            <Icon name="sparkle" size={22} />
            <strong className="grow">{t("plant.carePlan")}</strong>
            <span className={"tag " + (hasProfile ? "tag--ok" : "")}>{t(`plant.profileSource.${profileSource}`)}</span>
          </div>
          <p className="small">
            {t("plant.profileSummary", { water: careProfile.waterIntervalDays, light: t(`light.${careProfile.light}`) })}
          </p>
          {planSummary && <p className="small muted">{planSummary}</p>}
          {!hasProfile && <p className="small muted">{t("plant.defaultProfileNote")}</p>}
          <button type="button" className="btn btn--sm btn--soft" onClick={generatePlan} disabled={!canGenerate || planBusy} title={!online ? t("common.needsConnection") : undefined}>
            <Icon name="sparkle" size={18} /> {planBusy ? t("plant.generating") : t("plant.generate")}
          </button>
          {!online && <span className="small muted">{t("common.needsConnection")}</span>}
          {planMsg && (
            <p className={"small " + (planMsg.ok ? "" : "field__error")} role={planMsg.ok ? "status" : "alert"}>
              {planMsg.text}
            </p>
          )}
        </section>

        {/* pot */}
        <h2 className="section-title">{t("plant.potSection")}</h2>
        <div className="field">
          <label htmlFor="p-pot">{t("plant.potType")}</label>
          <select id="p-pot" className="input" value={potType} onChange={(e) => setPotType(e.target.value as PotType)}>
            {POTS.map((p) => (
              <option key={p} value={p}>{t(`plant.pot.${p}`)}</option>
            ))}
          </select>
        </div>
        <div className="grid2">
          <div className="field">
            <label htmlFor="p-size">{t("plant.potSize")}</label>
            <input id="p-size" className="input" type="number" inputMode="numeric" min={1} max={200} value={potSize} onChange={(e) => setPotSize(e.target.value)} placeholder="cm" />
          </div>
          <label className="check" style={{ alignSelf: "end" }}>
            <input type="checkbox" checked={drainage} onChange={(e) => setDrainage(e.target.checked)} />
            {t("plant.drainage")}
          </label>
        </div>

        <h2 className="section-title">{t("plant.placementSection")}</h2>
        <div className="field">
          <label htmlFor="p-light">{t("plant.light")}</label>
          <select id="p-light" className="input" value={lightBand} onChange={(e) => setLightBand(e.target.value as LightBand | "")}>
            <option value="">{t("plant.lightUnknown")}</option>
            {LIGHTS.map((l) => (
              <option key={l} value={l}>{t(`light.${l}`)}</option>
            ))}
          </select>
          <span className="field__hint">
            {t("plant.needsLight", { band: t(`light.${careProfile.light}`) })}{" "}
            <Link to="/scan/light" className="link-btn">{t("plant.measure")}</Link>
          </span>
        </div>
        <label className="check">
          <input type="checkbox" checked={nearWindow} onChange={(e) => setNearWindow(e.target.checked)} />
          {t("plant.nearWindow")}
        </label>

        {!editing && (
          <div className="field">
            <label htmlFor="p-last">{t("plant.lastWatered")}</label>
            <select id="p-last" className="input" value={lastWatered} onChange={(e) => setLastWatered(e.target.value as LastWatered)}>
              {LAST_WATERED.map((l) => (
                <option key={l} value={l}>{t(`plant.lastWateredOption.${l}`)}</option>
              ))}
            </select>
          </div>
        )}

        <div className="field">
          <label htmlFor="p-acq">{t("plant.acquired")}</label>
          <input id="p-acq" className="input" type="date" max={todayFn()} value={acquiredAt} onChange={(e) => setAcquiredAt(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="p-notes">{t("plant.notes")}</label>
          <textarea id="p-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn btn--block" disabled={saving}>
            {editing ? t("common.save") : t("plant.save")}
          </button>
        </div>
      </form>
    </>
  );
}
