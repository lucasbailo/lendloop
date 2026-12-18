import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import { bruno, setup, signIn } from "./test.setup";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-10T15:00:00Z"));
});
afterEach(() => vi.useRealTimers());

test("seeds neighbors, tools in every category, and every board state, once", async () => {
  const t = setup();
  const first = await t.mutation(internal.seed.demo, {});
  expect(first).toEqual({ created: true, users: 5, tools: 18, loans: 5 });
  expect(await t.mutation(internal.seed.demo, {})).toMatchObject({ created: false });

  const viewer = await signIn(t, bruno);
  const { page } = await viewer.as.query(api.tools.list, {
    day: "2026-01-10",
    paginationOpts: { numItems: 50, cursor: null },
  });
  expect(page).toHaveLength(18);
  expect(new Set(page.map((tool) => tool.category)).size).toBe(8);
  expect(new Set(page.map((tool) => tool.status))).toEqual(new Set(["available", "on_loan", "overdue"]));
});

test("is not part of the public API", () => {
  expect("seed" in api).toBe(false);
});

test("forUser gives a signed-in account requests to answer and an overdue loan", async () => {
  const t = setup();
  await t.mutation(internal.seed.demo, {});
  const viewer = await signIn(t, bruno);
  await t.mutation(internal.seed.forUser, { email: "bruno@example.com" });

  const paging = { day: "2026-01-10", paginationOpts: { numItems: 20, cursor: null } };
  const incoming = await viewer.as.query(api.loans.listAsOwner, paging);
  expect(incoming.page.map((loan) => loan.status).sort()).toEqual(["approved", "pending", "pending"]);
  const mine = await viewer.as.query(api.loans.listAsBorrower, paging);
  expect(mine.page.map((loan) => loan.status)).toEqual(["overdue"]);
});
