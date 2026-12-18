import { ConvexError } from "convex/values";
import { describe, expect, test } from "vitest";
import { messageFor } from "./errors";

const refusal = (code: string, message = code, field?: string) => new ConvexError({ code, message, field });

describe("messageFor", () => {
  test("explains each loan refusal in plain words", () => {
    expect(messageFor(refusal("DATES_UNAVAILABLE"))).toBe("Those dates were just taken. Pick another range.");
    expect(messageFor(refusal("TOOL_OVERDUE"))).toMatch(/overdue loan/);
    expect(messageFor(refusal("REQUEST_EXPIRED"))).toMatch(/start date has passed/);
    expect(messageFor(refusal("UNAUTHENTICATED"))).toMatch(/Sign in again/);
  });

  test("uses the server's wording when it names the field or the current status", () => {
    expect(messageFor(refusal("INVALID_INPUT", "The start date can't be in the past.", "startDate"))).toBe(
      "The start date can't be in the past.",
    );
    expect(messageFor(refusal("INVALID_STATE", "This request is already cancelled."))).toBe(
      "This request is already cancelled.",
    );
  });

  test("falls back to the generic text when the server sent only the code", () => {
    expect(messageFor(refusal("INVALID_STATE"))).toMatch(/Someone acted on this request first/);
  });

  test("never shows an unexpected error's message", () => {
    expect(messageFor(new Error("Database at 10.0.0.3 refused connection"))).toBe(
      "Something went wrong on our side. Try again in a moment.",
    );
    expect(messageFor(refusal("SOMETHING_NEW"))).toBe("Something went wrong on our side. Try again in a moment.");
  });
});
