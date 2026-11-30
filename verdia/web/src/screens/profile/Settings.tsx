import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TopBar } from "../../components/TopBar";
import { ConfirmSheet } from "../../components/Sheet";
import { Icon } from "../../components/Icon";
import { LocationPicker } from "../../components/LocationPicker";
import { LOCALES } from "../../i18n";
import { useSettings } from "../../state/SettingsContext";
import { useToast } from "../../state/ToastContext";
import { DEFAULT_PREMIUM, reloadSettings } from "../../state/settingsStore";
import { deleteAll, exportAll, importAll } from "../../db/db";
import { resetUsage } from "../../domain/quota";
import { notificationsSupported, requestNotificationPermission, sendTestNotification } from "../../lib/notifications";
import { health } from "../../api/endpoints";
import type { HealthResponse } from "../../api/types";
import type { Settings as S } from "../../domain/types";

export default function Settings() {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const toast = useToast();
  const { hash } = useLocation();
  const [notifMsg, setNotifMsg] = useState<string | null>(null);
  const [server, setServer] = useState<HealthResponse | "error" | null>(null);
  const [busy, setBusy] = useState(false);
  const [importData, setImportData] = useState<unknown>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [typed, setTyped] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const c = new AbortController();
    health({ signal: c.signal, timeoutMs: 6000 }).then(setServer).catch(() => !c.signal.aborted && setServer("error"));
    return () => c.abort();
  }, []);
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash]);

  const toggleNotifications = async (on: boolean) => {
    if (!on) {
      update({ notificationsEnabled: false });
      setNotifMsg(null);
      return;
    }
    if (!notificationsSupported()) {
      setNotifMsg(t("onboarding.notifUnsupported"));
      return;
    }
    const perm = await requestNotificationPermission();
    update({ notificationsEnabled: perm === "granted" });
    setNotifMsg(perm === "granted" ? t("onboarding.notifOn") : t("onboarding.notifDenied"));
  };

  const doExport = async () => {
    setBusy(true);
    try {
      const data = await exportAll();
      const blob = new Blob([JSON.stringify(data)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `verdia-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
      toast(t("settings.exported"));
    } catch {
      toast(t("errors.generic"));
    } finally {
      setBusy(false);
    }
  };

  const pickImport = async (file: File | undefined) => {
    if (!file) return;
    try {
      setImportData(JSON.parse(await file.text()));
    } catch {
      toast(t("settings.importInvalid"));
    }
  };
  const doImport = async () => {
    try {
      await importAll(importData);
      reloadSettings();
      toast(t("settings.imported"));
    } catch {
      toast(t("settings.importInvalid"));
    } finally {
      setImportData(null);
    }
  };
  const doDelete = async () => {
    await deleteAll();
    resetUsage();
    reloadSettings();
    setConfirmDelete(false);
    setTyped("");
    window.location.assign("/welcome");
  };

  const set = <K extends keyof S>(k: K, v: S[K]) => update({ [k]: v } as Partial<S>);

  return (
    <>
      <TopBar title={t("settings.title")} back />
      <div className="page stack">
        <section className="card stack" aria-labelledby="s-general">
          <h2 id="s-general" className="card__title">{t("settings.general")}</h2>
          <div className="field">
            <span className="field__label" id="lbl-lang">{t("settings.language")}</span>
            <div className="seg" role="group" aria-labelledby="lbl-lang">
              {LOCALES.map((l) => (
                <button key={l.code} type="button" lang={l.code} aria-pressed={settings.locale === l.code} onClick={() => set("locale", l.code)}>{l.label}</button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field__label" id="lbl-units">{t("settings.units")}</span>
            <div className="seg" role="group" aria-labelledby="lbl-units">
              {(["metric", "imperial"] as const).map((u) => (
                <button key={u} type="button" aria-pressed={settings.units === u} onClick={() => set("units", u)}>{t(`settings.unit.${u}`)}</button>
              ))}
            </div>
            <span className="field__hint">{t("settings.unitsHint")}</span>
          </div>
          <div className="field">
            <label htmlFor="s-theme">{t("settings.theme")}</label>
            <select id="s-theme" className="input" value={settings.theme} onChange={(e) => set("theme", e.target.value as S["theme"])}>
              {(["system", "light", "dark"] as const).map((x) => <option key={x} value={x}>{t(`settings.themeOption.${x}`)}</option>)}
            </select>
          </div>
        </section>

        <section className="card stack" id="location" aria-labelledby="s-loc">
          <h2 id="s-loc" className="card__title">{t("settings.location")}</h2>
          <LocationPicker />
          {settings.location && (
            <button type="button" className="btn btn--secondary btn--sm" onClick={() => set("location", null)}>{t("settings.clearLocation")}</button>
          )}
          <div className="field">
            <label htmlFor="s-hemi">{t("settings.hemisphere")}</label>
            <select id="s-hemi" className="input" value={settings.hemisphere} onChange={(e) => set("hemisphere", e.target.value as S["hemisphere"])}>
              {(["auto", "north", "south"] as const).map((x) => <option key={x} value={x}>{t(`settings.hemi.${x}`)}</option>)}
            </select>
          </div>
        </section>

        <section className="card stack" aria-labelledby="s-rem">
          <h2 id="s-rem" className="card__title">{t("settings.reminders")}</h2>
          <div className="field">
            <label htmlFor="s-time">{t("settings.reminderTime")}</label>
            <input id="s-time" className="input" type="time" value={settings.reminderTime} onChange={(e) => set("reminderTime", e.target.value || "09:00")} />
          </div>
          <label className="check">
            <input type="checkbox" checked={settings.notificationsEnabled} onChange={(e) => void toggleNotifications(e.target.checked)} />
            {t("settings.notifications")}
          </label>
          {notifMsg && <p className="small" role="status">{notifMsg}</p>}
          <button
            type="button"
            className="btn btn--secondary btn--sm"
            disabled={!settings.notificationsEnabled}
            onClick={async () => toast((await sendTestNotification()) ? t("settings.testSent") : t("onboarding.notifDenied"))}
          >
            <Icon name="bell" size={18} /> {t("settings.testNotification")}
          </button>
          <p className="small muted">{t("onboarding.limitation")}</p>
        </section>

        <section className="card stack" aria-labelledby="s-light">
          <h2 id="s-light" className="card__title">{t("settings.light")}</h2>
          <p className="small">{t("settings.calibration", { value: settings.lightCalibration.toFixed(1) })}</p>
          <button type="button" className="btn btn--secondary btn--sm" disabled={settings.lightCalibration === 1} onClick={() => set("lightCalibration", 1)}>{t("settings.resetCalibration")}</button>
        </section>

        <section className="card stack" aria-labelledby="s-data">
          <h2 id="s-data" className="card__title">{t("settings.data")}</h2>
          <p className="small muted">{t("settings.dataHint")}</p>
          <button type="button" className="btn btn--secondary" onClick={doExport} disabled={busy}><Icon name="download" size={20} /> {t("settings.export")}</button>
          <button type="button" className="btn btn--secondary" onClick={() => fileRef.current?.click()}><Icon name="upload" size={20} /> {t("settings.import")}</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label={t("settings.import")} data-testid="import-input" onChange={(e) => { void pickImport(e.target.files?.[0]); e.target.value = ""; }} />
          <button type="button" className="btn btn--secondary danger-text" onClick={() => setConfirmDelete(true)}><Icon name="trash" size={20} /> {t("settings.deleteAll")}</button>
        </section>

        <section className="card stack" aria-labelledby="s-prem">
          <h2 id="s-prem" className="card__title">{t("settings.premium")}</h2>
          {settings.premium.active ? (
            <>
              <p className="small">{t("settings.premiumOn", { plan: settings.premium.plan ? t(`premium.${settings.premium.plan}`) : "" })}</p>
              <button type="button" className="btn btn--secondary btn--sm" onClick={() => { update({ premium: { ...DEFAULT_PREMIUM } }); toast(t("settings.premiumCancelled")); }}>
                {t("settings.cancelPremium")}
              </button>
            </>
          ) : (
            <p className="small muted">{t("settings.premiumOff")}</p>
          )}
        </section>

        <section className="card stack" aria-labelledby="s-ai">
          <h2 id="s-ai" className="card__title">{t("settings.server")}</h2>
          <p className="row" role="status">
            <span className={"dot " + (server && server !== "error" ? (server.mode === "live" ? "dot--ok" : "dot--warn") : "dot--off")} aria-hidden="true" />
            {server === null
              ? t("common.loading")
              : server === "error"
                ? t("settings.serverOffline")
                : server.mode === "live"
                  ? t("settings.aiLive")
                  : t("settings.aiMock")}
          </p>
        </section>
        <p className="small muted center">Verdia 0.1.0</p>
      </div>

      <ConfirmSheet
        open={importData != null}
        title={t("settings.importTitle")}
        text={t("settings.importText")}
        confirmLabel={t("settings.importConfirm")}
        danger
        onConfirm={doImport}
        onCancel={() => setImportData(null)}
      />
      <ConfirmSheet
        open={confirmDelete}
        title={t("settings.deleteTitle")}
        text={t("settings.deleteText")}
        confirmLabel={t("settings.deleteConfirm")}
        danger
        confirmDisabled={typed !== "DELETE"}
        onConfirm={() => typed === "DELETE" && void doDelete()}
        onCancel={() => { setConfirmDelete(false); setTyped(""); }}
      >
        <div className="field">
          <label htmlFor="del-confirm">{t("settings.typeDelete")}</label>
          <input id="del-confirm" className="input" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" autoCapitalize="characters" />
        </div>
      </ConfirmSheet>
    </>
  );
}
