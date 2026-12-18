import { describe, expect, test } from "vitest";
import { isOverdue, isValidDate, loanLength, overlaps, requestDateProblem } from "./loanRules";

const today = "2026-01-10";

describe("requestDateProblem", () => {
  test("accepts today through 30 days, inclusive", () => {
    expect(requestDateProblem("2026-01-10", "2026-01-10", today)).toBeNull();
    expect(requestDateProblem("2026-01-10", "2026-02-08", today)).toBeNull(); // 30 days
  });

  test.each([
    ["2026-01-09", "2026-01-12", "start_in_past"],
    ["2026-01-12", "2026-01-11", "end_before_start"],
    ["2026-01-10", "2026-02-09", "too_long"], // 31 days
    ["2026-1-12", "2026-01-13", "format"],
    ["2026-02-30", "2026-03-01", "format"],
  ])("refuses %s to %s: %s", (start, end, problem) => {
    expect(requestDateProblem(start, end, today)).toBe(problem);
  });
});

describe("dates", () => {
  test("isValidDate accepts only real calendar days", () => {
    expect(isValidDate("2028-02-29")).toBe(true);
    expect(isValidDate("2026-02-29")).toBe(false);
    expect(isValidDate("2026-13-01")).toBe(false);
  });

  test("loanLength counts both ends", () => {
    expect(loanLength("2026-01-10", "2026-01-10")).toBe(1);
    expect(loanLength("2026-01-30", "2026-02-02")).toBe(4);
  });
});

describe("overlaps", () => {
  const loan = { startDate: "2026-01-10", endDate: "2026-01-12" };

  test("shares a day at either edge", () => {
    expect(overlaps(loan, { startDate: "2026-01-12", endDate: "2026-01-14" })).toBe(true);
    expect(overlaps(loan, { startDate: "2026-01-08", endDate: "2026-01-10" })).toBe(true);
    expect(overlaps(loan, { startDate: "2026-01-11", endDate: "2026-01-11" })).toBe(true);
  });

  test("back-to-back ranges do not overlap", () => {
    expect(overlaps(loan, { startDate: "2026-01-13", endDate: "2026-01-14" })).toBe(false);
    expect(overlaps(loan, { startDate: "2026-01-08", endDate: "2026-01-09" })).toBe(false);
  });
});

describe("isOverdue", () => {
  test("is true only for an approved loan that ended before today", () => {
    expect(isOverdue({ status: "approved", endDate: "2026-01-09" }, today)).toBe(true);
    expect(isOverdue({ status: "approved", endDate: "2026-01-10" }, today)).toBe(false);
    expect(isOverdue({ status: "returned", endDate: "2026-01-01" }, today)).toBe(false);
    expect(isOverdue({ status: "pending", endDate: "2026-01-01" }, today)).toBe(false);
  });
});
