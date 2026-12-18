import { internal } from "../_generated/api";
import type { Doc } from "../_generated/dataModel";
import { env, type MutationCtx } from "../_generated/server";

/**
 * Delivery of ledger events to n8n (see docs/ARCHITECTURE.md, "Event status").
 * The first attempt runs at once; a failure waits this long before each of
 * the 5 retries, then the event becomes "failed".
 */
export const RETRY_DELAYS_MS = [30_000, 2 * 60_000, 10 * 60_000, 30 * 60_000, 2 * 60 * 60_000];
export const MAX_ATTEMPTS = 1 + RETRY_DELAYS_MS.length;
/** An attempt with no recorded result after this long is treated as a crash. */
export const ATTEMPT_TIMEOUT_MS = 60_000;

export function deliveryEnabled() {
  return Boolean(env.N8N_WEBHOOK_URL && env.CONVEX_TO_N8N_SECRET);
}

/**
 * Schedules the next delivery attempt, with a timeout check behind it, from
 * inside a mutation: both run only if the mutation commits. Scheduled actions
 * run at most once, so the action reports back through recordAttempt, and a
 * crashed action is caught by the timeout check.
 */
export async function scheduleAttempt(ctx: MutationCtx, event: Doc<"automationEvents">, delayMs = 0) {
  if (!deliveryEnabled()) return;
  const attempt = event.attempts + 1;
  await ctx.db.patch("automationEvents", event._id, { attempts: attempt, pendingAttempt: attempt, updatedAt: Date.now() });
  await ctx.scheduler.runAfter(delayMs, internal.delivery.deliver, { eventId: event._id, attempt });
  await ctx.scheduler.runAfter(delayMs + ATTEMPT_TIMEOUT_MS, internal.delivery.timeoutCheck, {
    eventId: event._id,
    attempt,
  });
}
