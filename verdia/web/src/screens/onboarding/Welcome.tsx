import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Moss } from "../../components/Moss";
import { Icon } from "../../components/Icon";
import { LocationPicker } from "../../components/LocationPicker";
import { LOCALES } from "../../i18n";
import { useSettings } from "../../state/SettingsContext";
import { createGarden, listGardens, putGarden } from "../../db/repos/gardens";
import { requestNotificationPermission, notificationsSupported } from "../../lib/notifications";
import { GARDEN_TYPES } from "../garden/GardenForm";
import type { Garden, GardenType, Settings } from "../../domain/types";

const GOALS: Settings["goals"] = ["identify", "keep_alive", "diagnose", "pet_safety", "garden_outdoor", "journal"];
const EXPERIENCE: Settings["experience"][] = ["beginner", "some", "expert"];
const STEPS = 5;

export default function Welcome() {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const navigate = useNavigate();
  const [qs, setQs] = useSearchParams();
  const raw = Number(qs.get("step"));
  const step = Number.isInteger(raw) && raw >= 1 && raw <= STEPS ? raw : 1;
  const go = (n: number) => setQs({ step: String(n) }, { replace: false });

  const [goals, setGoals] = useState<Settings["goals"]>(settings.goals);
  const [experience, setExperience] = useState<Settings["experience"]>(settings.experience);
  const [gName, setGName] = useState(t("onboarding.defaultGarden"));
  const [gType, setGType] = useState<GardenType>("indoor_room");
  const [covered, setCovered] = useState(false);
  const [gError, setGError] = useState(false);
  const [garden, setGarden] = useState<Garden | null>(null);
  const [time, setTime] = useState(settings.reminderTime);
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  const [finishing, setFinishing] = useState(false);

  // keep the default garden name in the active language until the user edits it
  const [edited, setEdited] = useState(false);
  useEffect(() => {
    if (!edited) setGName(t("onboarding.defaultGarden"));
  }, [settings.locale, edited, t]);

  const coverable = gType === "balcony" || gType === "outdoor_garden";

  const saveGarden = async (): Promise<boolean> => {
    const name = gName.trim();
    if (name.length < 1 || name.length > 40) {
      setGError(true);
      return false;
    }
    const cov = coverable ? covered : false;
    if (garden) {
      const g = { ...garden, name, type: gType, covered: cov };
      await putGarden(g);
      setGarden(g);
    } else {
      setGarden(await createGarden({ name, type: gType, covered: cov }));
    }
    return true;
  };

  const finish = async (dest: string) => {
    setFinishing(true);
    try {
      if (!garden && (await listGardens()).length === 0) await createGarden({ name: t("onboarding.defaultGarden"), type: "indoor_room" });
      update({ reminderTime: time, goals, experience, onboardingCompleted: true });
      navigate(dest, { replace: true });
    } finally {
      setFinishing(false);
    }
  };

  const enableNotifications = async () => {
    if (!notificationsSupported()) {
      setNotifMsg(t("onboarding.notifUnsupported"));
      return;
    }
    const perm = await requestNotificationPermission();
    if (perm === "granted") {
      update({ notificationsEnabled: true });
      setNotifMsg(t("onboarding.notifOn"));
    } else {
      update({ notificationsEnabled: false });
      setNotifMsg(t("onboarding.notifDenied"));
    }
  };

  const toggleGoal = (g: Settings["goals"][number]) => setGoals((cur) => (cur.includes(g) ? cur.filter((x) => x !== g) : [...cur, g]));

  /* ---------- Step 1: welcome ---------- */
  if (step === 1) {
    return (
      <div className="welcome">
        <div className="welcome__hero">
          <div className="welcome__moss"><Moss mood="happy" size={190} label={t("onboarding.mossAlt")} hop /></div>
          <h1>Verdia</h1>
          <p className="welcome__tag">{t("onboarding.tagline")}</p>
        </div>
        <div className="welcome__panel stack">
          <div className="seg" role="group" aria-label={t("settings.language")}>
            {LOCALES.map((l) => (
              <button key={l.code} type="button" aria-pressed={settings.locale === l.code} lang={l.code} onClick={() => update({ locale: l.code })}>
                {l.label}
              </button>
            ))}
          </div>
          <button type="button" className="btn btn--block" onClick={() => go(2)}>{t("onboarding.getStarted")}</button>
          <Link to="/demo" className="btn btn--secondary btn--block">{t("onboarding.seeExample")}</Link>
          <p className="small muted center">{t("onboarding.localNote")}</p>
        </div>
      </div>
    );
  }

  const header = (
    <div className="onb__head">
      <button type="button" className="icon-btn" onClick={() => go(step - 1)} aria-label={t("common.back")}><Icon name="back" /></button>
      <ol className="dots" aria-label={t("onboarding.progress", { step, total: STEPS })}>
        {Array.from({ length: STEPS }, (_, i) => (
          <li key={i} className={i + 1 === step ? "dots__on" : i + 1 < step ? "dots__done" : ""} aria-current={i + 1 === step ? "step" : undefined} />
        ))}
      </ol>
      <button type="button" className="link-btn" onClick={() => (step === STEPS ? void finish("/") : go(step + 1))}>{t("common.skip")}</button>
    </div>
  );

  return (
    <div className="onb">
      {header}
      <div className="onb__body stack">
        {step === 2 && (
          <>
            <div className="row"><Moss mood="thinking" size={72} decorative /><h1 className="onb__title">{t("onboarding.goalsTitle")}</h1></div>
            <p className="muted">{t("onboarding.goalsHint")}</p>
            <div className="chip-wrap" role="group" aria-label={t("onboarding.goalsTitle")}>
              {GOALS.map((g) => (
                <button key={g} type="button" className="chip" aria-pressed={goals.includes(g)} onClick={() => toggleGoal(g)}>{t(`onboarding.goal.${g}`)}</button>
              ))}
            </div>
            <fieldset className="field fieldset">
              <legend className="field__label">{t("onboarding.experienceTitle")}</legend>
              <div className="seg" role="radiogroup">
                {EXPERIENCE.map((x) => (
                  <button key={x} type="button" role="radio" aria-checked={experience === x} aria-pressed={experience === x} onClick={() => setExperience(x)}>{t(`onboarding.experience.${x}`)}</button>
                ))}
              </div>
            </fieldset>
          </>
        )}

        {step === 3 && (
          <>
            <div className="row"><Moss mood="happy" size={72} decorative /><h1 className="onb__title">{t("onboarding.locationTitle")}</h1></div>
            <p className="muted">{t("onboarding.locationHint")}</p>
            <LocationPicker />
          </>
        )}

        {step === 4 && (
          <>
            <div className="row"><Moss mood="happy" size={72} decorative /><h1 className="onb__title">{t("onboarding.gardenTitle")}</h1></div>
            <div className="field">
              <label htmlFor="ob-gname">{t("garden.name")}</label>
              <input id="ob-gname" className="input" value={gName} maxLength={40} aria-invalid={gError} onChange={(e) => { setGName(e.target.value); setEdited(true); setGError(false); }} autoComplete="off" />
              {gError && <span className="field__error" role="alert">{t("garden.nameError")}</span>}
            </div>
            <fieldset className="field fieldset">
              <legend className="field__label">{t("garden.typeLabel")}</legend>
              <div className="chip-wrap">
                {GARDEN_TYPES.map((gt) => (
                  <button key={gt} type="button" className="chip" aria-pressed={gType === gt} onClick={() => setGType(gt)}>{t(`garden.type.${gt}`)}</button>
                ))}
              </div>
            </fieldset>
            {coverable && (
              <label className="check">
                <input type="checkbox" checked={covered} onChange={(e) => setCovered(e.target.checked)} />
                {t("garden.covered")}
              </label>
            )}
          </>
        )}

        {step === 5 && (
          <>
            <div className="row"><Moss mood="celebrating" size={72} decorative /><h1 className="onb__title">{t("onboarding.remindersTitle")}</h1></div>
            <div className="field">
              <label htmlFor="ob-time">{t("onboarding.reminderTime")}</label>
              <input id="ob-time" className="input" type="time" value={time} onChange={(e) => setTime(e.target.value || "09:00")} />
            </div>
            <button type="button" className="btn btn--soft" onClick={enableNotifications}>
              <Icon name="bell" size={20} /> {t("onboarding.enableNotifications")}
            </button>
            {notifMsg && <p className="small" role="status">{notifMsg}</p>}
            <p className="small muted card card--flat">{t("onboarding.limitation")}</p>
          </>
        )}
      </div>

      <div className="onb__foot">
        {step < STEPS ? (
          <button
            type="button"
            className="btn btn--block"
            onClick={async () => {
              if (step === 2) update({ goals, experience });
              if (step === 4 && !(await saveGarden())) return;
              go(step + 1);
            }}
          >
            {t("common.next")}
          </button>
        ) : (
          <div className="stack" style={{ gap: 10 }}>
            <button type="button" className="btn btn--block" disabled={finishing} onClick={() => finish("/scan/identify")}>
              <Icon name="scan" size={20} /> {t("onboarding.scanFirst")}
            </button>
            <button type="button" className="btn btn--secondary btn--block" disabled={finishing} onClick={() => finish("/")}>
              {t("onboarding.goToday")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
