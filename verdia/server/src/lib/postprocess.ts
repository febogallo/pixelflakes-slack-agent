import { DISCLAIMER, EMERGENCY_CONTACTS } from "../data/emergency.js";
import type {
  CarePlanOutput,
  DailyNoteOutput,
  DiagnoseOutput,
  IdentifyOutput,
  SearchOutput,
  ToxicityOutput,
  WaterCheckOutput,
  WeedOutput,
} from "../schemas/outputs.js";
import type {
  CarePlanResult,
  CareProfile,
  DailyNoteResult,
  DiagnoseResult,
  IdentifyResult,
  Locale,
  SearchResult,
  ToxicityResult,
  WaterCheckResult,
  WeedResult,
} from "../schemas/types.js";

export const DEFAULT_PHOTO_TIP: Record<Locale, string> = {
  en: "Try another photo: fill the frame with one leaf or flower, in good natural light.",
  es: "Prueba con otra foto: llena el encuadre con una hoja o una flor, con buena luz natural.",
};

export function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.min(max, Math.max(min, n));
}
export const clamp01 = (n: number) => clamp(n, 0, 1);
export const clampInt = (n: number, min: number, max: number) => Math.round(clamp(n, min, max));
const clampIntOrNull = (n: number | null, min: number, max: number) => (n === null ? null : clampInt(n, min, max));

export type Status3 = "confident" | "likely" | "uncertain";
export function statusFromConfidence(confidence: number): Status3 {
  const c = clamp01(confidence);
  if (c >= 0.75) return "confident";
  if (c >= 0.5) return "likely";
  return "uncertain";
}

export function clampCareProfile(cp: CareProfile): CareProfile {
  let luxMin = clampInt(cp.lightLuxMin, 50, 100000);
  let luxMax = clampInt(cp.lightLuxMax, 50, 100000);
  if (luxMin > luxMax) [luxMin, luxMax] = [luxMax, luxMin];
  let tMin = cp.tempMinC;
  let tMax = cp.tempMaxC;
  if (tMin > tMax) [tMin, tMax] = [tMax, tMin];
  return {
    ...cp,
    lightLuxMin: luxMin,
    lightLuxMax: luxMax,
    waterIntervalDays: clampInt(cp.waterIntervalDays, 1, 60),
    fertilizeIntervalDays: clampIntOrNull(cp.fertilizeIntervalDays, 7, 180),
    mistIntervalDays: clampIntOrNull(cp.mistIntervalDays, 1, 14),
    pruneIntervalDays: clampIntOrNull(cp.pruneIntervalDays, 14, 365),
    rotateIntervalDays: clampIntOrNull(cp.rotateIntervalDays, 7, 60),
    repotIntervalMonths: clampIntOrNull(cp.repotIntervalMonths, 6, 60),
    winterWaterMultiplier: clamp(cp.winterWaterMultiplier, 1, 3),
    tempMinC: tMin,
    tempMaxC: tMax,
    tips: cp.tips.slice(0, 5),
  };
}

// ---------- identify ----------
export function processIdentify(raw: IdentifyOutput, locale: Locale): IdentifyResult {
  if (!raw.isPlant) {
    return {
      status: "not_plant",
      isPlant: false,
      imageQuality: raw.imageQuality,
      top: null,
      alternatives: [],
      careProfile: null,
      toxicity: null,
      funFact: null,
      needsAnotherPhoto: raw.needsAnotherPhoto,
      photoTip: raw.photoTip,
    };
  }
  const top = raw.top ? { ...raw.top, confidence: clamp01(raw.top.confidence), commonNames: raw.top.commonNames.slice(0, 3) } : null;
  const status: Status3 = top ? statusFromConfidence(top.confidence) : "uncertain";
  const topName = top?.scientificName.trim().toLowerCase();
  const alternatives = raw.alternatives
    .map((a) => ({ ...a, confidence: clamp01(a.confidence) }))
    .filter((a) => a.scientificName.trim().toLowerCase() !== topName)
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, 3);
  let needsAnotherPhoto = raw.needsAnotherPhoto;
  let photoTip = raw.photoTip;
  if (status === "uncertain") {
    needsAnotherPhoto = true;
    if (!photoTip) photoTip = DEFAULT_PHOTO_TIP[locale];
  }
  return {
    status,
    isPlant: true,
    imageQuality: raw.imageQuality,
    top,
    alternatives,
    careProfile: raw.careProfile ? clampCareProfile(raw.careProfile) : null,
    toxicity: raw.toxicity,
    funFact: raw.funFact,
    needsAnotherPhoto,
    photoTip,
  };
}

// ---------- diagnose ----------
export function processDiagnose(raw: DiagnoseOutput, locale: Locale): DiagnoseResult {
  if (!raw.isPlant) {
    return {
      status: "not_plant",
      isPlant: false,
      plantGuess: null,
      overallHealth: raw.overallHealth,
      issues: [],
      primaryIssueIndex: null,
      treatmentPlan: null,
      needsAnotherPhoto: raw.needsAnotherPhoto,
      photoTip: raw.photoTip,
    };
  }
  const withConf = raw.issues.map((i, idx) => ({ ...i, confidence: clamp01(i.confidence), _orig: idx }));
  const requestedPrimary = raw.primaryIssueIndex !== null && raw.primaryIssueIndex >= 0 && raw.primaryIssueIndex < withConf.length ? raw.primaryIssueIndex : null;
  const sorted = [...withConf].sort((a, b) => b.confidence - a.confidence).slice(0, 4);
  let primaryIssueIndex: number | null = null;
  if (sorted.length > 0) {
    const found = requestedPrimary === null ? -1 : sorted.findIndex((i) => i._orig === requestedPrimary);
    primaryIssueIndex = found >= 0 ? found : 0;
  }
  const issues = sorted.map(({ _orig, ...rest }) => rest);

  const healthy = raw.overallHealth === "healthy" && !issues.some((i) => i.confidence >= 0.5);
  let status: DiagnoseResult["status"];
  if (healthy) status = "healthy";
  else if (primaryIssueIndex === null) status = "uncertain";
  else status = statusFromConfidence(issues[primaryIssueIndex]!.confidence);

  let treatmentPlan: DiagnoseResult["treatmentPlan"] = null;
  if (!healthy && raw.treatmentPlan) {
    const steps = [...raw.treatmentPlan.steps]
      .sort((a, b) => a.order - b.order)
      .slice(0, 8)
      .map((s, i) => ({
        ...s,
        order: i + 1,
        dayOffset: clampInt(s.dayOffset, 0, 90),
        repeatEveryDays: clampIntOrNull(s.repeatEveryDays, 1, 60),
        occurrences: clampInt(s.occurrences, 1, 12),
      }));
    treatmentPlan = steps.length > 0 ? { ...raw.treatmentPlan, steps, recoveryWeeks: raw.treatmentPlan.recoveryWeeks } : null;
  }

  let needsAnotherPhoto = raw.needsAnotherPhoto;
  let photoTip = raw.photoTip;
  if (status === "uncertain") {
    needsAnotherPhoto = true;
    if (!photoTip) photoTip = DEFAULT_PHOTO_TIP[locale];
  }
  return {
    status,
    isPlant: true,
    plantGuess: raw.plantGuess,
    overallHealth: raw.overallHealth,
    issues,
    primaryIssueIndex,
    treatmentPlan,
    needsAnotherPhoto,
    photoTip,
  };
}

// ---------- weed ----------
export function processWeed(raw: WeedOutput): WeedResult {
  const confidence = clamp01(raw.confidence);
  const status: WeedResult["status"] = !raw.isPlant ? "not_plant" : statusFromConfidence(confidence);
  return {
    ...raw,
    status,
    confidence,
    usefulness: confidence < 0.75 ? null : raw.usefulness,
  };
}

// ---------- water check ----------
export function processWaterCheck(raw: WaterCheckOutput): WaterCheckResult {
  const confidence = clamp01(raw.confidence);
  return {
    status: statusFromConfidence(confidence),
    ...raw,
    confidence,
    checkAgainInDays: clampIntOrNull(raw.checkAgainInDays, 1, 21),
  };
}

// ---------- toxicity ----------
const REQUIRED_GROUPS = ["cats", "dogs", "children"] as const;

export function processToxicity(raw: ToxicityOutput, locale: Locale): ToxicityResult {
  const identifiedPlant = raw.identifiedPlant ? { ...raw.identifiedPlant, confidence: clamp01(raw.identifiedPlant.confidence) } : null;
  let status: ToxicityResult["status"];
  if (!raw.isPlant) status = "not_plant";
  else status = identifiedPlant ? statusFromConfidence(identifiedPlant.confidence) : "uncertain";

  const uncertain = status === "uncertain";
  let groups: ToxicityResult["groups"] = raw.groups.map((g) => ({
    ...g,
    risk: uncertain && g.risk === "non_toxic" ? "unknown" : g.risk,
  }));
  for (const g of REQUIRED_GROUPS) {
    if (!groups.some((x) => x.group === g)) groups.push({ group: g, risk: "unknown", toxicParts: [], toxicCompounds: [], symptoms: [] });
  }
  const order = ["cats", "dogs", "children", "horses", "birds", "small_mammals", "adults"];
  groups = groups.sort((a, b) => order.indexOf(a.group) - order.indexOf(b.group));

  return {
    status,
    identifiedPlant,
    isPlant: raw.isPlant,
    overallRisk: uncertain && raw.overallRisk === "non_toxic" ? "unknown" : raw.overallRisk,
    groups,
    ifIngested: raw.ifIngested,
    skinContact: raw.skinContact,
    safeAlternatives: raw.safeAlternatives,
    emergencyContacts: EMERGENCY_CONTACTS[locale],
    disclaimer: DISCLAIMER[locale],
  };
}

// ---------- care plan / search / daily note ----------
export function processCarePlan(raw: CarePlanOutput): CarePlanResult {
  if (!raw.matched) return { ...raw, careProfile: null, toxicity: null, scientificName: raw.scientificName };
  return { ...raw, careProfile: raw.careProfile ? clampCareProfile(raw.careProfile) : null };
}

export function processSearch(raw: SearchOutput, query: string): SearchResult {
  return { query, items: raw.items.slice(0, 8).map((i) => ({ ...i, tags: i.tags.slice(0, 4) })) };
}

export function truncateNote(note: string, max = 280): string {
  if (note.length <= max) return note;
  const cut = note.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > max * 0.6 ? cut.slice(0, lastSpace) : cut).trimEnd() + "…";
}

export function processDailyNote(raw: DailyNoteOutput): DailyNoteResult {
  return { note: truncateNote(raw.note), mood: raw.mood, tip: raw.tip };
}
