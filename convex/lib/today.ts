/**
 * Calendar days as "YYYY-MM-DD" strings (see docs/ARCHITECTURE.md). These are
 * plain functions of their inputs, so rules that depend on "today" can be
 * tested without a clock.
 */

/** The calendar day at instant `now` in an IANA time zone, such as "America/Sao_Paulo". */
export function todayIn(timeZone: string, now: number): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date(now));
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)!.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** The day `days` after `date` (negative goes back). */
export function addDays(date: string, days: number): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}
