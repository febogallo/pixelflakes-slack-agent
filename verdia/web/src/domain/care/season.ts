import type { LocalDate } from "../types";
import { addDays, monthOf } from "../dates";

export type Season = "spring" | "summer" | "autumn" | "winter";
export type Hemisphere = "north" | "south";

/** North: spring Mar-May, summer Jun-Aug, autumn Sep-Nov, winter Dec-Feb. South shifted 6 months. */
export function seasonOf(date: LocalDate, hemisphere: Hemisphere): Season {
  let m = monthOf(date);
  if (hemisphere === "south") m = ((m + 5) % 12) + 1;
  if (m >= 3 && m <= 5) return "spring";
  if (m >= 6 && m <= 8) return "summer";
  if (m >= 9 && m <= 11) return "autumn";
  return "winter";
}

/** Next Mar 1 (north) / Sep 1 (south), strictly after `today` when today is already that day. */
export function firstDayOfSpring(today: LocalDate, hemisphere: Hemisphere): LocalDate {
  const year = Number(today.slice(0, 4));
  const mm = hemisphere === "north" ? "03" : "09";
  const thisYear = `${year}-${mm}-01`;
  if (thisYear > today) return thisYear;
  return `${year + 1}-${mm}-01`;
}

export function resolveHemisphere(setting: "auto" | "north" | "south", lat: number | null | undefined): Hemisphere {
  if (setting !== "auto") return setting;
  return lat != null && lat < 0 ? "south" : "north";
}

export { addDays };
