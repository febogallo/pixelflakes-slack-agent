import type { CareProfile, CareType, GardenType, PotType } from "../types";

export const DEFAULT_CARE_PROFILE: CareProfile = {
  light: "bright_indirect",
  lightLuxMin: 2000,
  lightLuxMax: 10000,
  waterIntervalDays: 7,
  waterNotes: "",
  fertilizeIntervalDays: 30,
  mistIntervalDays: null,
  pruneIntervalDays: null,
  rotateIntervalDays: 14,
  repotIntervalMonths: 18,
  winterWaterMultiplier: 1.5,
  fertilizeInWinter: false,
  humidity: "medium",
  tempMinC: 15,
  tempMaxC: 28,
  soil: "well-draining potting mix",
  difficulty: "moderate",
  growthRate: "medium",
  tips: [],
};

export const CARE_TYPES: CareType[] = ["water", "fertilize", "mist", "prune", "rotate", "repot", "treatment"];

/** SPEC 7.2 garden exposure. */
export interface Exposure {
  rain: boolean;
  heat: boolean;
  dryAir: boolean;
}
export const EXPOSURE: Record<GardenType, Exposure> = {
  indoor_room: { rain: false, heat: false, dryAir: false },
  office: { rain: false, heat: false, dryAir: false },
  greenhouse: { rain: false, heat: true, dryAir: false },
  balcony: { rain: true, heat: true, dryAir: true },
  outdoor_garden: { rain: true, heat: true, dryAir: true },
};

export function exposureOf(type: GardenType, covered: boolean): Exposure {
  const e = EXPOSURE[type];
  const canCover = type === "balcony" || type === "outdoor_garden";
  return { ...e, rain: e.rain && !(canCover && covered) };
}

export const POT_FACTOR: Record<PotType, number> = {
  plastic: 1.0,
  ceramic_glazed: 1.0,
  terracotta: 0.85,
  fabric: 0.8,
  hanging_basket: 0.8,
  self_watering: 1.6,
  in_ground: 1.3,
};

export const LIGHT_RANK = { low: 0, medium: 1, bright_indirect: 2, direct: 3 } as const;
