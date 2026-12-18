import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { recordLoanEvent } from "./lib/events";
import type { LoanStatus } from "./lib/loanRules";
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

const dates = (startDate: string, endDate: string) => ({ startDate, endDate });

/** Ana owns a drill; Bruno borrows; Dana is a stranger; Carla is an admin. */
async function world() {
  const t = setup();
  const owner = await signIn(t, ana);
  const borrower = await signIn(t, bruno);
  const stranger = await signIn(t, {
    tokenIdentifier: "https://clerk.test|user_dana",
    subject: "user_dana",
    name: "Dana",
    email: "dana@example.com",
  });
  const admin = await signIn(t, carla, "admin");
  const toolId = await owner.as.mutation(api.tools.create, {
    name: "Cordless drill",
    category: "power_tools",
    condition: "good",
    description: "",
  });
  return { t, owner, borrower, stranger, admin, toolId };
}

type World = Awaited<ReturnType<typeof world>>;

/** Inserts a loan directly, as a fixture, with no event. */
function addLoan(w: World, status: LoanStatus, range = dates("2026-01-12", "2026-01-14")) {
  return w.t.run((ctx) =>
    ctx.db.insert("loans", { toolId: w.toolId, ownerId: w.owner.userId, borrowerId: w.borrower.userId, status, ...range }),
  );
}

/** Everything a refused call must leave untouched. */
const snapshot = (w: World) =>
  w.t.run(async (ctx) => ({
    loans: await ctx.db.query("loans").collect(),
    events: await ctx.db.query("automationEvents").collect(),
    tools: await ctx.db.query("tools").collect(),
  }));

const loanStatus = (w: World, loanId: Id<"loans">) => w.t.run(async (ctx) => (await ctx.db.get("loans", loanId))?.status);

const events = (w: World) =>
  w.t.run(async (ctx) => (await ctx.db.query("automationEvents").collect()).map((e) => [e.type, e.status, e.key]));

describe("loans.request", () => {
  test("creates a pending loan and queues loan.requested in the same transaction", async () => {
    const w = await world();
    const loanId = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, ...dates("2026-01-10", "2026-01-12") });
    expect(await loanStatus(w, loanId)).toBe("pending");
    expect(await events(w)).toEqual([["loan.requested", "queued", `loan:${loanId}:pending`]]);
  });

  test.each([
    ["the start is in the past", dates("2026-01-09", "2026-01-11"), "startDate"],
    ["the end is before the start", dates("2026-01-12", "2026-01-11"), "endDate"],
    ["it is longer than 30 days", dates("2026-01-10", "2026-02-09"), "endDate"],
    ["a date is malformed", dates("2026-01-1", "2026-01-12"), "startDate"],
  ])("refuses when %s, and writes nothing", async (_, range, field) => {
    const w = await world();
    const before = await snapshot(w);
    await expect(w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, ...range })).rejects.toMatchObject({
      data: { code: "INVALID_INPUT", field },
    });
    expect(await snapshot(w)).toEqual(before);
  });

  test("refuses dates that overlap an approved loan", async () => {
    const w = await world();
    await addLoan(w, "approved", dates("2026-01-12", "2026-01-14"));
    const before = await snapshot(w);
    await expectCode(
      w.stranger.as.mutation(api.loans.request, { toolId: w.toolId, ...dates("2026-01-14", "2026-01-15") }),
      "DATES_UNAVAILABLE",
    );
    expect(await snapshot(w)).toEqual(before);
    // The day after the approved loan ends is free.
    await w.stranger.as.mutation(api.loans.request, { toolId: w.toolId, ...dates("2026-01-15", "2026-01-16") });
  });

  test.each([
    ["a visitor", "visitor", "UNAUTHENTICATED"],
    ["the owner, for their own tool", "owner", "FORBIDDEN"],
  ] as const)("refuses %s, and writes nothing", async (_, who, code) => {
    const w = await world();
    const caller = who === "visitor" ? w.t : w[who].as;
    const before = await snapshot(w);
    await expectCode(caller.mutation(api.loans.request, { toolId: w.toolId, ...dates(TODAY, TODAY) }), code);
    expect(await snapshot(w)).toEqual(before);
  });

  test("refuses a removed tool", async () => {
    const w = await world();
    await w.owner.as.mutation(api.tools.remove, { toolId: w.toolId });
    await expectCode(w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, ...dates(TODAY, TODAY) }), "NOT_FOUND");
  });

  test("uses the community's day at the edge of midnight", async () => {
    const w = await world();
    vi.setSystemTime(new Date("2026-01-11T02:59:59Z")); // 23:59:59 on Jan 10 in São Paulo
    await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, ...dates("2026-01-10", "2026-01-10") });
    vi.setSystemTime(new Date("2026-01-11T03:00:00Z")); // 00:00 on Jan 11
    await expectCode(
      w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, ...dates("2026-01-10", "2026-01-10") }),
      "INVALID_INPUT",
    );
  });
});

describe("the state diagram", () => {
  const ACTIONS = [
    { action: "approve", role: "owner", from: "pending", to: "approved", event: "loan.approved" },
    { action: "decline", role: "owner", from: "pending", to: "declined", event: "loan.declined" },
    { action: "cancel", role: "borrower", from: "pending", to: "cancelled", event: "loan.cancelled" },
    { action: "markReturned", role: "owner", from: "approved", to: "returned", event: "loan.returned" },
  ] as const;
  const STATUSES: LoanStatus[] = ["pending", "approved", "declined", "cancelled", "returned"];

  test.each(ACTIONS)("$action moves $from to $to and queues $event", async ({ action, role, from, to, event }) => {
    const w = await world();
    const loanId = await addLoan(w, from);
    await w[role].as.mutation(api.loans[action], { loanId });
    expect(await loanStatus(w, loanId)).toBe(to);
    expect(await events(w)).toEqual([[event, "queued", `loan:${loanId}:${to}`]]);
  });

  const invalid = ACTIONS.flatMap((a) => STATUSES.filter((s) => s !== a.from).map((status) => ({ ...a, status })));

  test.each(invalid)("$action refuses a $status loan and changes nothing", async ({ action, role, status }) => {
    const w = await world();
    const loanId = await addLoan(w, status);
    const before = await snapshot(w);
    await expectCode(w[role].as.mutation(api.loans[action], { loanId }), "INVALID_STATE");
    expect(await snapshot(w)).toEqual(before);
  });
});

describe("who may act on a loan", () => {
  // [action, starting status, caller, expected refusal]
  const REFUSALS = [
    ["approve", "pending", "borrower", "FORBIDDEN"],
    ["approve", "pending", "admin", "FORBIDDEN"],
    ["approve", "pending", "stranger", "NOT_FOUND"],
    ["approve", "pending", "visitor", "UNAUTHENTICATED"],
    ["decline", "pending", "borrower", "FORBIDDEN"],
    ["decline", "pending", "admin", "FORBIDDEN"],
    ["decline", "pending", "stranger", "NOT_FOUND"],
    ["cancel", "pending", "owner", "FORBIDDEN"],
    ["cancel", "pending", "admin", "FORBIDDEN"],
    ["cancel", "pending", "stranger", "NOT_FOUND"],
    ["cancel", "pending", "visitor", "UNAUTHENTICATED"],
    ["markReturned", "approved", "borrower", "FORBIDDEN"],
    ["markReturned", "approved", "admin", "FORBIDDEN"],
    ["markReturned", "approved", "stranger", "NOT_FOUND"],
  ] as const;

  test.each(REFUSALS)("%s on a %s loan refuses the %s with %s, and changes nothing", async (action, status, who, code) => {
    const w = await world();
    const loanId = await addLoan(w, status);
    const before = await snapshot(w);
    const caller = who === "visitor" ? w.t : w[who].as;
    await expectCode(caller.mutation(api.loans[action], { loanId }), code);
    expect(await snapshot(w)).toEqual(before);
  });
});

describe("loans.approve", () => {
  test("declines overlapping pending requests, each with its own event, and leaves others", async () => {
    const w = await world();
    const chosen = await addLoan(w, "pending", dates("2026-01-12", "2026-01-14"));
    const overlapping = await addLoan(w, "pending", dates("2026-01-14", "2026-01-16"));
    const alsoOverlapping = await addLoan(w, "pending", dates("2026-01-11", "2026-01-12"));
    const later = await addLoan(w, "pending", dates("2026-01-15", "2026-01-17"));

    await w.owner.as.mutation(api.loans.approve, { loanId: chosen });

    expect(await loanStatus(w, chosen)).toBe("approved");
    expect(await loanStatus(w, overlapping)).toBe("declined");
    expect(await loanStatus(w, alsoOverlapping)).toBe("declined");
    // It overlaps the declined request, not the approved one.
    expect(await loanStatus(w, later)).toBe("pending");
    expect((await events(w)).map(([type, , key]) => `${type} ${key}`).sort()).toEqual(
      [
        `loan.approved loan:${chosen}:approved`,
        `loan.declined loan:${overlapping}:declined`,
        `loan.declined loan:${alsoOverlapping}:declined`,
      ].sort(),
    );
  });

  test("refuses dates that overlap an approved loan", async () => {
    const w = await world();
    await addLoan(w, "approved", dates("2026-01-13", "2026-01-15"));
    const loanId = await addLoan(w, "pending", dates("2026-01-15", "2026-01-16"));
    const before = await snapshot(w);
    await expectCode(w.owner.as.mutation(api.loans.approve, { loanId }), "DATES_UNAVAILABLE");
    expect(await snapshot(w)).toEqual(before);
  });

  test("refuses while the tool has an overdue loan, even for other dates", async () => {
    const w = await world();
    await addLoan(w, "approved", dates("2026-01-05", "2026-01-09"));
    const loanId = await addLoan(w, "pending", dates("2026-01-20", "2026-01-21"));
    const before = await snapshot(w);
    await expectCode(w.owner.as.mutation(api.loans.approve, { loanId }), "TOOL_OVERDUE");
    expect(await snapshot(w)).toEqual(before);
  });

  test("refuses a request whose start date has passed", async () => {
    const w = await world();
    const loanId = await addLoan(w, "pending", dates("2026-01-09", "2026-01-11"));
    await expectCode(w.owner.as.mutation(api.loans.approve, { loanId }), "REQUEST_EXPIRED");
    expect(await loanStatus(w, loanId)).toBe("pending");
  });

  test("two approvals of overlapping requests cannot both succeed", async () => {
    const w = await world();
    const first = await addLoan(w, "pending", dates("2026-01-12", "2026-01-14"));
    const second = await addLoan(w, "pending", dates("2026-01-13", "2026-01-15"));

    const results = await Promise.allSettled([
      w.owner.as.mutation(api.loans.approve, { loanId: first }),
      w.owner.as.mutation(api.loans.approve, { loanId: second }),
    ]);

    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const statuses = [await loanStatus(w, first), await loanStatus(w, second)].sort();
    expect(statuses).toEqual(["approved", "declined"]);
  });
});

describe("tools.remove", () => {
  test("declines pending requests with events, and an approved loan continues", async () => {
    const w = await world();
    const pending = await addLoan(w, "pending", dates("2026-01-20", "2026-01-21"));
    const approved = await addLoan(w, "approved", dates("2026-01-10", "2026-01-12"));
    await w.owner.as.mutation(api.tools.remove, { toolId: w.toolId });
    expect(await loanStatus(w, pending)).toBe("declined");
    expect(await loanStatus(w, approved)).toBe("approved");
    expect(await events(w)).toEqual([["loan.declined", "queued", `loan:${pending}:declined`]]);
  });
});

describe("recordLoanEvent", () => {
  test("saves one event per key, however often it runs", async () => {
    const w = await world();
    const loanId = await addLoan(w, "approved");
    await w.t.run(async (ctx) => {
      const loan = (await ctx.db.get("loans", loanId))!;
      await recordLoanEvent(ctx, loan);
      await recordLoanEvent(ctx, loan);
    });
    expect(await events(w)).toHaveLength(1);
  });
});

describe("loan lists", () => {
  test("each side sees the other person's display name and a computed overdue status, never an email", async () => {
    const w = await world();
    await addLoan(w, "approved", dates("2026-01-05", "2026-01-08"));

    const mine = await w.borrower.as.query(api.loans.listAsBorrower, { day, paginationOpts: page });
    expect(mine.page).toEqual([
      expect.objectContaining({
        tool: expect.objectContaining({ name: "Cordless drill", removed: false }),
        otherPerson: { displayName: "Ana Souza", trustedLender: false },
        status: "overdue",
      }),
    ]);
    const incoming = await w.owner.as.query(api.loans.listAsOwner, { day, paginationOpts: page });
    expect(incoming.page[0].otherPerson.displayName).toBe("Bruno");
    expect(JSON.stringify([mine, incoming])).not.toMatch(/@example\.com/);
  });

  test("show only the caller's own loans", async () => {
    const w = await world();
    await addLoan(w, "pending");
    expect((await w.stranger.as.query(api.loans.listAsBorrower, { day, paginationOpts: page })).page).toEqual([]);
    expect((await w.stranger.as.query(api.loans.listAsOwner, { day, paginationOpts: page })).page).toEqual([]);
  });

  test("refuse a visitor", async () => {
    const w = await world();
    await expectCode(w.t.query(api.loans.listAsBorrower, { day, paginationOpts: page }), "UNAUTHENTICATED");
    await expectCode(w.t.query(api.loans.listAsOwner, { day, paginationOpts: page }), "UNAUTHENTICATED");
  });
});

describe("loans.takenDates", () => {
  test("returns approved ranges only, without who borrows", async () => {
    const w = await world();
    await addLoan(w, "approved", dates("2026-01-20", "2026-01-22"));
    await addLoan(w, "approved", dates("2026-01-12", "2026-01-14"));
    await addLoan(w, "pending", dates("2026-01-15", "2026-01-16"));
    await addLoan(w, "returned", dates("2026-01-01", "2026-01-03"));
    expect(await w.stranger.as.query(api.loans.takenDates, { day, toolId: w.toolId })).toEqual([
      dates("2026-01-12", "2026-01-14"),
      dates("2026-01-20", "2026-01-22"),
    ]);
  });

  test("refuses a visitor", async () => {
    const w = await world();
    await expectCode(w.t.query(api.loans.takenDates, { day, toolId: w.toolId }), "UNAUTHENTICATED");
  });
});
