import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { ana, bruno, carla, expectCode, setup, signIn } from "./test.setup";

// Noon on 2026-01-10 in São Paulo (COMMUNITY_TIMEZONE in vitest.config.mts).
const TODAY = "2026-01-10";
const day = TODAY;
const page = { numItems: 20, cursor: null };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-10T15:00:00Z"));
});
afterEach(() => vi.useRealTimers());

const drill = {
  name: "Cordless drill",
  category: "power_tools",
  condition: "good",
  description: "Two batteries and a charger.",
} as const;

async function world() {
  const t = setup();
  const owner = await signIn(t, ana);
  const neighbor = await signIn(t, bruno);
  const admin = await signIn(t, carla, "admin");
  const toolId = await owner.as.mutation(api.tools.create, drill);
  return { t, owner, neighbor, admin, toolId };
}

function addLoan(
  t: ReturnType<typeof setup>,
  toolId: Id<"tools">,
  ownerId: Id<"users">,
  borrowerId: Id<"users">,
  loan: { startDate: string; endDate: string; status: "pending" | "approved" | "returned" },
) {
  return t.run((ctx) => ctx.db.insert("loans", { toolId, ownerId, borrowerId, ...loan }));
}

const getTool = (t: ReturnType<typeof setup>, toolId: Id<"tools">) =>
  t.run((ctx) => ctx.db.get("tools", toolId));

describe("tools.listPublic", () => {
  test("a visitor may call it and gets exactly name and category", async () => {
    const { t } = await world();
    const tools = await t.query(api.tools.listPublic, { day });
    expect(tools).toEqual([{ name: "Cordless drill", category: "power_tools" }]);
    expect(Object.keys(tools[0]).sort()).toEqual(["category", "name"]);
  });

  test("leaves out tools that are on loan, overdue, or removed", async () => {
    const { t, owner, neighbor, toolId } = await world();
    const ladder = await owner.as.mutation(api.tools.create, { ...drill, name: "Ladder", category: "ladders" });
    const tent = await owner.as.mutation(api.tools.create, { ...drill, name: "Tent", category: "camping" });
    const shovel = await owner.as.mutation(api.tools.create, { ...drill, name: "Shovel", category: "garden" });
    await addLoan(t, ladder, owner.userId, neighbor.userId, { startDate: "2026-01-09", endDate: "2026-01-11", status: "approved" });
    await addLoan(t, tent, owner.userId, neighbor.userId, { startDate: "2026-01-05", endDate: "2026-01-09", status: "approved" });
    await owner.as.mutation(api.tools.remove, { toolId: shovel });
    // A pending request or a returned loan does not take a tool off the board.
    await addLoan(t, toolId, owner.userId, neighbor.userId, { startDate: TODAY, endDate: TODAY, status: "pending" });

    const names = (await t.query(api.tools.listPublic, { day })).map((tool) => tool.name);
    expect(names).toEqual(["Cordless drill"]);
  });
});

describe("tools.list", () => {
  test("refuses a visitor", async () => {
    const { t } = await world();
    await expectCode(t.query(api.tools.list, { day, paginationOpts: page }), "UNAUTHENTICATED");
  });

  test("shows status, return date, and the owner's public details only", async () => {
    const { t, owner, neighbor, toolId } = await world();
    await addLoan(t, toolId, owner.userId, neighbor.userId, { startDate: "2026-01-09", endDate: "2026-01-12", status: "approved" });

    const { page: tools } = await neighbor.as.query(api.tools.list, { day, paginationOpts: page });
    expect(tools).toEqual([
      {
        _id: toolId,
        ...drill,
        owner: { displayName: "Ana Souza", trustedLender: false },
        isOwn: false,
        status: "on_loan",
        returnDate: "2026-01-12",
      },
    ]);
    expect(JSON.stringify(tools)).not.toContain("ana@example.com");
  });

  test("marks overdue tools", async () => {
    const { t, owner, neighbor, toolId } = await world();
    await addLoan(t, toolId, owner.userId, neighbor.userId, { startDate: "2026-01-01", endDate: "2026-01-08", status: "approved" });
    const { page: tools } = await owner.as.query(api.tools.list, { day, paginationOpts: page });
    expect(tools[0]).toMatchObject({ status: "overdue", returnDate: "2026-01-08", isOwn: true });
  });

  test("filters by category and leaves out removed tools", async () => {
    const { owner, neighbor } = await world();
    await owner.as.mutation(api.tools.create, { ...drill, name: "Ladder", category: "ladders" });
    const oldLadder = await owner.as.mutation(api.tools.create, { ...drill, name: "Old ladder", category: "ladders" });
    await owner.as.mutation(api.tools.remove, { toolId: oldLadder });

    const ladders = await neighbor.as.query(api.tools.list, { day, category: "ladders", paginationOpts: page });
    expect(ladders.page.map((tool) => tool.name)).toEqual(["Ladder"]);
    const all = await neighbor.as.query(api.tools.list, { day, paginationOpts: page });
    expect(all.page.map((tool) => tool.name)).toEqual(["Ladder", "Cordless drill"]);
  });

  test("uses the community's day: a loan ending yesterday is overdue right after local midnight", async () => {
    const { t, owner, neighbor, toolId } = await world();
    await addLoan(t, toolId, owner.userId, neighbor.userId, { startDate: "2026-01-08", endDate: "2026-01-10", status: "approved" });

    vi.setSystemTime(new Date("2026-01-11T02:59:59Z")); // 23:59:59 on Jan 10 in São Paulo
    expect((await owner.as.query(api.tools.list, { day, paginationOpts: page })).page[0].status).toBe("on_loan");

    vi.setSystemTime(new Date("2026-01-11T03:00:00Z")); // 00:00 on Jan 11
    expect((await owner.as.query(api.tools.list, { day, paginationOpts: page })).page[0].status).toBe("overdue");
  });
});

describe("tools.listMine", () => {
  test("returns only the caller's listed tools", async () => {
    const { owner, neighbor } = await world();
    await neighbor.as.mutation(api.tools.create, { ...drill, name: "Bruno's saw" });
    const mine = await owner.as.query(api.tools.listMine, { day });
    expect(mine.map((tool) => tool.name)).toEqual(["Cordless drill"]);
  });

  test("refuses a visitor", async () => {
    const { t } = await world();
    await expectCode(t.query(api.tools.listMine, { day }), "UNAUTHENTICATED");
  });
});

describe("tools.create", () => {
  test("lists a tool owned by the caller, with trimmed text", async () => {
    const t = setup();
    const owner = await signIn(t, ana);
    const toolId = await owner.as.mutation(api.tools.create, { ...drill, name: "  Drill  ", description: " Works. " });
    expect(await getTool(t, toolId)).toMatchObject({ ownerId: owner.userId, name: "Drill", description: "Works." });
  });

  test("refuses a visitor and writes nothing", async () => {
    const t = setup();
    await expectCode(t.mutation(api.tools.create, drill), "UNAUTHENTICATED");
    expect(await t.run(async (ctx) => (await ctx.db.query("tools").collect()).length)).toBe(0);
  });

  test.each([
    ["an empty name", { name: "   " }, "name"],
    ["a name over 60 characters", { name: "x".repeat(61) }, "name"],
    ["a description over 500 characters", { description: "x".repeat(501) }, "description"],
  ])("refuses %s and writes nothing", async (_, change, field) => {
    const t = setup();
    const owner = await signIn(t, ana);
    await expect(owner.as.mutation(api.tools.create, { ...drill, ...change })).rejects.toMatchObject({
      data: { code: "INVALID_INPUT", field },
    });
    expect(await t.run(async (ctx) => (await ctx.db.query("tools").collect()).length)).toBe(0);
  });

  test("accepts a name of exactly 60 characters", async () => {
    const t = setup();
    const owner = await signIn(t, ana);
    await owner.as.mutation(api.tools.create, { ...drill, name: "x".repeat(60) });
  });
});

describe("tools.update", () => {
  const edit = { ...drill, name: "Hammer drill", condition: "fair" } as const;

  test("the owner may edit", async () => {
    const { t, owner, toolId } = await world();
    await owner.as.mutation(api.tools.update, { toolId, ...edit });
    expect(await getTool(t, toolId)).toMatchObject({ name: "Hammer drill", condition: "fair" });
  });

  test.each([
    ["a visitor", "visitor", "UNAUTHENTICATED"],
    ["another user", "neighbor", "FORBIDDEN"],
    ["an admin who is not the owner", "admin", "FORBIDDEN"],
  ] as const)("refuses %s and changes nothing", async (_, who, code) => {
    const w = await world();
    const caller = who === "visitor" ? w.t : w[who].as;
    const before = await getTool(w.t, w.toolId);
    await expectCode(caller.mutation(api.tools.update, { toolId: w.toolId, ...edit }), code);
    expect(await getTool(w.t, w.toolId)).toEqual(before);
  });

  test("refuses a removed tool", async () => {
    const { owner, toolId } = await world();
    await owner.as.mutation(api.tools.remove, { toolId });
    await expectCode(owner.as.mutation(api.tools.update, { toolId, ...edit }), "NOT_FOUND");
  });

  test("refuses invalid text and changes nothing", async () => {
    const { t, owner, toolId } = await world();
    const before = await getTool(t, toolId);
    await expectCode(owner.as.mutation(api.tools.update, { toolId, ...edit, name: "" }), "INVALID_INPUT");
    expect(await getTool(t, toolId)).toEqual(before);
  });
});

describe("tools.remove", () => {
  test("the owner may remove, and the row stays with removedAt set", async () => {
    const { t, owner, toolId } = await world();
    const before = Date.now();
    await owner.as.mutation(api.tools.remove, { toolId });
    expect((await getTool(t, toolId))?.removedAt).toBeGreaterThanOrEqual(before);
  });

  test("an admin may remove anyone's tool", async () => {
    const { t, admin, toolId } = await world();
    await admin.as.mutation(api.tools.remove, { toolId });
    expect((await getTool(t, toolId))?.removedAt).toBeDefined();
  });

  test.each([
    ["a visitor", "visitor", "UNAUTHENTICATED"],
    ["another user", "neighbor", "FORBIDDEN"],
  ] as const)("refuses %s and changes nothing", async (_, who, code) => {
    const w = await world();
    const caller = who === "visitor" ? w.t : w[who].as;
    await expectCode(caller.mutation(api.tools.remove, { toolId: w.toolId }), code);
    expect((await getTool(w.t, w.toolId))?.removedAt).toBeUndefined();
  });

  test("refuses a tool that is already removed", async () => {
    const { owner, toolId } = await world();
    await owner.as.mutation(api.tools.remove, { toolId });
    await expectCode(owner.as.mutation(api.tools.remove, { toolId }), "NOT_FOUND");
  });
});
