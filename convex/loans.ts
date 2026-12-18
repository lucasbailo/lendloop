import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { activityItem, recentActivity } from "./lib/activity";
import { category } from "./lib/catalog";
import { communityToday } from "./lib/community";
import { recordLoanEvent } from "./lib/events";
import { fail } from "./lib/errors";
import { isOverdue, overlaps, requestDateProblem, TRANSITIONS, type LoanAction } from "./lib/loanRules";
import { declinePendingRequests, getVisibleLoan, loansOfTool, setLoanStatus } from "./lib/loans";

/** The client's current day; only refreshes cached queries (see tools.ts). */
const clientDay = v.string();

const DATE_MESSAGES = {
  format: ["startDate", "Pick a start and an end date."],
  start_in_past: ["startDate", "The start date can't be in the past."],
  end_before_start: ["endDate", "The end date must be on or after the start date."],
  too_long: ["endDate", "A loan can last at most 30 days."],
} as const;

/** A loan as one of its two people sees it. Emails never leave the server. */
const loanView = v.object({
  _id: v.id("loans"),
  tool: v.object({
    _id: v.id("tools"),
    name: v.string(),
    category,
    removed: v.boolean(),
  }),
  // The borrower when the owner looks, the owner when the borrower looks.
  otherPerson: v.object({ displayName: v.string(), trustedLender: v.boolean() }),
  startDate: v.string(),
  endDate: v.string(),
  // The stored status, or "overdue" for an approved loan past its end date.
  status: v.union(
    v.literal("pending"),
    v.literal("approved"),
    v.literal("declined"),
    v.literal("cancelled"),
    v.literal("returned"),
    v.literal("overdue"),
  ),
  // The latest notifications about this loan, newest first.
  activity: v.array(activityItem),
});

async function toLoanView(ctx: QueryCtx, loan: Doc<"loans">, otherPersonId: Id<"users">, today: string) {
  const [tool, other, activity] = await Promise.all([
    ctx.db.get("tools", loan.toolId),
    ctx.db.get("users", otherPersonId),
    recentActivity(ctx, loan._id),
  ]);
  return {
    _id: loan._id,
    tool: {
      _id: loan.toolId,
      name: tool?.name ?? "A removed tool",
      category: tool?.category ?? "other",
      removed: tool === null || tool.removedAt !== undefined,
    },
    otherPerson: {
      displayName: other?.displayName ?? "A former neighbor",
      trustedLender: other?.trustedLender ?? false,
    },
    startDate: loan.startDate,
    endDate: loan.endDate,
    status: isOverdue(loan, today) ? ("overdue" as const) : loan.status,
    activity,
  };
}

/**
 * Loads a loan for an action, checks the caller's role in it and the state
 * diagram, then applies the transition with its event.
 */
async function act(
  ctx: MutationCtx,
  loanId: Id<"loans">,
  action: LoanAction,
  role: "owner" | "borrower",
  before?: (loan: Doc<"loans">, today: string) => Promise<void>,
) {
  const user = await requireUser(ctx);
  const loan = await getVisibleLoan(ctx, user, loanId);
  if (loan[role === "owner" ? "ownerId" : "borrowerId"] !== user._id) fail("FORBIDDEN");
  const { from, to } = TRANSITIONS[action];
  if (loan.status !== from) fail("INVALID_STATE", `This request is already ${loan.status}.`);
  await before?.(loan, communityToday());
  await setLoanStatus(ctx, loan, to);
  return loan;
}

/** Asks to borrow someone else's tool for a date range. */
export const request = mutation({
  args: { toolId: v.id("tools"), startDate: v.string(), endDate: v.string() },
  returns: v.id("loans"),
  handler: async (ctx, { toolId, startDate, endDate }) => {
    const user = await requireUser(ctx);
    const tool = await ctx.db.get("tools", toolId);
    if (tool === null || tool.removedAt !== undefined) fail("NOT_FOUND");
    if (tool.ownerId === user._id) fail("FORBIDDEN", "You can't borrow your own tool.");

    const problem = requestDateProblem(startDate, endDate, communityToday());
    if (problem) {
      const [field, message] = DATE_MESSAGES[problem];
      fail("INVALID_INPUT", message, { field });
    }
    // A request over dates already lent could never be approved.
    const range = { startDate, endDate };
    if ((await loansOfTool(ctx, toolId, "approved")).some((loan) => overlaps(loan, range))) {
      fail("DATES_UNAVAILABLE");
    }

    const loanId = await ctx.db.insert("loans", {
      toolId,
      ownerId: tool.ownerId,
      borrowerId: user._id,
      startDate,
      endDate,
      status: "pending",
    });
    await recordLoanEvent(ctx, (await ctx.db.get("loans", loanId))!);
    return loanId;
  },
});

/** The borrower withdraws a pending request. */
export const cancel = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    await act(ctx, loanId, "cancel", "borrower");
    return null;
  },
});

/**
 * The owner approves a pending request. Overlapping pending requests for the
 * same tool are declined in the same transaction, each with its own event.
 * Two overlapping approvals cannot both succeed: each reads the tool's
 * approved loans, so the second one conflicts, retries, and sees the first.
 */
export const approve = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    const loan = await act(ctx, loanId, "approve", "owner", async (loan, today) => {
      const tool = await ctx.db.get("tools", loan.toolId);
      if (tool === null || tool.removedAt !== undefined) fail("NOT_FOUND");
      if (loan.startDate < today) fail("REQUEST_EXPIRED");
      const approved = await loansOfTool(ctx, loan.toolId, "approved");
      if (approved.some((other) => isOverdue(other, today))) fail("TOOL_OVERDUE");
      if (approved.some((other) => overlaps(other, loan))) fail("DATES_UNAVAILABLE");
    });
    await declinePendingRequests(ctx, loan.toolId, { range: loan, except: loan._id });
    return null;
  },
});

/** The owner declines a pending request. */
export const decline = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    await act(ctx, loanId, "decline", "owner");
    return null;
  },
});

/** The owner confirms the tool came back. */
export const markReturned = mutation({
  args: { loanId: v.id("loans") },
  returns: v.null(),
  handler: async (ctx, { loanId }) => {
    await act(ctx, loanId, "return", "owner");
    return null;
  },
});

/** "My requests": loans where the caller borrows, newest first. */
export const listAsBorrower = query({
  args: { day: clientDay, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(loanView),
  handler: async (ctx, { paginationOpts }) => {
    const user = await requireUser(ctx);
    const today = communityToday();
    const page = await ctx.db
      .query("loans")
      .withIndex("by_borrower", (q) => q.eq("borrowerId", user._id))
      .order("desc")
      .paginate(paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((loan) => toLoanView(ctx, loan, loan.ownerId, today))) };
  },
});

/** "Incoming requests": loans of the caller's tools, newest first. */
export const listAsOwner = query({
  args: { day: clientDay, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(loanView),
  handler: async (ctx, { paginationOpts }) => {
    const user = await requireUser(ctx);
    const today = communityToday();
    const page = await ctx.db
      .query("loans")
      .withIndex("by_owner", (q) => q.eq("ownerId", user._id))
      .order("desc")
      .paginate(paginationOpts);
    return { ...page, page: await Promise.all(page.page.map((loan) => toLoanView(ctx, loan, loan.borrowerId, today))) };
  },
});

/**
 * Date ranges a tool is already lent for, from today on, for the date picker.
 * Ranges only: who borrows the tool stays private.
 */
export const takenDates = query({
  args: { day: clientDay, toolId: v.id("tools") },
  returns: v.array(v.object({ startDate: v.string(), endDate: v.string() })),
  handler: async (ctx, { toolId }) => {
    await requireUser(ctx);
    // Every approved loan still holds the tool: it is current, upcoming, or
    // overdue. Returned loans have left this status.
    const approved = await loansOfTool(ctx, toolId, "approved");
    return approved
      .map(({ startDate, endDate }) => ({ startDate, endDate }))
      .sort((a, b) => a.startDate.localeCompare(b.startDate));
  },
});
