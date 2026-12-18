/**
 * Display helpers for loan dates. Dates are "YYYY-MM-DD" strings with no time
 * zone (see docs/ARCHITECTURE.md), so they are read as UTC calendar days and
 * never shifted by the viewer's time zone.
 */

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const DAY_MS = 24 * 60 * 60 * 1000;

type CalendarDay = { year: number; month: number; day: number };

function parse(date: string): CalendarDay {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!match) throw new Error(`Expected a YYYY-MM-DD date, got "${date}"`);
  return { year: Number(match[1]), month: Number(match[2]), day: Number(match[3]) };
}

function toUtc({ year, month, day }: CalendarDay): number {
  return Date.UTC(year, month - 1, day);
}

const monthDay = (d: CalendarDay) => `${MONTHS[d.month - 1]} ${d.day}`;
const withYear = (d: CalendarDay) => `${monthDay(d)}, ${d.year}`;

/** "Jan 10", or "Jan 10, 2027" when the year differs from `currentYear`. */
export function formatDate(date: string, currentYear?: number): string {
  const d = parse(date);
  return currentYear === undefined || d.year === currentYear
    ? monthDay(d)
    : withYear(d);
}

/**
 * A compact range: "Jan 10 – 12", "Jan 30 – Feb 2", or with years when the
 * range crosses one: "Dec 30, 2026 – Jan 2, 2027". A single day is "Jan 10".
 */
export function formatDateRange(start: string, end: string): string {
  const s = parse(start);
  const e = parse(end);
  if (start === end) return monthDay(s);
  if (s.year !== e.year) return `${withYear(s)} – ${withYear(e)}`;
  if (s.month === e.month) return `${monthDay(s)} – ${e.day}`;
  return `${monthDay(s)} – ${monthDay(e)}`;
}

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function daysBetween(from: string, to: string): number {
  return Math.round((toUtc(parse(to)) - toUtc(parse(from))) / DAY_MS);
}

/** "Due today", "Due tomorrow", "Due in 3 days", "1 day overdue", "2 days overdue". */
export function describeDue(endDate: string, today: string): string {
  const days = daysBetween(today, endDate);
  if (days === 0) return "Due today";
  if (days === 1) return "Due tomorrow";
  if (days > 1) return `Due in ${days} days`;
  const late = -days;
  return `${late} ${late === 1 ? "day" : "days"} overdue`;
}
