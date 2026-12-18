/**
 * What n8n may do, called only from the signed HTTP endpoints in http.ts
 * (see docs/ARCHITECTURE.md, "HTTP endpoints").
 */
import { v } from "convex/values";
import { internalMutation, internalQuery } from "./_generated/server";
import { communityToday } from "./lib/community";
import { buildPayload, type EventPayload } from "./lib/payload";

/** Removes email addresses from text that reaches admins. */
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/g;

/** A claim older than this can be taken over, so a crashed run does not block an event forever. */
export const CLAIM_TTL_MS = 15 * 60_000;
const OVERDUE_LIMIT = 200;

const EVENT_KEY = /^loan:([a-z0-9]+):(pending|approved|declined|cancelled|returned|overdue:(\d{4}-\d{2}-\d{2}))$/;

/** Overdue loans with no reminder sent today, as event payloads. */
export const overdueEvents = internalQuery({
  args: {},
  handler: async (ctx): Promise<EventPayload[]> => {
    const today = communityToday();
    const loans = await ctx.db
      .query("loans")
      .withIndex("by_status_end", (q) => q.eq("status", "approved").lt("endDate", today))
      .take(OVERDUE_LIMIT);

    const payloads: EventPayload[] = [];
    for (const loan of loans) {
      const key = `loan:${loan._id}:overdue:${today}`;
      const event = await ctx.db
        .query("automationEvents")
        .withIndex("by_key", (q) => q.eq("key", key))
        .unique();
      if (event?.status === "sent") continue;
      const payload = await buildPayload(ctx, loan, "loan.overdue", key);
      if (payload) payloads.push(payload);
    }
    return payloads;
  },
});

/**
 * Claims an event before n8n sends its email, creating it first if it is an
 * overdue reminder Convex has not seen. Only one claim wins: a retry finds the
 * claim and stops, so it does not send a second email.
 */
export const claim = internalMutation({
  args: { eventKey: v.string() },
  returns: v.object({ claimed: v.boolean(), claimId: v.optional(v.string()), reason: v.optional(v.string()) }),
  handler: async (ctx, { eventKey }) => {
    const match = EVENT_KEY.exec(eventKey);
    if (!match) return { claimed: false, reason: "unknown_event" };

    let event = await ctx.db
      .query("automationEvents")
      .withIndex("by_key", (q) => q.eq("key", eventKey))
      .unique();

    if (event === null) {
      // Only overdue reminders are created here; loan events are created by
      // the mutation that changed the loan.
      const [, rawId, , overdueDay] = match;
      const loanId = ctx.db.normalizeId("loans", rawId);
      const loan = loanId ? await ctx.db.get("loans", loanId) : null;
      const today = communityToday();
      if (!overdueDay || loan === null || overdueDay !== today || loan.status !== "approved" || loan.endDate >= today) {
        return { claimed: false, reason: "not_due" };
      }
      const id = await ctx.db.insert("automationEvents", {
        key: eventKey,
        type: "loan.overdue",
        loanId: loan._id,
        status: "queued",
        attempts: 0,
        updatedAt: Date.now(),
      });
      event = (await ctx.db.get("automationEvents", id))!;
    }

    const now = Date.now();
    if (event.status === "sent") return { claimed: false, reason: "already_sent" };
    if (event.status === "skipped") return { claimed: false, reason: "stale" };

    // An email must still be true when it goes out, including after a retry:
    // the loan must still be in the status the event reports, and a reminder
    // must be for today and for a loan that is still overdue.
    const loan = await ctx.db.get("loans", event.loanId);
    const [, , reported, overdueDay] = match;
    const today = communityToday();
    const stillTrue =
      loan !== null &&
      (overdueDay
        ? overdueDay === today && loan.status === "approved" && loan.endDate < today
        : loan.status === reported);
    if (!stillTrue) {
      await ctx.db.patch("automationEvents", event._id, {
        status: "skipped",
        lastError: loan ? `No longer true: the loan is now ${loan.status}.` : "No longer true: the loan is gone.",
        updatedAt: now,
      });
      return { claimed: false, reason: "stale" };
    }
    if (event.status === "claimed" && event.claimedAt !== undefined && now - event.claimedAt < CLAIM_TTL_MS) {
      return { claimed: false, reason: "claimed_elsewhere" };
    }

    // queued, failed (a retry), or a claim old enough to take over.
    const claimId = crypto.randomUUID();
    await ctx.db.patch("automationEvents", event._id, { status: "claimed", claimId, claimedAt: now, updatedAt: now });
    return { claimed: true, claimId };
  },
});

/** Records the result of a claimed send. Repeating it changes nothing. */
export const complete = internalMutation({
  args: { claimId: v.string(), result: v.union(v.literal("sent"), v.literal("failed")), error: v.optional(v.string()) },
  returns: v.object({ recorded: v.boolean() }),
  handler: async (ctx, { claimId, result, error }) => {
    const event = await ctx.db
      .query("automationEvents")
      .withIndex("by_claim", (q) => q.eq("claimId", claimId))
      .unique();
    // Unknown, or taken over by a newer claim: this run's result no longer counts.
    if (event === null) return { recorded: false };
    if (event.status !== "claimed") return { recorded: event.status === result };
    await ctx.db.patch("automationEvents", event._id, {
      status: result,
      // n8n removes emails from error text too; this keeps the rule on the server.
      lastError: result === "failed" ? (error ?? "send failed").replace(EMAIL, "[email]").slice(0, 500) : undefined,
      updatedAt: Date.now(),
    });
    return { recorded: true };
  },
});

/** Records a failed n8n run once per execution id, with emails removed from the message. */
export const recordWorkflowError = internalMutation({
  args: { workflow: v.string(), node: v.optional(v.string()), executionId: v.string(), message: v.string() },
  returns: v.object({ recorded: v.boolean() }),
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("workflowErrors")
      .withIndex("by_execution", (q) => q.eq("executionId", args.executionId))
      .unique();
    if (existing !== null) return { recorded: false };
    await ctx.db.insert("workflowErrors", {
      workflow: args.workflow.slice(0, 100),
      node: args.node?.slice(0, 100),
      executionId: args.executionId.slice(0, 100),
      message: args.message.replace(EMAIL, "[email]").slice(0, 500),
    });
    return { recorded: true };
  },
});
