import type { ISODateTime, LocalDate } from "./types";

const pad = (n: number) => String(n).padStart(2, "0");

export function toLocalDate(d: Date): LocalDate {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function today(now: Date = new Date()): LocalDate {
  return toLocalDate(now);
}

/** Parse "YYYY-MM-DD" as a local-time date at noon (DST-safe arithmetic). */
export function parseLocalDate(s: LocalDate): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d, 12, 0, 0, 0);
}

export function addDays(s: LocalDate, n: number): LocalDate {
  const d = parseLocalDate(s);
  d.setDate(d.getDate() + n);
  return toLocalDate(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: LocalDate, b: LocalDate): number {
  return Math.round((parseLocalDate(b).getTime() - parseLocalDate(a).getTime()) / 86_400_000);
}

export function compare(a: LocalDate, b: LocalDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Monday of the ISO week containing `s`. */
export function mondayOf(s: LocalDate): LocalDate {
  const d = parseLocalDate(s);
  const dow = (d.getDay() + 6) % 7; // Mon=0
  return addDays(s, -dow);
}

export function localDateOfISO(iso: ISODateTime): LocalDate {
  return toLocalDate(new Date(iso));
}

/** ISO timestamp for `forDate` at 12:00 local time. */
export function noonISO(s: LocalDate): ISODateTime {
  return parseLocalDate(s).toISOString();
}

export function monthOf(s: LocalDate): number {
  return Number(s.slice(5, 7));
}

export function nowISO(): ISODateTime {
  return new Date().toISOString();
}

export function uuid(): string {
  return crypto.randomUUID();
}
