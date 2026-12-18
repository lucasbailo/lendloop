import { describe, expect, test } from "vitest";
import { toolStatus } from "./availability";
import { addDays, todayIn } from "./today";

describe("todayIn", () => {
  // 2026-01-10 02:30 UTC is still Jan 9 in São Paulo (UTC-3).
  const lateEvening = Date.UTC(2026, 0, 10, 2, 30);

  test("uses the community's calendar day, not UTC's", () => {
    expect(todayIn("America/Sao_Paulo", lateEvening)).toBe("2026-01-09");
    expect(todayIn("UTC", lateEvening)).toBe("2026-01-10");
  });

  test("turns over exactly at local midnight", () => {
    const midnight = Date.UTC(2026, 0, 10, 3, 0); // 00:00 in São Paulo
    expect(todayIn("America/Sao_Paulo", midnight - 1)).toBe("2026-01-09");
    expect(todayIn("America/Sao_Paulo", midnight)).toBe("2026-01-10");
  });

  test("rejects an unknown time zone", () => {
    expect(() => todayIn("Mars/Olympus", lateEvening)).toThrow();
  });
});

describe("addDays", () => {
  test("crosses month and year boundaries", () => {
    expect(addDays("2026-01-31", 1)).toBe("2026-02-01");
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
  });
});

describe("toolStatus", () => {
  const today = "2026-01-10";

  test("is available with no approved loans", () => {
    expect(toolStatus([], today)).toEqual({ status: "available" });
  });

  test("is available when the only approved loan starts later", () => {
    expect(toolStatus([{ startDate: "2026-01-11", endDate: "2026-01-12" }], today)).toEqual({
      status: "available",
    });
  });

  test("is on loan from the first day to the last day, inclusive", () => {
    for (const [startDate, endDate] of [
      ["2026-01-10", "2026-01-12"],
      ["2026-01-08", "2026-01-10"],
    ]) {
      expect(toolStatus([{ startDate, endDate }], today)).toEqual({
        status: "on_loan",
        returnDate: endDate,
      });
    }
  });

  test("is overdue the day after the end date", () => {
    expect(toolStatus([{ startDate: "2026-01-05", endDate: "2026-01-09" }], today)).toEqual({
      status: "overdue",
      returnDate: "2026-01-09",
    });
  });

  test("overdue wins over a loan that covers today, and reports the oldest end date", () => {
    expect(
      toolStatus(
        [
          { startDate: "2026-01-10", endDate: "2026-01-11" },
          { startDate: "2026-01-06", endDate: "2026-01-08" },
          { startDate: "2026-01-01", endDate: "2026-01-03" },
        ],
        today,
      ),
    ).toEqual({ status: "overdue", returnDate: "2026-01-03" });
  });
});
