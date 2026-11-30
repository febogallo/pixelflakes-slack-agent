// SPEC 7.4: tasks generated per plant.
import type { CareProfile, CareTask, Garden, LocalDate, Plant } from "../types";
import { addDays, compare, nowISO, uuid } from "../dates";

export type LastWatered = "today" | "1-3d" | "4-7d" | "gt1w" | "unknown";

export interface TaskPlan {
  type: CareTask["type"];
  baseIntervalDays: number;
  nextDue: LocalDate;
}

function maxDate(a: LocalDate, b: LocalDate): LocalDate {
  return compare(a, b) >= 0 ? a : b;
}

export function applicableTypes(profile: CareProfile, garden: Garden): Array<{ type: CareTask["type"]; base: number }> {
  const out: Array<{ type: CareTask["type"]; base: number }> = [{ type: "water", base: profile.waterIntervalDays }];
  if (profile.fertilizeIntervalDays != null) out.push({ type: "fertilize", base: profile.fertilizeIntervalDays });
  if (profile.mistIntervalDays != null && garden.type !== "outdoor_garden") {
    out.push({ type: "mist", base: profile.mistIntervalDays });
  }
  if (profile.pruneIntervalDays != null) out.push({ type: "prune", base: profile.pruneIntervalDays });
  if (
    profile.rotateIntervalDays != null &&
    (garden.type === "indoor_room" || garden.type === "office" || garden.type === "greenhouse")
  ) {
    out.push({ type: "rotate", base: profile.rotateIntervalDays });
  }
  if (profile.repotIntervalMonths != null) out.push({ type: "repot", base: profile.repotIntervalMonths * 30 });
  return out;
}

export function initialDue(
  type: CareTask["type"],
  base: number,
  today: LocalDate,
  opts: { lastWatered?: LastWatered; acquiredAt?: LocalDate | null },
): LocalDate {
  switch (type) {
    case "water": {
      const lw = opts.lastWatered ?? "unknown";
      const raw =
        lw === "today"
          ? addDays(today, base)
          : lw === "1-3d"
            ? addDays(today, base - 2)
            : lw === "4-7d"
              ? addDays(today, base - 5)
              : lw === "gt1w"
                ? today
                : addDays(today, 1);
      return maxDate(raw, today);
    }
    case "fertilize":
      return addDays(today, 7);
    case "mist":
      return addDays(today, 1);
    case "prune":
      return addDays(today, Math.min(base, 30));
    case "rotate":
      return addDays(today, base);
    case "repot":
      return maxDate(addDays(opts.acquiredAt ?? today, base), addDays(today, 30));
    default:
      return today;
  }
}

export function generateTasks(
  plant: Plant,
  garden: Garden,
  today: LocalDate,
  opts: { lastWatered?: LastWatered } = {},
): CareTask[] {
  const now = nowISO();
  return applicableTypes(plant.careProfile, garden).map(({ type, base }) => ({
    id: uuid(),
    plantId: plant.id,
    type,
    origin: "schedule" as const,
    baseIntervalDays: base,
    userIntervalDays: null,
    intervalDays: base,
    nextDue: initialDue(type, base, today, { lastWatered: opts.lastWatered, acquiredAt: plant.acquiredAt }),
    lastDoneAt: null,
    status: "active" as const,
    pausedReason: null,
    adjustments: [],
    treatment: null,
    createdAt: now,
    updatedAt: now,
  }));
}
