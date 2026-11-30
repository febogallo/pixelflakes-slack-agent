import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import es from "./es.json";
import { getSettings } from "../state/settingsStore";
import type { Locale } from "../domain/types";

// More locales are a JSON file away: add the file and an entry here.
export const LOCALES: Array<{ code: Locale; label: string }> = [
  { code: "en", label: "English" },
  { code: "es", label: "Español" },
];

export function initI18n(lng: Locale = getSettings().locale): typeof i18n {
  if (!i18n.isInitialized) {
    void i18n.use(initReactI18next).init({
      showSupportNotice: false,
      resources: { en: { translation: en }, es: { translation: es } },
      lng,
      fallbackLng: "en",
      interpolation: { escapeValue: false },
      returnNull: false,
    });
  }
  return i18n;
}

export function setLocale(l: Locale): void {
  void i18n.changeLanguage(l);
  if (typeof document !== "undefined") document.documentElement.lang = l;
}

export default i18n;
