import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import * as api from "../api/endpoints";
import { useSettings } from "../state/SettingsContext";
import { useOnline } from "../hooks/useOnline";
import { Icon } from "./Icon";
import type { Settings } from "../domain/types";

type Place = { label: string; lat: number; lon: number; country: string | null };

/** "Use my location" (Geolocation API) or city search (/api/geocode). Used by onboarding and settings. */
export function LocationPicker({ onPicked }: { onPicked?: (loc: NonNullable<Settings["location"]>) => void }) {
  const { t } = useTranslation();
  const { settings, update } = useSettings();
  const online = useOnline();
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState<"gps" | "search" | null>(null);
  const [places, setPlaces] = useState<Place[] | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const choose = (loc: NonNullable<Settings["location"]>) => {
    update({ location: loc });
    setPlaces(null);
    setQ("");
    setMsg(null);
    onPicked?.(loc);
  };

  const useGps = () => {
    if (!("geolocation" in navigator)) {
      setMsg(t("location.unsupported"));
      return;
    }
    setBusy("gps");
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setBusy(null);
        choose({
          lat: Math.round(pos.coords.latitude * 1000) / 1000,
          lon: Math.round(pos.coords.longitude * 1000) / 1000,
          label: t("location.currentLabel"),
          source: "gps",
        });
      },
      (err) => {
        setBusy(null);
        setMsg(err.code === err.PERMISSION_DENIED ? t("location.denied") : t("location.failed"));
      },
      { enableHighAccuracy: false, timeout: 12_000, maximumAge: 600_000 },
    );
  };

  const search = async (e: FormEvent) => {
    e.preventDefault();
    const term = q.trim();
    if (term.length < 2) return;
    setBusy("search");
    setMsg(null);
    try {
      const res = await api.geocode(term, settings.locale, { timeoutMs: 10_000 });
      setPlaces(res.result.places);
      if (!res.result.places.length) setMsg(t("location.noResults"));
    } catch {
      setMsg(t("location.searchFailed"));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="stack" style={{ gap: 12 }}>
      {settings.location && (
        <p className="row small" role="status">
          <Icon name="pin" size={18} /> <strong>{settings.location.label}</strong>
        </p>
      )}
      <button type="button" className="btn btn--soft" onClick={useGps} disabled={busy === "gps"}>
        <Icon name="pin" size={20} /> {busy === "gps" ? t("location.locating") : t("location.useMine")}
      </button>
      <form onSubmit={search} className="stack" style={{ gap: 8 }} role="search">
        <div className="field">
          <label htmlFor="loc-q">{t("location.searchLabel")}</label>
          <div className="row">
            <input id="loc-q" className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("location.searchPlaceholder")} autoComplete="off" />
            <button type="submit" className="btn btn--sm" disabled={busy === "search" || q.trim().length < 2 || !online} title={!online ? t("common.needsConnection") : undefined}>
              {t("common.search")}
            </button>
          </div>
        </div>
      </form>
      {msg && <p className="field__error" role="alert">{msg}</p>}
      {places && places.length > 0 && (
        <ul className="menu-list card card--flat" style={{ padding: 6 }}>
          {places.map((p) => (
            <li key={`${p.lat},${p.lon}`}>
              <button type="button" onClick={() => choose({ lat: p.lat, lon: p.lon, label: p.label, source: "search" })}>
                <Icon name="pin" size={18} /> {p.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
