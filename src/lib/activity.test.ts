import { describe, expect, test } from "vitest";
import { describeActivity, timeAgo } from "./activity";

const now = Date.UTC(2026, 0, 10, 15, 0);
const ago = (ms: number) => now - ms;
const MIN = 60_000;

describe("timeAgo", () => {
  test.each([
    [20_000, "just now"],
    [1 * MIN, "1 minute ago"],
    [45 * MIN, "45 minutes ago"],
    [60 * MIN, "1 hour ago"],
    [5 * 60 * MIN, "5 hours ago"],
    [26 * 60 * MIN, "yesterday"],
    [3 * 24 * 60 * MIN, "3 days ago"],
  ])("%i ms ago reads %s", (ms, expected) => {
    expect(timeAgo(ago(ms), now)).toBe(expected);
  });

  test("never reads as the future when clocks disagree", () => {
    expect(timeAgo(now + 5000, now)).toBe("just now");
  });
});

describe("describeActivity", () => {
  test("says who was told, and when", () => {
    expect(describeActivity({ type: "loan.requested", status: "sent", at: ago(2 * 60 * MIN) }, now)).toBe(
      "Owner notified of the request 2 hours ago",
    );
    expect(describeActivity({ type: "loan.overdue", status: "sent", at: ago(3 * 24 * 60 * MIN) }, now)).toBe(
      "Reminder sent 3 days ago",
    );
  });

  test("covers notifications still on their way, and failed ones", () => {
    expect(describeActivity({ type: "loan.approved", status: "queued", at: now }, now)).toBe("Notification on its way");
    expect(describeActivity({ type: "loan.approved", status: "claimed", at: now }, now)).toBe("Notification on its way");
    expect(describeActivity({ type: "loan.approved", status: "failed", at: now }, now)).toMatch(/failed/);
    expect(describeActivity({ type: "loan.requested", status: "skipped", at: now }, now)).toBe(
      "Notification skipped: it was no longer true",
    );
    expect(describeActivity({ type: "loan.approved", status: "queued", at: now, waiting: true }, now)).toBe(
      "Notification waiting. An admin can send it.",
    );
  });
});
