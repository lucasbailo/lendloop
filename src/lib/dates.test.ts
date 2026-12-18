import { describe, expect, test } from "vitest";
import {
  daysBetween,
  describeDue,
  describeLoanTiming,
  formatDate,
  formatDateRange,
  fromLocalDate,
  lengthInDays,
  toLocalDate,
} from "./dates";

describe("formatDate", () => {
  test("shows month and day", () => {
    expect(formatDate("2026-01-10")).toBe("Jan 10");
  });

  test("adds the year only when it differs from the current one", () => {
    expect(formatDate("2026-01-10", 2026)).toBe("Jan 10");
    expect(formatDate("2027-01-10", 2026)).toBe("Jan 10, 2027");
  });

  test("rejects anything that is not YYYY-MM-DD", () => {
    expect(() => formatDate("2026-1-10")).toThrow();
    expect(() => formatDate("2026-01-10T00:00:00Z")).toThrow();
  });
});

describe("formatDateRange", () => {
  test("shares the month inside one month", () => {
    expect(formatDateRange("2026-01-10", "2026-01-12")).toBe("Jan 10 – 12");
  });

  test("names both months across a month boundary", () => {
    expect(formatDateRange("2026-01-30", "2026-02-02")).toBe("Jan 30 – Feb 2");
  });

  test("names both years across a year boundary", () => {
    expect(formatDateRange("2026-12-30", "2027-01-02")).toBe(
      "Dec 30, 2026 – Jan 2, 2027",
    );
  });

  test("shows one date for a one-day loan", () => {
    expect(formatDateRange("2026-01-10", "2026-01-10")).toBe("Jan 10");
  });
});

describe("daysBetween", () => {
  test("counts calendar days, including across a DST change", () => {
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
    expect(daysBetween("2026-11-01", "2026-10-31")).toBe(-1);
  });
});

describe("describeDue", () => {
  const today = "2026-01-10";

  test.each([
    ["2026-01-10", "Due today"],
    ["2026-01-11", "Due tomorrow"],
    ["2026-01-13", "Due in 3 days"],
    ["2026-01-09", "1 day overdue"],
    ["2026-01-08", "2 days overdue"],
  ])("end date %s reads %s", (endDate, expected) => {
    expect(describeDue(endDate, today)).toBe(expected);
  });
});

describe("local date conversion", () => {
  test("round-trips a calendar day without shifting it", () => {
    expect(fromLocalDate(toLocalDate("2026-03-08"))).toBe("2026-03-08");
    expect(toLocalDate("2026-01-10").getDate()).toBe(10);
  });

  test("lengthInDays counts both ends", () => {
    expect(lengthInDays("2026-01-10", "2026-01-10")).toBe(1);
    expect(lengthInDays("2026-01-30", "2026-02-02")).toBe(4);
  });
});

describe("describeLoanTiming", () => {
  const today = "2026-01-10";
  const loan = (status: string, startDate: string, endDate: string) => ({ status, startDate, endDate });

  test.each([
    [loan("pending", "2026-01-13", "2026-01-14"), "Starts in 3 days"],
    [loan("pending", "2026-01-10", "2026-01-11"), "Starts today"],
    [loan("pending", "2026-01-09", "2026-01-11"), "Start date has passed"],
    [loan("approved", "2026-01-11", "2026-01-12"), "Starts tomorrow"],
    [loan("approved", "2026-01-08", "2026-01-11"), "Due tomorrow"],
    [loan("overdue", "2026-01-05", "2026-01-08"), "2 days overdue"],
    [loan("returned", "2026-01-05", "2026-01-08"), null],
    [loan("declined", "2026-01-12", "2026-01-13"), null],
  ])("%o reads %s", (input, expected) => {
    expect(describeLoanTiming(input, today)).toBe(expected);
  });
});
