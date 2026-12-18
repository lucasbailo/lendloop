import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { category, condition } from "./lib/catalog";

export const role = v.union(v.literal("user"), v.literal("admin"));

export const loanStatus = v.union(
  v.literal("pending"),
  v.literal("approved"),
  v.literal("declined"),
  v.literal("cancelled"),
  v.literal("returned"),
);

export const eventType = v.union(
  v.literal("loan.requested"),
  v.literal("loan.cancelled"),
  v.literal("loan.approved"),
  v.literal("loan.declined"),
  v.literal("loan.returned"),
  v.literal("loan.overdue"),
);

// queued -> claimed -> sent | failed, or skipped when it is no longer true
// by the time n8n claims it (see docs/ARCHITECTURE.md)
export const eventStatus = v.union(
  v.literal("queued"),
  v.literal("claimed"),
  v.literal("sent"),
  v.literal("failed"),
  v.literal("skipped"),
);

export default defineSchema({
  users: defineTable({
    // Stable id from the Clerk token: issuer plus subject.
    tokenIdentifier: v.string(),
    displayName: v.string(),
    // Private: never returned to another user (see docs/ARCHITECTURE.md).
    email: v.string(),
    role,
    trustedLender: v.boolean(),
  })
    .index("by_token", ["tokenIdentifier"])
    .index("by_email", ["email"]),

  tools: defineTable({
    ownerId: v.id("users"),
    name: v.string(),
    category,
    condition,
    description: v.string(),
    // Set when the tool is removed; loan history keeps pointing at it.
    removedAt: v.optional(v.number()),
  })
    // Tools still listed have no removedAt, so these match them with eq(undefined).
    .index("by_active", ["removedAt"])
    .index("by_active_category", ["removedAt", "category"])
    .index("by_owner", ["ownerId", "removedAt"]),

  // A borrow request is a loan in "pending". Overdue is computed, never stored.
  loans: defineTable({
    toolId: v.id("tools"),
    ownerId: v.id("users"),
    borrowerId: v.id("users"),
    startDate: v.string(),
    endDate: v.string(),
    status: loanStatus,
  })
    .index("by_tool_status", ["toolId", "status"])
    .index("by_borrower", ["borrowerId"])
    .index("by_owner", ["ownerId"])
    .index("by_status_end", ["status", "endDate"]),

  /**
   * The ledger: one row per notification n8n must send. Saved in the same
   * transaction as the change it reports, so an n8n outage delays a
   * notification and never loses it. Holds no names or emails: the payload is
   * built when the event is delivered.
   */
  automationEvents: defineTable({
    // Unique by convention, checked through by_key before every insert.
    key: v.string(),
    type: eventType,
    loanId: v.id("loans"),
    status: eventStatus,
    attempts: v.number(),
    lastError: v.optional(v.string()),
    claimId: v.optional(v.string()),
    claimedAt: v.optional(v.number()),
    // The delivery attempt in flight, cleared when its result is recorded.
    pendingAttempt: v.optional(v.number()),
    updatedAt: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_claim", ["claimId"])
    .index("by_status", ["status"])
    .index("by_loan", ["loanId"]),

  /** Failed n8n runs, reported by the error workflow. No payloads. */
  workflowErrors: defineTable({
    workflow: v.string(),
    node: v.optional(v.string()),
    executionId: v.string(),
    message: v.string(),
  }).index("by_execution", ["executionId"]),
});
