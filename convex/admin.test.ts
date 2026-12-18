import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { ana, bruno, carla, expectCode, setup, signIn } from "./test.setup";

const day = "2026-01-10";
const page = { numItems: 20, cursor: null };

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-10T15:00:00Z"));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** Ana lends a drill to Bruno; Carla is an admin. */
async function world() {
  const t = setup();
  const owner = await signIn(t, ana);
  const borrower = await signIn(t, bruno);
  const admin = await signIn(t, carla, "admin");
  const toolId = await owner.as.mutation(api.tools.create, {
    name: "Cordless drill",
    category: "power_tools",
    condition: "good",
    description: "",
  });
  const loanId = await t.run((ctx) =>
    ctx.db.insert("loans", {
      toolId,
      ownerId: owner.userId,
      borrowerId: borrower.userId,
      startDate: "2026-01-05",
      endDate: "2026-01-08",
      status: "approved",
    }),
  );
  return { t, owner, borrower, admin, toolId, loanId };
}

type World = Awaited<ReturnType<typeof world>>;

function addEvent(w: World, status: "queued" | "claimed" | "sent" | "failed", extra: { pendingAttempt?: number; claimedAt?: number } = {}) {
  return w.t.run((ctx) =>
    ctx.db.insert("automationEvents", {
      key: `loan:${w.loanId}:${status}-${Math.random()}`,
      type: "loan.approved",
      loanId: w.loanId,
      status,
      attempts: status === "queued" ? 0 : 6,
      lastError: status === "failed" ? "n8n unreachable (TypeError)" : undefined,
      updatedAt: Date.now(),
      ...extra,
    }),
  );
}

const snapshot = (w: World) =>
  w.t.run(async (ctx) => ({
    users: await ctx.db.query("users").collect(),
    events: await ctx.db.query("automationEvents").collect(),
  }));

describe("every admin function refuses anyone who is not an admin", () => {
  type Caller = Pick<World["t"], "query">;
  const calls = {
    listLoans: (as: Caller) => as.query(api.admin.listLoans, { day, paginationOpts: page }),
    listNeighbors: (as: Caller) => as.query(api.admin.listNeighbors, { paginationOpts: page }),
    listEventsNeedingAttention: (as: Caller) => as.query(api.admin.listEventsNeedingAttention, {}),
    listWorkflowErrors: (as: Caller) => as.query(api.admin.listWorkflowErrors, {}),
  };

  test.each(Object.keys(calls) as (keyof typeof calls)[])("%s", async (name) => {
    const w = await world();
    await expectCode(calls[name](w.t), "UNAUTHENTICATED");
    await expectCode(calls[name](w.owner.as), "FORBIDDEN");
  });

  test("setTrustedLender, and nothing changes", async () => {
    const w = await world();
    const before = await snapshot(w);
    await expectCode(w.t.mutation(api.admin.setTrustedLender, { userId: w.owner.userId, trusted: true }), "UNAUTHENTICATED");
    await expectCode(w.owner.as.mutation(api.admin.setTrustedLender, { userId: w.owner.userId, trusted: true }), "FORBIDDEN");
    expect(await snapshot(w)).toEqual(before);
  });

  test("retryEvent, and nothing changes", async () => {
    const w = await world();
    const eventId = await addEvent(w, "failed");
    const before = await snapshot(w);
    await expectCode(w.t.mutation(api.admin.retryEvent, { eventId }), "UNAUTHENTICATED");
    await expectCode(w.borrower.as.mutation(api.admin.retryEvent, { eventId }), "FORBIDDEN");
    expect(await snapshot(w)).toEqual(before);
  });
});

describe("admin.listLoans", () => {
  test("shows every loan with display names, a computed status, and its activity, never an email", async () => {
    const w = await world();
    await addEvent(w, "sent");
    const { page: loans } = await w.admin.as.query(api.admin.listLoans, { day, paginationOpts: page });
    expect(loans).toEqual([
      expect.objectContaining({
        tool: { name: "Cordless drill", category: "power_tools", removed: false },
        owner: "Ana Souza",
        borrower: "Bruno",
        status: "overdue",
        activity: [expect.objectContaining({ type: "loan.approved", status: "sent" })],
      }),
    ]);
    expect(JSON.stringify(loans)).not.toMatch(/@example\.com/);
  });
});

describe("Trusted Lender", () => {
  test("an admin sets and unsets it, and the badge follows on the lender's tools", async () => {
    const w = await world();
    const badge = async () =>
      (await w.borrower.as.query(api.tools.list, { day, paginationOpts: page })).page[0].owner.trustedLender;

    expect(await badge()).toBe(false);
    await w.admin.as.mutation(api.admin.setTrustedLender, { userId: w.owner.userId, trusted: true });
    expect(await badge()).toBe(true);
    await w.admin.as.mutation(api.admin.setTrustedLender, { userId: w.owner.userId, trusted: false });
    expect(await badge()).toBe(false);
  });

  test("listNeighbors shows names, roles, badges, and tool counts, never emails", async () => {
    const w = await world();
    const { page: people } = await w.admin.as.query(api.admin.listNeighbors, { paginationOpts: page });
    const ana = people.find((p) => p.displayName === "Ana Souza");
    expect(ana).toEqual({ _id: w.owner.userId, displayName: "Ana Souza", role: "user", trustedLender: false, listedTools: 1 });
    expect(JSON.stringify(people)).not.toMatch(/@example\.com/);
  });
});

describe("automation activity", () => {
  test("failed events and stuck queued ones need attention; delivering and sent ones do not", async () => {
    const w = await world();
    const failed = await addEvent(w, "failed");
    const stuck = await addEvent(w, "queued");
    await addEvent(w, "queued", { pendingAttempt: 1 });
    await addEvent(w, "claimed", { claimedAt: Date.now() - 60_000 });
    await addEvent(w, "sent");

    const events = await w.admin.as.query(api.admin.listEventsNeedingAttention, {});
    expect(events.map((e) => e._id).sort()).toEqual([failed, stuck].sort());
    expect(events.find((e) => e._id === failed)).toMatchObject({
      lastError: "n8n unreachable (TypeError)",
      loan: { tool: "Cordless drill", owner: "Ana Souza", borrower: "Bruno" },
    });
  });

  test("workflow errors are listed newest first", async () => {
    const w = await world();
    await w.t.run(async (ctx) => {
      await ctx.db.insert("workflowErrors", { workflow: "a", executionId: "1", message: "first" });
      await ctx.db.insert("workflowErrors", { workflow: "b", executionId: "2", message: "second" });
    });
    const errors = await w.admin.as.query(api.admin.listWorkflowErrors, {});
    expect(errors.map((e) => e.message)).toEqual(["second", "first"]);
  });

  test("each side of a loan sees its recent notifications", async () => {
    const w = await world();
    await addEvent(w, "sent");
    const mine = await w.borrower.as.query(api.loans.listAsBorrower, { day, paginationOpts: page });
    expect(mine.page[0].activity).toEqual([{ type: "loan.approved", status: "sent", at: expect.any(Number), waiting: false }]);
  });

  test("a queued notification nothing is delivering shows as waiting", async () => {
    const w = await world();
    await addEvent(w, "queued");
    const mine = await w.borrower.as.query(api.loans.listAsBorrower, { day, paginationOpts: page });
    expect(mine.page[0].activity[0]).toMatchObject({ status: "queued", waiting: true });
  });
});

describe("admin.retryEvent", () => {
  test("gives a failed event a fresh set of attempts and schedules one", async () => {
    const w = await world();
    const eventId = await addEvent(w, "failed");
    await w.admin.as.mutation(api.admin.retryEvent, { eventId });
    const event = await w.t.run((ctx) => ctx.db.get("automationEvents", eventId));
    expect(event).toMatchObject({ status: "queued", attempts: 1, pendingAttempt: 1 });
  });

  test("picks up a queued event that nothing is delivering", async () => {
    const w = await world();
    const eventId = await addEvent(w, "queued");
    await w.admin.as.mutation(api.admin.retryEvent, { eventId });
    expect(await w.t.run((ctx) => ctx.db.get("automationEvents", eventId))).toMatchObject({ pendingAttempt: 1 });
  });

  test("picks up a claim whose n8n run never completed (older than 15 minutes)", async () => {
    const w = await world();
    const eventId = await addEvent(w, "claimed", { claimedAt: Date.now() - 16 * 60_000 });
    expect((await w.admin.as.query(api.admin.listEventsNeedingAttention, {})).map((e) => e._id)).toContain(eventId);
    await w.admin.as.mutation(api.admin.retryEvent, { eventId });
    expect(await w.t.run((ctx) => ctx.db.get("automationEvents", eventId))).toMatchObject({ status: "queued", pendingAttempt: 1 });
  });

  test.each(["sent", "claimed"] as const)("refuses a %s event and changes nothing", async (status) => {
    const w = await world();
    const eventId = await addEvent(w, status, { claimedAt: Date.now() });
    const before = await snapshot(w);
    await expectCode(w.admin.as.mutation(api.admin.retryEvent, { eventId }), "INVALID_STATE");
    expect(await snapshot(w)).toEqual(before);
  });

  test("refuses while delivery is off, and changes nothing", async () => {
    vi.stubEnv("N8N_WEBHOOK_URL", "");
    const w = await world();
    const eventId: Id<"automationEvents"> = await addEvent(w, "failed");
    const before = await snapshot(w);
    await expectCode(w.admin.as.mutation(api.admin.retryEvent, { eventId }), "DELIVERY_OFF");
    expect(await snapshot(w)).toEqual(before);
  });
});

describe("admin.deliveryStatus", () => {
  test("says whether notifications are on, to admins only", async () => {
    const w = await world();
    expect(await w.admin.as.query(api.admin.deliveryStatus, {})).toEqual({ enabled: true });
    vi.stubEnv("N8N_WEBHOOK_URL", "");
    expect(await w.admin.as.query(api.admin.deliveryStatus, {})).toEqual({ enabled: false });
    await expectCode(w.owner.as.query(api.admin.deliveryStatus, {}), "FORBIDDEN");
  });
});
