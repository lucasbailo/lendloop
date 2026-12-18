/**
 * What only admins may do (see the permission table in docs/ARCHITECTURE.md).
 * Every function starts with requireAdmin. Emails stay private here too:
 * admins see display names, like everyone else.
 */
import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { activityItem, recentActivity } from "./lib/activity";
import { requireAdmin } from "./lib/auth";
import { category } from "./lib/catalog";
import { communityToday } from "./lib/community";
import { deliveryEnabled, scheduleAttempt } from "./lib/delivery";
import { fail } from "./lib/errors";
import { isOverdue } from "./lib/loanRules";
import { CLAIM_TTL_MS } from "./n8n";
import { eventStatus, eventType, role } from "./schema";

const clientDay = v.string();
const ATTENTION_LIMIT = 50;
const OWNED_TOOLS_LIMIT = 100;

const loanStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
  v.literal("overdue"),
);

const adminLoan = v.object({
  _id: v.id("loans"),
  tool: v.object({ name: v.string(), category, removed: v.boolean() }),
  owner: v.string(),
  borrower: v.string(),
  startDate: v.string(),
  endDate: v.string(),
  status: loanStatus,
  activity: v.array(activityItem),
});

const displayName = async (ctx: QueryCtx, id: Doc<"loans">["ownerId"]) =>
  (await ctx.db.get("users", id))?.displayName ?? "A former neighbor";

async function loanSummary(ctx: QueryCtx, loan: Doc<"loans">) {
  const [tool, owner, borrower] = await Promise.all([
    ctx.db.get("tools", loan.toolId),
    displayName(ctx, loan.ownerId),
    displayName(ctx, loan.borrowerId),
  ]);
  return {
    tool: {
      name: tool?.name ?? "A removed tool",
      category: tool?.category ?? ("other" as const),
      removed: tool === null || tool.removedAt !== undefined,
    },
    owner,
    borrower,
  };
}

/** Every loan, newest first. */
export const listLoans = query({
  args: { day: clientDay, paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(adminLoan),
  handler: async (ctx, { paginationOpts }) => {
    await requireAdmin(ctx);
    const today = communityToday();
    const page = await ctx.db.query("loans").order("desc").paginate(paginationOpts);
    return {
      ...page,
      page: await Promise.all(
        page.page.map(async (loan) => ({
          _id: loan._id,
          ...(await loanSummary(ctx, loan)),
          startDate: loan.startDate,
          endDate: loan.endDate,
          status: isOverdue(loan, today) ? ("overdue" as const) : loan.status,
          activity: await recentActivity(ctx, loan._id, 5),
        })),
      ),
    };
  },
});

/** Everyone who has signed in, with what admins can change about them. */
export const listNeighbors = query({
  args: { paginationOpts: paginationOptsValidator },
  returns: paginationResultValidator(
    v.object({
      _id: v.id("users"),
      displayName: v.string(),
      role,
      trustedLender: v.boolean(),
      listedTools: v.number(),
    }),
  ),
  handler: async (ctx, { paginationOpts }) => {
    await requireAdmin(ctx);
    const page = await ctx.db.query("users").order("desc").paginate(paginationOpts);
    return {
      ...page,
      page: await Promise.all(
        page.page.map(async (user) => ({
          _id: user._id,
          displayName: user.displayName,
          role: user.role,
          trustedLender: user.trustedLender,
          listedTools: (
            await ctx.db
              .query("tools")
              .withIndex("by_owner", (q) => q.eq("ownerId", user._id).eq("removedAt", undefined))
              .take(OWNED_TOOLS_LIMIT)
          ).length,
        })),
      ),
    };
  },
});

/** Marks or unmarks a lender as Trusted Lender. The badge shows on their tools. */
export const setTrustedLender = mutation({
  args: { userId: v.id("users"), trusted: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { userId, trusted }) => {
    await requireAdmin(ctx);
    const user = await ctx.db.get("users", userId);
    if (user === null) fail("NOT_FOUND");
    await ctx.db.patch("users", userId, { trustedLender: trusted });
    return null;
  },
});

/**
 * An event that will not move on its own: queued with no attempt in flight,
 * as after delivery was off, or claimed by an n8n run that never completed.
 */
const isStuck = (e: Doc<"automationEvents">, now: number) =>
  (e.status === "queued" && e.pendingAttempt === undefined) ||
  (e.status === "claimed" && (e.claimedAt === undefined || now - e.claimedAt >= CLAIM_TTL_MS));

/**
 * Notifications that need an admin: failed ones, and queued ones nothing is
 * delivering. Newest first.
 */
export const listEventsNeedingAttention = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("automationEvents"),
      type: eventType,
      status: eventStatus,
      attempts: v.number(),
      lastError: v.optional(v.string()),
      at: v.number(),
      loan: v.union(
        v.object({ tool: v.string(), owner: v.string(), borrower: v.string(), startDate: v.string(), endDate: v.string() }),
        v.null(),
      ),
    }),
  ),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const now = Date.now();
    const [failed, queued, claimed] = await Promise.all(
      (["failed", "queued", "claimed"] as const).map((status) =>
        ctx.db
          .query("automationEvents")
          .withIndex("by_status", (q) => q.eq("status", status))
          .order("desc")
          .take(ATTENTION_LIMIT),
      ),
    );
    const events = [...failed, ...[...queued, ...claimed].filter((e) => isStuck(e, now))]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, ATTENTION_LIMIT);

    return Promise.all(
      events.map(async (e) => {
        const loan = await ctx.db.get("loans", e.loanId);
        const summary = loan ? await loanSummary(ctx, loan) : null;
        return {
          _id: e._id,
          type: e.type,
          status: e.status,
          attempts: e.attempts,
          lastError: e.lastError,
          at: e.updatedAt,
          loan:
            loan && summary
              ? {
                  tool: summary.tool.name,
                  owner: summary.owner,
                  borrower: summary.borrower,
                  startDate: loan.startDate,
                  endDate: loan.endDate,
                }
              : null,
        };
      }),
    );
  },
});

/** Failed n8n runs reported by the error workflow, newest first. */
export const listWorkflowErrors = query({
  args: {},
  returns: v.array(
    v.object({
      _id: v.id("workflowErrors"),
      workflow: v.string(),
      node: v.optional(v.string()),
      executionId: v.string(),
      message: v.string(),
      at: v.number(),
    }),
  ),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const rows = await ctx.db.query("workflowErrors").order("desc").take(ATTENTION_LIMIT);
    return rows.map((r) => ({
      _id: r._id,
      workflow: r.workflow,
      node: r.node,
      executionId: r.executionId,
      message: r.message,
      at: r._creationTime,
    }));
  },
});

/**
 * Sends a failed or stuck notification again, with a fresh set of attempts.
 * n8n's claim still guarantees one email: an event already sent cannot be
 * retried, and a retry of one that failed after sending is the known limit
 * in docs/ARCHITECTURE.md.
 */
export const retryEvent = mutation({
  args: { eventId: v.id("automationEvents") },
  returns: v.null(),
  handler: async (ctx, { eventId }) => {
    await requireAdmin(ctx);
    const event = await ctx.db.get("automationEvents", eventId);
    if (event === null) fail("NOT_FOUND");
    if (event.status !== "failed" && !isStuck(event, Date.now())) {
      fail("INVALID_STATE", `This notification is ${event.status}, so there is nothing to retry.`);
    }
    if (!deliveryEnabled()) fail("DELIVERY_OFF");
    const reset = { ...event, status: "queued" as const, attempts: 0, claimId: undefined, claimedAt: undefined };
    await ctx.db.patch("automationEvents", eventId, {
      status: "queued",
      attempts: 0,
      claimId: undefined,
      claimedAt: undefined,
    });
    await scheduleAttempt(ctx, reset);
    return null;
  },
});

/** Whether this deployment sends notifications, so the admin page can say so. */
export const deliveryStatus = query({
  args: {},
  returns: v.object({ enabled: v.boolean() }),
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return { enabled: deliveryEnabled() };
  },
});
