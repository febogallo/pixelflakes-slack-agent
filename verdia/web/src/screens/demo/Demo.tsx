import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon } from "../../components/Icon";
import { ResultView } from "../scan/ResultView";
import { DEMO_DIAGNOSE, DEMO_IDENTIFY, DEMO_PHOTO_URL } from "../../demo/monstera";
import type { ScanRecord } from "../../domain/types";
import { createPlant } from "../../domain/plantService";
import { startTreatment } from "../../domain/treatment";
import { createGarden, listGardens } from "../../db/repos/gardens";
import { savePhoto } from "../../db/repos/photos";
import { putScan } from "../../db/repos/scans";
import { getDb } from "../../db/db";
import { processImage } from "../../lib/image";
import { nowISO, uuid } from "../../domain/dates";
import { useSettings } from "../../state/SettingsContext";
import { useToast } from "../../state/ToastContext";
import { useLiveQuery } from "../../hooks/useLiveQuery";

type Tab = "identify" | "diagnose";

/** SPEC 2.3 demo: a sick Monstera shown with the same result components as real scans. No API calls, no quota. */
export default function Demo() {
  const { t } = useTranslation();
  const { settings } = useSettings();
  const toast = useToast();
  const navigate = useNavigate();
  const [tab, setTab] = useState<Tab>("diagnose");
  const [busy, setBusy] = useState(false);
  const existing = useLiveQuery(async () => (await (await getDb()).getAll("plants")).find((p) => p.source === "demo") ?? null, []);

  const scans = useMemo(() => {
    const base = { createdAt: nowISO(), photoIds: [] as string[], plantId: null, input: { speciesName: null }, isDemo: true };
    const identify: ScanRecord = { ...base, id: "demo-identify", mode: "identify", result: DEMO_IDENTIFY[settings.locale] };
    const diagnose: ScanRecord = { ...base, id: "demo-diagnose", mode: "diagnose", result: DEMO_DIAGNOSE[settings.locale] };
    return { identify, diagnose };
  }, [settings.locale]);

  const addExample = async () => {
    setBusy(true);
    try {
      let garden = (await listGardens())[0];
      if (!garden) garden = await createGarden({ name: t("onboarding.defaultGarden"), type: "indoor_room" });
      let photoId: string | null = null;
      try {
        const blob = await (await fetch(DEMO_PHOTO_URL)).blob();
        photoId = (await savePhoto(await processImage(blob), null)).id;
      } catch {
        photoId = null; // offline or SVG decode unsupported: the plant just has no cover photo
      }
      const idRes = DEMO_IDENTIFY[settings.locale];
      const dgRes = DEMO_DIAGNOSE[settings.locale];
      const idScan: ScanRecord = { ...scans.identify, id: uuid(), createdAt: nowISO(), photoIds: photoId ? [photoId] : [] };
      const dgScan: ScanRecord = { ...scans.diagnose, id: uuid(), createdAt: nowISO(), photoIds: photoId ? [photoId] : [] };
      const top = idRes.top!;
      const plant = await createPlant(
        {
          gardenId: garden.id,
          nickname: t("demo.nickname"),
          scientificName: top.scientificName,
          commonName: top.commonNames[1] ?? top.commonNames[0],
          family: top.family,
          coverPhotoId: photoId,
          toxicity: idRes.toxicity,
          pot: { type: "plastic", sizeCm: null, hasDrainage: false },
          placement: { lightBand: null, lightLux: null, nearWindow: false },
          source: "demo",
          scanId: idScan.id,
          acquiredAt: null,
          notes: "",
          funFact: idRes.funFact,
          careProfile: idRes.careProfile ?? undefined,
          careProfileSource: "demo",
          health: "sick",
        },
        "1-3d",
      );
      await putScan({ ...idScan, plantId: plant.id });
      await putScan({ ...dgScan, plantId: plant.id });
      await startTreatment({ plantId: plant.id, scanId: dgScan.id, photoIds: dgScan.photoIds, result: dgRes });
      toast(t("demo.added"));
      navigate(`/plant/${plant.id}?tab=health`);
    } catch {
      toast(t("errors.generic"));
      setBusy(false);
    }
  };

  return (
    <>
      <TopBar title={t("scan.demo")} back />
      <div className="page stack">
        <div className="demo-ribbon" role="note">
          <Icon name="sparkle" size={18} /> {t("demo.ribbon")} · {t("demo.intro")}
        </div>
        <div className="seg" role="group" aria-label={t("demo.view")}>
          <button type="button" aria-pressed={tab === "identify"} onClick={() => setTab("identify")}>{t("scan.mode.identify.title")}</button>
          <button type="button" aria-pressed={tab === "diagnose"} onClick={() => setTab("diagnose")}>{t("scan.mode.diagnose.title")}</button>
        </div>

        <div data-testid={`demo-${tab}`}>
          <ResultView scan={scans[tab]} demo photoSrc={DEMO_PHOTO_URL} />
        </div>

        <div className="stack demo-cta">
          {existing.data ? (
            <Link to={`/plant/${existing.data.id}`} className="btn btn--soft btn--block">{t("demo.openAdded")}</Link>
          ) : (
            <button type="button" className="btn btn--block" onClick={addExample} disabled={busy}>
              <Icon name="plus" size={20} /> {t("demo.add")}
            </button>
          )}
          <Link to="/scan/identify" className="btn btn--secondary btn--block">
            <Icon name="scan" size={20} /> {t("demo.scanOwn")}
          </Link>
        </div>
      </div>
    </>
  );
}
