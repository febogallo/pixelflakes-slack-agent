// Non-React settings store backed by localStorage ("verdia.settings"), safe-parsed with defaults.
import type { Locale, PremiumState, Settings } from "../domain/types";

export const SETTINGS_KEY = "verdia.settings";

export const DEFAULT_PREMIUM: PremiumState = {
  active: false,
  plan: null,
  trialEndsAt: null,
  startedAt: null,
  mock: true,
};

export function detectLocale(): Locale {
  try {
    const n = typeof navigator !== "undefined" ? navigator.language : "en";
    return n?.toLowerCase().startsWith("es") ? "es" : "en";
  } catch {
    return "en";
  }
}

export function defaultSettings(): Settings {
  return {
    version: 1,
    locale: detectLocale(),
    units: "metric",
    theme: "system",
    onboardingCompleted: false,
    goals: [],
    experience: "beginner",
    location: null,
    hemisphere: "auto",
    reminderTime: "09:00",
    notificationsEnabled: false,
    lastNotifiedDate: null,
    lightCalibration: 1,
    premium: { ...DEFAULT_PREMIUM },
  };
}

function parse(raw: string | null): Settings {
  const d = defaultSettings();
  if (!raw) return d;
  try {
    const o = JSON.parse(raw) as Partial<Settings> | null;
    if (!o || typeof o !== "object") return d;
    const merged: Settings = { ...d, ...o, version: 1, premium: { ...d.premium, ...(o.premium ?? {}), mock: true } };
    if (merged.locale !== "en" && merged.locale !== "es") merged.locale = d.locale;
    if (!Array.isArray(merged.goals)) merged.goals = [];
    if (!(merged.lightCalibration >= 0.5 && merged.lightCalibration <= 2)) merged.lightCalibration = 1;
    if (!/^\d{2}:\d{2}$/.test(merged.reminderTime)) merged.reminderTime = "09:00";
    return merged;
  } catch {
    return d;
  }
}

let current: Settings | null = null;
const listeners = new Set<() => void>();

export function getSettings(): Settings {
  if (!current) {
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(SETTINGS_KEY);
    } catch {
      /* storage blocked */
    }
    current = parse(raw);
  }
  return current;
}

export function updateSettings(patch: Partial<Settings>): Settings {
  current = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(current));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
  return current;
}

/** Re-read from storage (after import/delete). */
export function reloadSettings(): Settings {
  current = null;
  const s = getSettings();
  listeners.forEach((l) => l());
  return s;
}

export function subscribeSettings(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function isPremium(s: Settings = getSettings(), nowMs = Date.now()): boolean {
  const p = s.premium;
  if (!p.active) return false;
  return p.trialEndsAt == null || nowMs < Date.parse(p.trialEndsAt) || p.plan != null;
}
