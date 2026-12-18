import { describe, expect, test } from "vitest";
import { cleanText, stripDisguising } from "./text";

const name = { field: "name", min: 1, max: 60 };
const description = { field: "description", max: 500, multiline: true };

describe("cleanText", () => {
  test.each([
    ["a right-to-left override", "Drill\u202Eevil"],
    ["a zero-width space", "Dri\u200Bll"],
    ["a control character", "Drill\u0007"],
    ["a line break in a one-line field", "Drill\nSale"],
  ])("refuses %s", (_, value) => {
    expect(() => cleanText(value, name)).toThrow(expect.objectContaining({ data: expect.objectContaining({ code: "INVALID_INPUT", field: "name" }) }));
  });

  test("keeps line breaks in a multiline field, normalized to \\n", () => {
    expect(cleanText(" Two batteries.\r\nA charger. ", description)).toBe("Two batteries.\nA charger.");
  });

  test("keeps emoji sequences that need a zero-width joiner", () => {
    expect(cleanText("Family tent 👨‍👩‍👧", name)).toBe("Family tent 👨‍👩‍👧");
  });

  test("still refuses disguising characters in a multiline field", () => {
    expect(() => cleanText("Fine\u2066hidden", description)).toThrow();
  });
});

describe("stripDisguising", () => {
  test("removes direction marks and invisible spaces, and turns line breaks into spaces", () => {
    expect(stripDisguising("Ana\u202E Souza\u200B\nSilva")).toBe("Ana Souza Silva");
  });
});
