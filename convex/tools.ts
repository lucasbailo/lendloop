import { paginationOptsValidator, paginationResultValidator } from "convex/server";
import { v } from "convex/values";
import type { Doc, Id } from "./_generated/dataModel";
import { mutation, query, type QueryCtx } from "./_generated/server";
import { requireUser } from "./lib/auth";
import { toolStatus } from "./lib/availability";
import { category, condition, DESCRIPTION_MAX, NAME_MAX } from "./lib/catalog";
import { communityToday } from "./lib/community";
import { fail } from "./lib/errors";
import { declinePendingRequests } from "./lib/loans";
import { cleanText } from "./lib/text";

/**
 * The client's current day, "YYYY-MM-DD". Ignored by the rules: it only makes
 * the cached query rerun when the date changes. The server computes the real
 * today in COMMUNITY_TIMEZONE.
 */
const clientDay = v.string();

const PUBLIC_SCAN_LIMIT = 200;
const PUBLIC_LIST_LIMIT = 60;
const MY_LISTINGS_LIMIT = 100;
// More approved loans than this on one tool would be a bug, not a busy tool.
const APPROVED_LOANS_LIMIT = 100;

const status = v.union(v.literal("available"), v.literal("on_loan"), v.literal("overdue"));

/** What a visitor may see: a tool's name and category, nothing about its owner. */
const publicTool = v.object({ name: v.string(), category });

/** What a signed-in neighbor sees. The owner's email never leaves the server. */
const boardTool = v.object({
  _id: v.id("tools"),
  name: v.string(),
  category,
  condition,
  description: v.string(),
  owner: v.object({ displayName: v.string(), trustedLender: v.boolean() }),
  isOwn: v.boolean(),
  status,
  returnDate: v.optional(v.string()),
});

const toolFields = {
  name: v.string(),
  category,
  condition,
  description: v.string(),
};

function toPublicTool(tool: Doc<"tools">) {
  return { name: tool.name, category: tool.category };
}

async function statusOf(ctx: QueryCtx, toolId: Id<"tools">, today: string) {
  const approved = await ctx.db
    .query("loans")
    .withIndex("by_tool_status", (q) => q.eq("toolId", toolId).eq("status", "approved"))
    .take(APPROVED_LOANS_LIMIT);
  return toolStatus(approved, today);
}

/** Builds board entries, loading each owner once. */
async function toBoardTools(
  ctx: QueryCtx,
  tools: Doc<"tools">[],
  viewer: Doc<"users">,
  today: string,
) {
  const owners = new Map<Id<"users">, Doc<"users"> | null>();
  return Promise.all(
    tools.map(async (tool) => {
      if (!owners.has(tool.ownerId)) owners.set(tool.ownerId, await ctx.db.get("users", tool.ownerId));
      const owner = owners.get(tool.ownerId);
      const { status, returnDate } = await statusOf(ctx, tool._id, today);
      return {
        _id: tool._id,
        name: tool.name,
        category: tool.category,
        condition: tool.condition,
        description: tool.description,
        owner: {
          displayName: owner?.displayName ?? "A former neighbor",
          trustedLender: owner?.trustedLender ?? false,
        },
        isOwn: tool.ownerId === viewer._id,
        status,
        ...(returnDate ? { returnDate } : {}),
      };
    }),
  );
}

function cleanToolFields(args: { name: string; description: string }) {
  return {
    name: cleanText(args.name, { field: "name", min: 1, max: NAME_MAX }),
    description: cleanText(args.description, { field: "description", max: DESCRIPTION_MAX, multiline: true }),
  };
}

/** Loads a listed tool, or refuses as if it never existed. */
async function getListedTool(ctx: QueryCtx, toolId: Id<"tools">) {
  const tool = await ctx.db.get("tools", toolId);
  if (tool === null || tool.removedAt !== undefined) fail("NOT_FOUND");
  return tool;
}

/**
 * The public page's live list: available tools, name and category only. The
 * one function a visitor may call (see the permission table).
 */
export const listPublic = query({
  args: { day: clientDay },
  returns: v.array(publicTool),
  handler: async (ctx) => {
    const today = communityToday();
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_active", (q) => q.eq("removedAt", undefined))
      .order("desc")
      .take(PUBLIC_SCAN_LIMIT);

    const available: ReturnType<typeof toPublicTool>[] = [];
    for (const tool of tools) {
      if (available.length === PUBLIC_LIST_LIMIT) break;
      if ((await statusOf(ctx, tool._id, today)).status === "available") {
        available.push(toPublicTool(tool));
      }
    }
    return available;
  },
});

/** The board: every listed tool with its status, newest first, optionally one category. */
export const list = query({
  args: {
    day: clientDay,
    category: v.optional(category),
    paginationOpts: paginationOptsValidator,
  },
  returns: paginationResultValidator(boardTool),
  handler: async (ctx, args) => {
    const viewer = await requireUser(ctx);
    const today = communityToday();
    const filter = args.category;
    const page = await (filter
      ? ctx.db
          .query("tools")
          .withIndex("by_active_category", (q) => q.eq("removedAt", undefined).eq("category", filter))
      : ctx.db.query("tools").withIndex("by_active", (q) => q.eq("removedAt", undefined))
    )
      .order("desc")
      .paginate(args.paginationOpts);

    return { ...page, page: await toBoardTools(ctx, page.page, viewer, today) };
  },
});

/** The caller's own listed tools, for "My listings". */
export const listMine = query({
  args: { day: clientDay },
  returns: v.array(boardTool),
  handler: async (ctx) => {
    const viewer = await requireUser(ctx);
    const tools = await ctx.db
      .query("tools")
      .withIndex("by_owner", (q) => q.eq("ownerId", viewer._id).eq("removedAt", undefined))
      .order("desc")
      .take(MY_LISTINGS_LIMIT);
    return toBoardTools(ctx, tools, viewer, communityToday());
  },
});

/** Lists a tool owned by the caller. */
export const create = mutation({
  args: toolFields,
  returns: v.id("tools"),
  handler: async (ctx, args) => {
    const user = await requireUser(ctx);
    return await ctx.db.insert("tools", {
      ownerId: user._id,
      category: args.category,
      condition: args.condition,
      ...cleanToolFields(args),
    });
  },
});

/** Edits a tool. Only its owner may, admins included (see the permission table). */
export const update = mutation({
  args: { toolId: v.id("tools"), ...toolFields },
  returns: v.null(),
  handler: async (ctx, { toolId, ...args }) => {
    const user = await requireUser(ctx);
    const tool = await getListedTool(ctx, toolId);
    if (tool.ownerId !== user._id) fail("FORBIDDEN");
    await ctx.db.patch("tools", tool._id, {
      category: args.category,
      condition: args.condition,
      ...cleanToolFields(args),
    });
    return null;
  },
});

/**
 * Removes a tool from the board. Its owner may, and so may any admin. The row
 * stays, with removedAt set, so loan history survives. Its pending requests
 * are declined, each with its own event.
 */
export const remove = mutation({
  args: { toolId: v.id("tools") },
  returns: v.null(),
  handler: async (ctx, { toolId }) => {
    const user = await requireUser(ctx);
    const tool = await getListedTool(ctx, toolId);
    if (tool.ownerId !== user._id && user.role !== "admin") fail("FORBIDDEN");
    await ctx.db.patch("tools", tool._id, { removedAt: Date.now() });
    // Nobody can borrow it now. An approved loan continues until it is returned.
    await declinePendingRequests(ctx, tool._id);
    return null;
  },
});
