import { v } from "convex/values";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, internalAction, internalMutation, internalQuery, type MutationCtx } from "./_generated/server";
import { deliveryEnabled, MAX_ATTEMPTS, RETRY_DELAYS_MS, scheduleAttempt } from "./lib/delivery";
import { buildPayload } from "./lib/payload";
import { signedHeaders } from "./lib/signature";
import { CLAIM_TTL_MS } from "./n8n";

const REQUEST_TIMEOUT_MS = 10_000;

/** The payload for an attempt that is still the one in flight, or null. */
export const payloadFor = internalQuery({
  args: { eventId: v.id("automationEvents"), attempt: v.number() },
  handler: async (ctx, { eventId, attempt }) => {
    const event = await ctx.db.get("automationEvents", eventId);
    if (event === null || event.pendingAttempt !== attempt) return null;
    const loan = await ctx.db.get("loans", event.loanId);
    return loan === null ? null : buildPayload(ctx, loan, event.type, event.key);
  },
});

/** Sends one signed event to n8n and reports the result. */
export const deliver = internalAction({
  args: { eventId: v.id("automationEvents"), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { eventId, attempt }) => {
    const payload = await ctx.runQuery(internal.delivery.payloadFor, { eventId, attempt });
    const url = env.N8N_WEBHOOK_URL;
    const secret = env.CONVEX_TO_N8N_SECRET;
    if (payload === null || !url || !secret) {
      await ctx.runMutation(internal.delivery.recordAttempt, { eventId, attempt, error: "not deliverable" });
      return null;
    }

    const body = JSON.stringify(payload);
    let error: string | undefined;
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(await signedHeaders(secret, "POST", new URL(url).pathname, body)),
        },
        body,
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
      if (!response.ok) error = `n8n answered ${response.status}`;
    } catch (e) {
      error = `n8n unreachable (${e instanceof Error ? e.name : "error"})`;
    }
    // Event key and outcome only: the payload holds a name and an email.
    console.log(`delivery ${payload.eventKey} attempt ${attempt}: ${error ?? "accepted"}`);
    await ctx.runMutation(internal.delivery.recordAttempt, { eventId, attempt, error });
    return null;
  },
});

async function settleAttempt(ctx: MutationCtx, eventId: Id<"automationEvents">, attempt: number, error?: string) {
  const event = await ctx.db.get("automationEvents", eventId);
  // A stale report: a later attempt started, or this one was already settled.
  if (event === null || event.pendingAttempt !== attempt) return;
  await ctx.db.patch("automationEvents", eventId, { pendingAttempt: undefined, updatedAt: Date.now() });
  // n8n accepted it; claiming and completing are n8n's calls from here.
  if (error === undefined) return;

  if (event.status === "queued" && event.attempts < MAX_ATTEMPTS) {
    await ctx.db.patch("automationEvents", eventId, { lastError: error });
    await scheduleAttempt(ctx, { ...event, pendingAttempt: undefined }, RETRY_DELAYS_MS[event.attempts - 1]);
  } else if (event.status === "queued") {
    await ctx.db.patch("automationEvents", eventId, { status: "failed", lastError: error });
  }
}

/** Records an attempt's result, and retries with a growing delay until attempts run out. */
export const recordAttempt = internalMutation({
  args: { eventId: v.id("automationEvents"), attempt: v.number(), error: v.optional(v.string()) },
  returns: v.null(),
  handler: async (ctx, { eventId, attempt, error }) => {
    await settleAttempt(ctx, eventId, attempt, error);
    return null;
  },
});

/** Catches an attempt whose action crashed before recording anything. */
export const timeoutCheck = internalMutation({
  args: { eventId: v.id("automationEvents"), attempt: v.number() },
  returns: v.null(),
  handler: async (ctx, { eventId, attempt }) => {
    await settleAttempt(ctx, eventId, attempt, "no result recorded (timed out)");
    return null;
  },
});

const STALE_CLAIM_BATCH = 50;

/**
 * Puts notifications back in the queue when the n8n run that claimed them
 * never completed, as when n8n restarts mid-send. Runs every few minutes
 * (crons.ts). A run that sent the email but crashed before completing can
 * cause one duplicate: the known limit in docs/ARCHITECTURE.md.
 */
export const requeueStaleClaims = internalMutation({
  args: {},
  returns: v.number(),
  handler: async (ctx) => {
    if (!deliveryEnabled()) return 0;
    const cutoff = Date.now() - CLAIM_TTL_MS;
    const claimed = await ctx.db
      .query("automationEvents")
      .withIndex("by_status", (q) => q.eq("status", "claimed"))
      .take(STALE_CLAIM_BATCH);
    let requeued = 0;
    for (const event of claimed) {
      if (event.claimedAt !== undefined && event.claimedAt > cutoff) continue;
      const reset = { ...event, status: "queued" as const, attempts: 0, claimId: undefined, claimedAt: undefined };
      await ctx.db.patch("automationEvents", event._id, {
        status: "queued",
        attempts: 0,
        claimId: undefined,
        claimedAt: undefined,
        lastError: "The n8n run that claimed it never completed.",
      });
      await scheduleAttempt(ctx, reset);
      requeued++;
    }
    if (requeued) console.log(`requeued ${requeued} stale claims`);
    return requeued;
  },
});
