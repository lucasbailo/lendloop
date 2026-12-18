import { v } from "convex/values";
import type { Id } from "../_generated/dataModel";
import type { QueryCtx } from "../_generated/server";
import { eventStatus, eventType } from "../schema";

/**
 * One notification about a loan, as its people and admins see it: what kind,
 * where it stands, and when it last changed. No payload, no error text.
 */
export const activityItem = v.object({
  type: eventType,
  status: eventStatus,
  at: v.number(),
  // Queued with no delivery attempt in flight, as after delivery was off: it
  // will not go out until an admin sends it again.
  waiting: v.boolean(),
});

/** A loan's most recent notifications, newest first. */
export async function recentActivity(ctx: QueryCtx, loanId: Id<"loans">, limit = 3) {
  const events = await ctx.db
    .query("automationEvents")
    .withIndex("by_loan", (q) => q.eq("loanId", loanId))
    .order("desc")
    .take(limit);
  return events.map((e) => ({
    type: e.type,
    status: e.status,
    at: e.updatedAt,
    waiting: e.status === "queued" && e.pendingAttempt === undefined,
  }));
}
