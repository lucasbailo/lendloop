import type { Doc, Id } from "../_generated/dataModel";
import type { MutationCtx, QueryCtx } from "../_generated/server";
import { recordLoanEvent } from "./events";
import { fail } from "./errors";
import { overlaps, type LoanStatus } from "./loanRules";

// More loans than this in one status on one tool would be a bug, not a busy tool.
const PER_TOOL_LIMIT = 200;

export function loansOfTool(ctx: QueryCtx, toolId: Id<"tools">, status: LoanStatus) {
  return ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", status))
    .take(PER_TOOL_LIMIT);
}

/** Changes a loan's status and saves its event, in the caller's transaction. */
export async function setLoanStatus(ctx: MutationCtx, loan: Doc<"loans">, status: LoanStatus) {
  await ctx.db.patch("loans", loan._id, { status });
  await recordLoanEvent(ctx, { ...loan, status });
}

/**
 * Declines a tool's pending requests, each with its own event. With `range`,
 * only those that overlap it; `except` skips the request being approved.
 */
export async function declinePendingRequests(
  ctx: MutationCtx,
  toolId: Id<"tools">,
  { range, except }: { range?: { startDate: string; endDate: string }; except?: Id<"loans"> } = {},
) {
  for (const loan of await loansOfTool(ctx, toolId, "pending")) {
    if (loan._id === except) continue;
    if (range && !overlaps(loan, range)) continue;
    await setLoanStatus(ctx, loan, "declined");
  }
}

/**
 * Loads a loan the caller may see: its owner, its borrower, or an admin.
 * Anyone else gets the same NOT_FOUND as for a loan that does not exist.
 */
export async function getVisibleLoan(ctx: QueryCtx, user: Doc<"users">, loanId: Id<"loans">) {
  const loan = await ctx.db.get("loans", loanId);
  const visible =
    loan !== null && (loan.ownerId === user._id || loan.borrowerId === user._id || user.role === "admin");
  if (!visible) fail("NOT_FOUND");
  return loan!;
}
