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

/** A "YYYY-MM-DD" day as a local Date at midnight, for date pickers. */
export function toLocalDate(date: string): Date {
  const { year, month, day } = parse(date);
  return new Date(year, month - 1, day);
}

/** A local Date as "YYYY-MM-DD", the format the server stores. */
export function fromLocalDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Inclusive number of days from start to end. */
export function lengthInDays(start: string, end: string): number {
  return daysBetween(start, end) + 1;
}

/**
 * When a loan matters next, in words: "Starts in 3 days", "Due tomorrow",
 * "2 days overdue". Null for loans that are over.
 */
export function describeLoanTiming(
  loan: { startDate: string; endDate: string; status: string },
  today: string,
): string | null {
  if (loan.status === "pending") {
    const days = daysBetween(today, loan.startDate);
    if (days < 0) return "Start date has passed";
    if (days === 0) return "Starts today";
    if (days === 1) return "Starts tomorrow";
    return `Starts in ${days} days`;
  }
  if (loan.status === "approved" || loan.status === "overdue") {
    if (loan.startDate > today) {
      const days = daysBetween(today, loan.startDate);
      return days === 1 ? "Starts tomorrow" : `Starts in ${days} days`;
    }
    return describeDue(loan.endDate, today);
  }
  return null;
}
