import { useEffect, useRef, useState } from "react";
import { Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Moss } from "../../components/Moss";
import { PhotoCapture } from "../../components/PhotoCapture";
import { QuotaBadge } from "../../components/QuotaBadge";
import { Icon } from "../../components/Icon";
import * as api from "../../api/endpoints";
import { ApiClientError } from "../../api/client";
import type { ImageInput } from "../../api/types";
import { processImage, toImageInput, type ProcessedImage } from "../../lib/image";
import { savePhoto } from "../../db/repos/photos";
import { putScan } from "../../db/repos/scans";
import { getPlant, listPlants } from "../../db/repos/plants";
import { getGarden } from "../../db/repos/gardens";
import { listLogsByPlant } from "../../db/repos/care";
import { canUse, consume, featureForMode } from "../../domain/quota";
import { checkMilestones } from "../../domain/milestones";
import { diffDays, localDateOfISO, nowISO, today as todayFn, uuid } from "../../domain/dates";
import type { ScanMode, ScanRecord } from "../../domain/types";
import { useSettings } from "../../state/SettingsContext";
import { useToast } from "../../state/ToastContext";
import { useOnline } from "../../hooks/useOnline";
import { ResultView } from "./ResultView";
import { useLiveQuery } from "../../hooks/useLiveQuery";

export const SCAN_MODES: ScanMode[] = ["identify", "diagnose", "weed", "water", "toxicity"];
const MAX_PHOTOS: Record<ScanMode, number> = { identify: 3, diagnose: 3, weed: 2, water: 2, toxicity: 2 };
const TIPS = ["tip1", "tip2", "tip3", "tip4"] as const;

interface Shot {
  id: string;
  img: ProcessedImage;
  url: string;
}
type Failure = "refused" | "validation" | "network" | "timeout" | "rate" | "upstream";
type Phase = "capture" | "analyzing" | "error" | "result";

function failureOf(e: unknown): Failure | "aborted" {
  if (!(e instanceof ApiClientError)) return "network";
  switch (e.code) {
    case "ABORTED":
      return "aborted";
    case "REFUSED":
      return "refused";
    case "VALIDATION_ERROR":
    case "PAYLOAD_TOO_LARGE":
      return "validation";
    case "TIMEOUT":
    case "UPSTREAM_TIMEOUT":
      return "timeout";
    case "RATE_LIMITED":
      return "rate";
    case "NETWORK":
      return "network";
    default:
      return "upstream";
  }
}

export default function ScanFlow() {
  const { mode: raw } = useParams();
  if (!SCAN_MODES.includes(raw as ScanMode)) return <Navigate to="/scan" replace />;
  return <Flow mode={raw as ScanMode} />;
}

function Flow({ mode }: { mode: ScanMode }) {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const online = useOnline();
  const [qs] = useSearchParams();

  const [shots, setShots] = useState<Shot[]>([]);
  const [plantId, setPlantId] = useState<string>(qs.get("plantId") ?? "");
  const [species, setSpecies] = useState(qs.get("name") ?? "");
  const [note, setNote] = useState("");
  const [phase, setPhase] = useState<Phase>("capture");
  const [failure, setFailure] = useState<Failure | null>(null);
  const [scan, setScan] = useState<ScanRecord | null>(null);
  const [tip, setTip] = useState(0);
  const ctrl = useRef<AbortController | null>(null);
  const urls = useRef<string[]>([]);
  const plants = useLiveQuery(() => listPlants(), []);
  const resultRef = useRef<HTMLDivElement>(null);

  const max = MAX_PHOTOS[mode];
  const feature = featureForMode(mode);
  const withPlant = mode === "diagnose" || mode === "water";
  const speciesOk = species.trim().length >= 2;
  const canAnalyze = shots.length > 0 || (mode === "toxicity" && speciesOk);

  useEffect(
    () => () => {
      ctrl.current?.abort();
      urls.current.forEach((u) => URL.revokeObjectURL(u));
    },
    [],
  );
  // A new result starts at the top of the page and takes focus, so it is what the user sees (and what
  // focus returns to) once any milestone celebration that fires alongside it is dismissed.
  useEffect(() => {
    if (phase !== "result") return;
    window.scrollTo(0, 0);
    resultRef.current?.focus({ preventScroll: true });
  }, [phase]);
  useEffect(() => {
    if (phase !== "analyzing") return;
    const id = window.setInterval(() => setTip((n) => (n + 1) % TIPS.length), 3500);
    return () => window.clearInterval(id);
  }, [phase]);

  const addPhoto = async (file: Blob) => {
    if (shots.length >= max) return;
    try {
      const img = await processImage(file);
      const url = URL.createObjectURL(img.thumb);
      urls.current.push(url);
      setShots((s) => (s.length >= max ? s : [...s, { id: uuid(), img, url }]));
    } catch {
      toast(t("plant.photoError"));
    }
  };
  const removePhoto = (id: string) => setShots((s) => s.filter((x) => x.id !== id));

  const reset = () => {
    setShots([]);
    setScan(null);
    setFailure(null);
    setPhase("capture");
  };

  const analyze = async () => {
    if (!canAnalyze) return;
    if (!online) {
      toast(t("common.needsConnection"));
      return;
    }
    if (!canUse(feature).allowed) {
      navigate(`/premium?reason=${feature}`);
      return;
    }
    const ac = new AbortController();
    ctrl.current = ac;
    setFailure(null);
    setPhase("analyzing");
    try {
      const locale = settings.locale;
      const images: ImageInput[] = shots.map((s) => toImageInput(s.img));
      const plant = withPlant && plantId ? await getPlant(plantId) : undefined;
      const ctx = plant ? { scientificName: plant.scientificName, commonName: plant.commonName } : null;
      const opts = { signal: ac.signal };
      let result: ScanRecord["result"];
      if (mode === "identify") {
        const loc = settings.location;
        result = (await api.identify({ images, locale, context: { lat: loc?.lat ?? null, lon: loc?.lon ?? null, gardenType: null } }, opts)).result;
      } else if (mode === "diagnose") {
        const garden = plant ? await getGarden(plant.gardenId) : undefined;
        result = (await api.diagnose({ images, locale, plant: ctx, symptomsNote: note.trim() || null, gardenType: garden?.type ?? null }, opts)).result;
      } else if (mode === "weed") {
        const loc = settings.location;
        result = (await api.weed({ images, locale, lat: loc?.lat ?? null, lon: loc?.lon ?? null }, opts)).result;
      } else if (mode === "water") {
        let lastWateredDaysAgo: number | null = null;
        if (plant) {
          const last = (await listLogsByPlant(plant.id)).find((l) => l.type === "water" && l.action === "done");
          if (last) lastWateredDaysAgo = Math.max(0, Math.min(365, diffDays(last.forDate ?? localDateOfISO(last.at), todayFn())));
        }
        result = (
          await api.waterCheck(
            { images, locale, plant: ctx, potType: plant?.pot.type ?? null, lastWateredDaysAgo, waterIntervalDays: plant ? Math.max(1, Math.round(plant.careProfile.waterIntervalDays)) : null },
            opts,
          )
        ).result;
      } else {
        result = (await api.toxicity({ images: images.length ? images : null, speciesName: speciesOk ? species.trim() : null, locale }, opts)).result;
      }
      // Only a 200 consumes quota (SPEC 8.1).
      consume(feature);
      const photoIds: string[] = [];
      for (const s of shots) photoIds.push((await savePhoto(s.img, plant?.id ?? null)).id);
      const rec: ScanRecord = {
        id: uuid(),
        mode,
        createdAt: nowISO(),
        photoIds,
        plantId: plant?.id ?? null,
        input: { speciesName: speciesOk && mode === "toxicity" ? species.trim() : null },
        result,
        isDemo: false,
      };
      await putScan(rec);
      setScan(rec);
      setPhase("result");
      // Let the result render (and take focus) before a milestone overlay can open on top of it.
      window.setTimeout(() => void checkMilestones(), 0);
    } catch (e) {
      const f = failureOf(e);
      if (f === "aborted") {
        setPhase("capture");
        return;
      }
      setFailure(f);
      setPhase("error");
    }
  };

  const title = t(`scan.mode.${mode}.title`);
  const hint = t(`scan.hint.${mode}`);
  const again = reset;

  return (
    <>
      <TopBar title={title} backTo="/scan" />
      <div className="page stack">
        {phase === "capture" && (
          <>
            <PhotoCapture max={max} photos={shots} onAdd={addPhoto} onRemove={removePhoto} hint={hint} />

            {mode === "toxicity" && (
              <div className="field">
                <label htmlFor="scan-species">{t("scan.tox.typeName")}</label>
                <input id="scan-species" className="input" value={species} maxLength={120} onChange={(e) => setSpecies(e.target.value)} placeholder={t("scan.tox.typePlaceholder")} autoComplete="off" />
                <span className="field__hint">{t("scan.tox.typeHint")}</span>
              </div>
            )}

            {withPlant && (
              <div className="field">
                <label htmlFor="scan-plant">{t("scan.whichPlant")}</label>
                <select id="scan-plant" className="input" value={plantId} onChange={(e) => setPlantId(e.target.value)}>
                  <option value="">{t("scan.noPlant")}</option>
                  {(plants.data ?? []).map((p) => (
                    <option key={p.id} value={p.id}>{p.nickname}</option>
                  ))}
                </select>
                <span className="field__hint">{t("scan.whichPlantHint")}</span>
              </div>
            )}

            {mode === "diagnose" && (
              <div className="field">
                <label htmlFor="scan-note">{t("scan.symptoms")}</label>
                <textarea id="scan-note" className="input" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("scan.symptomsPlaceholder")} />
              </div>
            )}

            <div className="stack" style={{ gap: 8 }}>
              <button type="button" className="btn btn--block" data-testid="analyze" onClick={analyze} disabled={!canAnalyze || !online} title={!online ? t("common.needsConnection") : undefined}>
                <Icon name="sparkle" size={20} /> {t("scan.analyze")}
              </button>
              <div className="center"><QuotaBadge feature={feature} /></div>
              {!online && <p className="small muted center">{t("common.needsConnection")}</p>}
            </div>
          </>
        )}

        {phase === "analyzing" && (
          <div className="analyzing" role="status" aria-live="polite" data-testid="analyzing">
            <Moss mood="thinking" size={140} decorative hop />
            <h2>{t("scan.analyzing")}</h2>
            <p className="muted">{t(`scan.analyzingTips.${TIPS[tip]}`)}</p>
            <button type="button" className="btn btn--secondary" onClick={() => ctrl.current?.abort()}>
              {t("common.cancel")}
            </button>
          </div>
        )}

        {phase === "error" && failure && (
          <div className="empty" role="alert" data-testid="scan-error">
            <Moss mood="worried" size={110} decorative />
            <h2>{t(`scan.error.${failure}.title`)}</h2>
            <p>{t(`scan.error.${failure}.text`)}</p>
            <div className="empty__actions">
              {failure !== "refused" && failure !== "validation" && (
                <button type="button" className="btn" onClick={analyze}>
                  {t("common.retry")}
                </button>
              )}
              <button type="button" className={"btn " + (failure === "refused" || failure === "validation" ? "" : "btn--secondary")} onClick={() => setPhase("capture")}>
                {t("scan.retake")}
              </button>
            </div>
          </div>
        )}

        {phase === "result" && scan && (
          <div ref={resultRef} tabIndex={-1} className="scan-result" data-testid="scan-result">
            <ResultView scan={scan} onAgain={again} />
          </div>
        )}
      </div>
    </>
  );
}
