import type { UserIdentity } from "convex/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { internalMutation, mutation, query } from "./_generated/server";
import { getCurrentUser } from "./lib/auth";
import { fail } from "./lib/errors";
import { stripDisguising } from "./lib/text";
import { role } from "./schema";

const DISPLAY_NAME_MAX = 60;

/** What the signed-in user sees about themselves. */
const currentUser = v.object({
  _id: v.id("users"),
  displayName: v.string(),
  email: v.string(),
  role,
  trustedLender: v.boolean(),
});

function toCurrentUser(user: Doc<"users">) {
  return {
    _id: user._id,
    displayName: user.displayName,
    email: user.email,
    role: user.role,
    trustedLender: user.trustedLender,
  };
}

/** The name neighbors see: the token's name, or the part of the email before "@". */
export function displayNameFrom(identity: Pick<UserIdentity, "name" | "givenName" | "nickname">, email: string) {
  const candidates = [identity.name, identity.givenName, identity.nickname, email.split("@")[0]];
  const name = candidates.map((c) => (c ? stripDisguising(c).trim() : c)).find((c) => c) ?? "Neighbor";
  return name.slice(0, DISPLAY_NAME_MAX);
}

/**
 * Creates the caller's user row on first sign-in, and keeps the name and email
 * in step with Clerk afterwards. Safe to call on every page load: mutations are
 * transactions, so two racing calls still create one row.
 */
export const store = mutation({
  args: {},
  returns: currentUser,
  handler: async (ctx) => {
    const identity = await ctx.auth.getUserIdentity();
    if (identity === null) fail("UNAUTHENTICATED");

    const email = identity.email?.trim().toLowerCase();
    if (!email) fail("MISSING_CLAIM", "The session token has no email claim.");
    const displayName = displayNameFrom(identity, email);

    const existing = await ctx.db
      .query("users")
      .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
      .unique();

    if (existing !== null) {
      if (existing.displayName !== displayName || existing.email !== email) {
        await ctx.db.patch("users", existing._id, { displayName, email });
      }
      return toCurrentUser({ ...existing, displayName, email });
    }

    // A new row is always a plain user. Admins are promoted by promoteToAdmin.
    const id = await ctx.db.insert("users", {
      tokenIdentifier: identity.tokenIdentifier,
      displayName,
      email,
      role: "user",
      trustedLender: false,
    });
    const created = await ctx.db.get("users", id);
    return toCurrentUser(created!);
  },
});

/** The signed-in user, or null before sign-in or before store has run. */
export const me = query({
  args: {},
  returns: v.union(currentUser, v.null()),
  handler: async (ctx) => {
    const user = await getCurrentUser(ctx);
    return user === null ? null : toCurrentUser(user);
  },
});

/**
 * Promotes a user to admin. Not callable from the browser; run it from the
 * Convex CLI or dashboard:
 *
 *   npx convex run users:promoteToAdmin '{"email": "you@example.com"}'
 */
export const promoteToAdmin = internalMutation({
  args: { email: v.string() },
  returns: v.object({ userId: v.id("users"), displayName: v.string() }),
  handler: async (ctx, { email }) => {
    const matches = await ctx.db
      .query("users")
      .withIndex("by_email", (q) => q.eq("email", email.trim().toLowerCase()))
      .take(2);
    if (matches.length === 0) {
      fail("NOT_FOUND", "No user with that email. They must sign in once first.");
    }
    if (matches.length > 1) {
      fail("FORBIDDEN", "More than one user has that email. Promote by hand in the dashboard.");
    }
    const [user] = matches;
    if (user.role !== "admin") await ctx.db.patch("users", user._id, { role: "admin" });
    return { userId: user._id, displayName: user.displayName };
  },
});
