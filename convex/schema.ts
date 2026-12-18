import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const role = v.union(v.literal("user"), v.literal("admin"));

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
});
