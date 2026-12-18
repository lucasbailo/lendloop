/**
 * Loan rules from docs/ARCHITECTURE.md as plain functions. They take `today`
 * as an argument, so tests need no clock and no database.
 */
import { addDays } from "./today";

export type LoanStatus = "pending" | "approved" | "declined" | "cancelled" | "returned";
export type LoanAction = "approve" | "decline" | "cancel" | "return";

export const MAX_LOAN_DAYS = 30;

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** The state diagram: which status each action needs, and what it leads to. */
export const TRANSITIONS: Record<LoanAction, { from: LoanStatus; to: LoanStatus }> = {
  approve: { from: "pending", to: "approved" },
  decline: { from: "pending", to: "declined" },
  cancel: { from: "pending", to: "cancelled" },
  return: { from: "approved", to: "returned" },
};

export function isValidDate(date: string): boolean {
  if (!DATE.test(date)) return false;
  // Round-trips only for real calendar days, so "2026-02-30" fails.
  return addDays(date, 0) === date;
}

/** Inclusive number of days from start to end. */
export function loanLength(startDate: string, endDate: string): number {
  const [a, b] = [startDate, endDate].map((d) => Date.parse(`${d}T00:00:00Z`));
  return Math.round((b - a) / 86_400_000) + 1;
}

export type DateProblem = "format" | "start_in_past" | "end_before_start" | "too_long";

/** Why a requested range is not allowed, or null when it is. */
export function requestDateProblem(startDate: string, endDate: string, today: string): DateProblem | null {
  if (!isValidDate(startDate) || !isValidDate(endDate)) return "format";
  if (startDate < today) return "start_in_past";
  if (endDate < startDate) return "end_before_start";
  if (loanLength(startDate, endDate) > MAX_LOAN_DAYS) return "too_long";
  return null;
}

type Range = { startDate: string; endDate: string };

/** True when two inclusive date ranges share at least one day. */
export function overlaps(a: Range, b: Range): boolean {
  return a.startDate <= b.endDate && b.startDate <= a.endDate;
}

/** An approved loan whose end date is before today. Overdue is computed, never stored. */
export function isOverdue(loan: { status: LoanStatus; endDate: string }, today: string): boolean {
  return loan.status === "approved" && loan.endDate < today;
}
