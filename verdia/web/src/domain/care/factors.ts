import type { CareAdjustment, CareProfile, LightBand, Plant } from "../types";
import { LIGHT_RANK, POT_FACTOR } from "./defaults";
import type { Season } from "./season";

export const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

export function seasonFactorWater(season: Season, profile: CareProfile): number {
  switch (season) {
    case "spring":
      return 1.0;
    case "summer":
      return 0.85;
    case "autumn":
      return 1.15;
    case "winter":
      return clamp(profile.winterWaterMultiplier, 1.0, 3.0);
  }
}

export function potFactor(plant: Plant): number {
  return POT_FACTOR[plant.pot.type];
}

export function sizeFactor(sizeCm: number | null): number {
  if (sizeCm == null) return 1.0;
  return sizeCm < 12 ? 0.85 : sizeCm > 30 ? 1.2 : 1.0;
}

export function drainageFactor(hasDrainage: boolean): number {
  return hasDrainage ? 1.0 : 1.15;
}

/** delta = placementRank - neededRank: >= +1 -> 0.9 ; <= -1 -> 1.15 ; 0 or null placement -> 1.0 */
export function lightFactor(placement: LightBand | null, needed: LightBand): number {
  if (!placement) return 1.0;
  const delta = LIGHT_RANK[placement] - LIGHT_RANK[needed];
  if (delta >= 1) return 0.9;
  if (delta <= -1) return 1.15;
  return 1.0;
}

export function heatFactor(tMax: number): number {
  return tMax >= 35 ? 0.6 : tMax >= 30 ? 0.75 : tMax >= 27 ? 0.9 : 1.0;
}

export function dryAirFactor(rh: number): number {
  return rh < 30 ? 0.8 : rh < 40 ? 0.9 : 1.0;
}

export function mult(
  factor: CareAdjustment["factor"],
  multiplier: number,
  reasonKey: string,
): CareAdjustment | null {
  if (multiplier === 1) return null;
  return { factor, multiplier, shiftDays: null, reasonKey: `care.reason.${reasonKey}` };
}

export function shift(factor: CareAdjustment["factor"], shiftDays: number, reasonKey: string): CareAdjustment {
  return { factor, multiplier: null, shiftDays, reasonKey: `care.reason.${reasonKey}` };
}

/** Markers left by skip / snooze / water-check: an explicit forward shift to preserve on recompute. */
export function isShiftMarker(a: CareAdjustment): boolean {
  return (a.factor === "user_override" || a.factor === "water_check") && a.shiftDays != null;
}
