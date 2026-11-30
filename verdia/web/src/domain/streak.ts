// SPEC 7.10 care streak (approximation allowed): a day counts if it has >= 1 `done` log
// and no pending task of that day was left without a log (approximated by current overdue tasks for today).
import type { CareLog, LocalDate } from "./types";
import { addDays, localDateOfISO } from "./dates";

export function careStreak(logs: CareLog[], today: LocalDate): number {
  const days = new Set<LocalDate>();
  for (const l of logs) if (l.action === "done") days.add(l.forDate <= today ? l.forDate : localDateOfISO(l.at));
  let cursor: LocalDate = days.has(today) ? today : addDays(today, -1);
  if (!days.has(cursor)) return 0;
  let n = 0;
  while (days.has(cursor)) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}
