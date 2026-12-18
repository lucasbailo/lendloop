import type { Infer } from "convex/values";
import type { Doc } from "../_generated/dataModel";
import type { MutationCtx } from "../_generated/server";
import type { eventType } from "../schema";
import { scheduleAttempt } from "./delivery";

export type EventType = Infer<typeof eventType>;

/** The event each loan status change produces (see docs/ARCHITECTURE.md). */
const EVENT_FOR_STATUS = {
  pending: "loan.requested",
  approved: "loan.approved",
  declined: "loan.declined",
  cancelled: "loan.cancelled",
  returned: "loan.returned",
} as const satisfies Record<Doc<"loans">["status"], EventType>;

/**
 * Saves the event for a loan's current status in the ledger, in the caller's
 * transaction: the status change and its event commit together or not at all.
 * The key makes it idempotent. Convex has no unique constraint, but checking
 * through the index inside the mutation is safe, because two racing inserts
 * conflict and one retries.
 *
 * Delivery to n8n is scheduled in the same transaction, so it runs only if the
 * change commits.
 */
export async function recordLoanEvent(ctx: MutationCtx, loan: Doc<"loans">) {
  const key = `loan:${loan._id}:${loan.status}`;
  const existing = await ctx.db
    .query("automationEvents")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();
  if (existing !== null) return existing._id;

  const eventId = await ctx.db.insert("automationEvents", {
    key,
    type: EVENT_FOR_STATUS[loan.status],
    loanId: loan._id,
    status: "queued",
    attempts: 0,
    updatedAt: Date.now(),
  });
  await scheduleAttempt(ctx, (await ctx.db.get("automationEvents", eventId))!);
  return eventId;
}
