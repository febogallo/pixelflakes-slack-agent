import { createContext, useContext, useEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import type { Settings } from "../domain/types";
import { getSettings, subscribeSettings, updateSettings } from "./settingsStore";
import { setLocale } from "../i18n";

interface Ctx {
  settings: Settings;
  update: (patch: Partial<Settings>) => void;
}
const SettingsCtx = createContext<Ctx | null>(null);

function applyTheme(theme: Settings["theme"]) {
  const root = document.documentElement;
  if (theme === "system") root.removeAttribute("data-theme");
  else root.setAttribute("data-theme", theme);
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const settings = useSyncExternalStore(subscribeSettings, getSettings, getSettings);
  useEffect(() => applyTheme(settings.theme), [settings.theme]);
  useEffect(() => setLocale(settings.locale), [settings.locale]);
  const value = useMemo<Ctx>(() => ({ settings, update: (p) => void updateSettings(p) }), [settings]);
  return <SettingsCtx.Provider value={value}>{children}</SettingsCtx.Provider>;
}

export function useSettings(): Ctx {
  const c = useContext(SettingsCtx);
  if (!c) throw new Error("SettingsProvider missing");
  return c;
}
