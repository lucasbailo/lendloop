/** A tool's state on the board. */
export type ToolStatus = "available" | "on_loan" | "overdue";

type ApprovedLoan = { startDate: string; endDate: string };

/**
 * The rules from docs/ARCHITECTURE.md, given the tool's approved (not yet
 * returned) loans:
 *
 * - overdue: an approved loan ended before today. Overdue is computed, never stored.
 * - on_loan: an approved loan covers today.
 * - available: neither. A tool that is removed is never listed at all.
 *
 * `returnDate` is the end date of the loan behind the status.
 */
export function toolStatus(
  approvedLoans: readonly ApprovedLoan[],
  today: string,
): { status: ToolStatus; returnDate?: string } {
  // Dates are YYYY-MM-DD, so string comparison is calendar order.
  const overdue = approvedLoans
    .filter((loan) => loan.endDate < today)
    .sort((a, b) => a.endDate.localeCompare(b.endDate))[0];
  if (overdue) return { status: "overdue", returnDate: overdue.endDate };

  const current = approvedLoans.find((loan) => loan.startDate <= today && today <= loan.endDate);
  if (current) return { status: "on_loan", returnDate: current.endDate };

  return { status: "available" };
}
