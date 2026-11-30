import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { Icon } from "../../components/Icon";
import { Moss } from "../../components/Moss";
import { Sheet } from "../../components/Sheet";
import { PlantPickerSheet } from "../../components/PlantPickerSheet";
import { useSettings } from "../../state/SettingsContext";
import { useToast } from "../../state/ToastContext";
import { useLiveQuery } from "../../hooks/useLiveQuery";
import { listPlants } from "../../db/repos/plants";
import { getGarden, listGardens, putGarden } from "../../db/repos/gardens";
import { updatePlant } from "../../domain/plantService";
import type { LightBand } from "../../domain/types";
import { BAND_ORDER, BAND_RANGE, barPosition, LightMeterError, startLightMeter, type LightMeterErrorCode, type Reading } from "../../lib/lightMeter";

type Status = "starting" | "running" | LightMeterErrorCode;

const fmt = (n: number, locale: string) => new Intl.NumberFormat(locale).format(n);

export default function LightMeter() {
  const { t, i18n } = useTranslation();
  const { settings, update } = useSettings();
  const toast = useToast();
  const [status, setStatus] = useState<Status>("starting");
  const [reading, setReading] = useState<Reading | null>(null);
  const [held, setHeld] = useState(false);
  const [manual, setManual] = useState<LightBand | null>(null);
  const [calOpen, setCalOpen] = useState(false);
  const [saveOpen, setSaveOpen] = useState<null | "choose" | "plant" | "garden">(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const heldRef = useRef(false);
  const calRef = useRef(settings.lightCalibration);
  calRef.current = settings.lightCalibration;
  heldRef.current = held;
  const plants = useLiveQuery(() => listPlants(), []);
  const gardens = useLiveQuery(() => listGardens(), []);

  useEffect(() => {
    let stop: (() => void) | null = null;
    let alive = true;
    startLightMeter(
      (r) => {
        if (!heldRef.current) setReading(r);
      },
      { getCalibration: () => calRef.current, video: videoRef.current },
    )
      .then((s) => {
        if (!alive) s();
        else {
          stop = s;
          setStatus("running");
        }
      })
      .catch((e: unknown) => alive && setStatus(e instanceof LightMeterError ? e.code : "failed"));
    return () => {
      alive = false;
      stop?.();
    };
  }, []);

  const live = status === "running";
  const band: LightBand | null = live ? (reading?.band ?? null) : manual;
  const lux = live ? (reading?.lux ?? null) : manual ? BAND_RANGE[manual].min : null;
  const range = band ? BAND_RANGE[band] : null;
  const rangeText = range
    ? range.max == null
      ? t("lightMeter.over", { min: fmt(range.min, i18n.language) })
      : range.min === 0
        ? t("lightMeter.under", { max: fmt(range.max, i18n.language) })
        : t("lightMeter.between", { min: fmt(range.min, i18n.language), max: fmt(range.max, i18n.language) })
    : null;
  const pos = lux != null ? barPosition(live ? lux : BAND_RANGE[manual!].min + 1) : 0;

  const saveToPlant = async (plantId: string) => {
    if (!band) return;
    await updatePlant(plantId, { placement: { ...(plants.data?.find((p) => p.id === plantId)?.placement ?? { lightLux: null, nearWindow: false, lightBand: null }), lightBand: band, lightLux: live && lux != null ? lux : null } });
    setSaveOpen(null);
    toast(t("lightMeter.savedPlant", { name: plants.data?.find((p) => p.id === plantId)?.nickname ?? "" }));
  };
  const saveToGarden = async (gardenId: string) => {
    if (!band) return;
    const g = await getGarden(gardenId);
    if (g) await putGarden({ ...g, lightBand: band });
    setSaveOpen(null);
    toast(t("lightMeter.savedGarden", { name: g?.name ?? "" }));
  };

  return (
    <>
      <TopBar title={t("scan.light")} backTo="/scan" />
      <div className="page stack">
        <p className="muted">{t("lightMeter.instructions")}</p>

        <section className="card lightmeter" aria-label={t("scan.light")}>
          <video ref={videoRef} className={"lightmeter__video" + (live && reading?.source === "camera" ? "" : " is-hidden")} playsInline muted aria-hidden="true" />
          {status === "starting" && (
            <div className="lightmeter__state" role="status">
              <Moss mood="thinking" size={72} decorative />
              <p>{t("lightMeter.starting")}</p>
            </div>
          )}
          {(status === "denied" || status === "unsupported" || status === "failed") && (
            <div className="lightmeter__state" role="status" data-testid="light-fallback">
              <Moss mood="worried" size={72} decorative />
              <h2>{t(`lightMeter.${status}.title`)}</h2>
              <p>{t(`lightMeter.${status}.text`)}</p>
              <fieldset className="fieldset" style={{ width: "100%" }}>
                <legend>{t("lightMeter.manualTitle")}</legend>
                <div className="chip-wrap" role="radiogroup" aria-label={t("lightMeter.manualTitle")}>
                  {BAND_ORDER.map((b) => (
                    <button key={b} type="button" role="radio" aria-checked={manual === b} className="chip" onClick={() => setManual(b)}>
                      {t(`light.${b}`)}
                    </button>
                  ))}
                </div>
              </fieldset>
            </div>
          )}

          {band && (
            <div className="lightmeter__readout" aria-live="polite">
              <p className="small muted">{live ? (reading?.source === "sensor" ? t("lightMeter.sourceSensor") : t("lightMeter.sourceCamera")) : t("lightMeter.sourceManual")}{held ? ` · ${t("lightMeter.held")}` : ""}</p>
              <h2 className="lightmeter__band" data-testid="light-band">{t(`light.${band}`)}</h2>
              <p className="lightmeter__lux">{live && lux != null ? `≈ ${fmt(lux, i18n.language)} lux` : rangeText}{live && rangeText ? ` · ${rangeText}` : ""}</p>
              <div className="lightbar" role="img" aria-label={t(`light.${band}`)}>
                {BAND_ORDER.map((b) => (
                  <span key={b} className={"lightbar__seg" + (b === band ? " is-on" : "")} />
                ))}
                <span className="lightbar__marker" style={{ left: `${pos * 100}%` }} />
              </div>
              <div className="lightbar__labels" aria-hidden="true">
                {BAND_ORDER.map((b) => (
                  <span key={b}>{t(`lightMeter.short.${b}`)}</span>
                ))}
              </div>
              <p className="lightmeter__advice">{t(`lightMeter.advice.${band}`)}</p>
            </div>
          )}
        </section>

        <div className="chip-wrap">
          {live && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => setHeld((h) => !h)} aria-pressed={held}>
              <Icon name={held ? "skip" : "clock"} size={18} /> {held ? t("lightMeter.resume") : t("lightMeter.hold")}
            </button>
          )}
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => setCalOpen(true)}>
            <Icon name="gear" size={18} /> {t("lightMeter.calibrate")}
          </button>
          <button type="button" className="btn btn--sm" onClick={() => setSaveOpen("choose")} disabled={!band}>
            <Icon name="check" size={18} /> {t("lightMeter.save")}
          </button>
        </div>
        <p className="small muted">{t("lightMeter.note")}</p>

        {band && (
          <section className="stack" style={{ gap: 8 }}>
            <h3 className="section-title">{t("lightMeter.suitability")}</h3>
            {plants.data && plants.data.length === 0 ? (
              <p className="small muted">{t("lightMeter.noPlants")}</p>
            ) : (
              <ul className="suit">
                {(plants.data ?? []).map((p) => {
                  const ok = p.careProfile.light === band;
                  return (
                    <li key={p.id} className="suit__row">
                      <span className="grow">
                        <strong>{p.nickname}</strong>
                        <span className="small muted" style={{ display: "block" }}>{t("info.lightNeeded", { band: t(`light.${p.careProfile.light}`) })}</span>
                      </span>
                      <span className={"tag " + (ok ? "tag--ok" : "tag--clay")}>{ok ? t("info.lightMatch") : t("info.lightMismatch")}</span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>

      <Sheet open={calOpen} onClose={() => setCalOpen(false)} title={t("lightMeter.calibrate")}>
        <div className="stack">
          <p className="muted">{t("lightMeter.calibrateText")}</p>
          <div className="field">
            <label htmlFor="cal">{t("settings.calibration", { value: settings.lightCalibration.toFixed(2) })}</label>
            <input id="cal" type="range" min={0.5} max={2} step={0.05} value={settings.lightCalibration} onChange={(e) => update({ lightCalibration: Number(e.target.value) })} />
          </div>
          <div className="form-actions">
            <button type="button" className="btn" onClick={() => setCalOpen(false)}>{t("common.save")}</button>
            <button type="button" className="btn btn--secondary" onClick={() => update({ lightCalibration: 1 })}>{t("settings.resetCalibration")}</button>
          </div>
        </div>
      </Sheet>

      <Sheet open={saveOpen === "choose"} onClose={() => setSaveOpen(null)} title={t("lightMeter.save")}>
        <ul className="menu-list">
          <li><button type="button" onClick={() => setSaveOpen("plant")}><Icon name="garden" /> {t("lightMeter.saveToPlant")}</button></li>
          <li><button type="button" onClick={() => setSaveOpen("garden")}><Icon name="home" /> {t("lightMeter.saveToGarden")}</button></li>
        </ul>
      </Sheet>
      <PlantPickerSheet open={saveOpen === "plant"} title={t("lightMeter.saveToPlant")} onClose={() => setSaveOpen(null)} onPick={saveToPlant} />
      <Sheet open={saveOpen === "garden"} onClose={() => setSaveOpen(null)} title={t("lightMeter.saveToGarden")}>
        <ul className="menu-list">
          {(gardens.data ?? []).map((g) => (
            <li key={g.id}><button type="button" onClick={() => saveToGarden(g.id)}><span aria-hidden="true">{g.icon}</span> {g.name}</button></li>
          ))}
        </ul>
      </Sheet>
    </>
  );
}
