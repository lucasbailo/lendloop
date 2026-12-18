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
  }).index("by_tool_status", ["toolId", "status"]),
});
