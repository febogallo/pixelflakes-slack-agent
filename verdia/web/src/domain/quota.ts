// SPEC section 8: client-side free-tier quota (localStorage "verdia.usage").
import type { LocalDate, QuotaFeature, Usage } from "./types";
import { addDays, mondayOf, today as todayFn } from "./dates";
import { getSettings, isPremium } from "../state/settingsStore";

export const USAGE_KEY = "verdia.usage";

export const FREE_LIMITS: Record<QuotaFeature, number> = {
  identify: 3,
  diagnose: 2,
  quickScan: 5,
  chat: 15,
};

export const WEEKLY_FEATURES: QuotaFeature[] = ["identify", "diagnose", "quickScan"];

export interface CanUse {
  allowed: boolean;
  remaining: number | null; // null = unlimited
  resetsOn: LocalDate;
}

function fresh(now: Date): Usage {
  const t = todayFn(now);
  return { version: 1, weekStart: mondayOf(t), identify: 0, diagnose: 0, quickScan: 0, dayStart: t, chat: 0 };
}

const listeners = new Set<() => void>();
export function subscribeUsage(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** Reads usage and applies rolling windows (weekly counters reset on Monday, chat daily). */
export function readUsage(now: Date = new Date()): Usage {
  let u: Usage;
  try {
    const raw = localStorage.getItem(USAGE_KEY);
    const o = raw ? (JSON.parse(raw) as Partial<Usage>) : null;
    u = { ...fresh(now), ...(o && typeof o === "object" ? o : {}), version: 1 };
  } catch {
    u = fresh(now);
  }
  const t = todayFn(now);
  const monday = mondayOf(t);
  if (u.weekStart !== monday) u = { ...u, weekStart: monday, identify: 0, diagnose: 0, quickScan: 0 };
  if (u.dayStart !== t) u = { ...u, dayStart: t, chat: 0 };
  for (const k of ["identify", "diagnose", "quickScan", "chat"] as const) {
    if (!Number.isFinite(u[k]) || u[k] < 0) u[k] = 0;
  }
  return u;
}

function writeUsage(u: Usage): void {
  try {
    localStorage.setItem(USAGE_KEY, JSON.stringify(u));
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function canUse(feature: QuotaFeature, now: Date = new Date()): CanUse {
  const u = readUsage(now);
  const t = todayFn(now);
  const resetsOn = feature === "chat" ? addDays(t, 1) : addDays(u.weekStart, 7);
  if (isPremium(getSettings(), now.getTime())) return { allowed: true, remaining: null, resetsOn };
  const remaining = Math.max(0, FREE_LIMITS[feature] - u[feature]);
  return { allowed: remaining > 0, remaining, resetsOn };
}

/** Call ONLY after a successful 200 (or a `done` SSE event for chat). */
export function consume(feature: QuotaFeature, now: Date = new Date()): Usage {
  const u = readUsage(now);
  const next = { ...u, [feature]: u[feature] + 1 };
  writeUsage(next);
  return next;
}

export function resetUsage(): void {
  try {
    localStorage.removeItem(USAGE_KEY);
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

export function featureForMode(mode: "identify" | "diagnose" | "weed" | "water" | "toxicity"): QuotaFeature {
  return mode === "identify" ? "identify" : mode === "diagnose" ? "diagnose" : "quickScan";
}
