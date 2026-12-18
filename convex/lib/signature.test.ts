import { describe, expect, test } from "vitest";
import { sign, signedHeaders, verify, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "./signature";

const SECRET = "test-secret-n8n-to-convex";
const NOW = Date.UTC(2026, 0, 10, 15, 0, 0);
const body = JSON.stringify({ eventKey: "loan:abc:approved" });

async function signedRequest(overrides: Partial<{ body: string; method: string; path: string; ageSeconds: number; secret: string }> = {}) {
  const headers = await signedHeaders(
    overrides.secret ?? SECRET,
    "POST",
    "/n8n/events/claim",
    body,
    NOW - (overrides.ageSeconds ?? 0) * 1000,
  );
  return {
    method: overrides.method ?? "POST",
    path: overrides.path ?? "/n8n/events/claim",
    rawBody: overrides.body ?? body,
    timestamp: headers[TIMESTAMP_HEADER],
    signature: headers[SIGNATURE_HEADER],
  };
}

describe("signature", () => {
  test("matches an HMAC-SHA256 computed independently, with the method upper-cased", async () => {
    // printf '%s' '1768057200.POST./n8n/events/claim.{}' | openssl dgst -sha256 -hmac 'k'
    const expected = "1ddec12d97b8880ddd619f4dffc14037d8c13871ef903a88bd91c6fa14a488a2";
    expect(await sign("k", "1768057200", "POST", "/n8n/events/claim", "{}")).toBe(expected);
    expect(await sign("k", "1768057200", "post", "/n8n/events/claim", "{}")).toBe(expected);
  });

  test("accepts a fresh request signed with the right secret", async () => {
    expect(await verify(SECRET, await signedRequest(), NOW)).toBe(true);
  });

  test("accepts a request up to five minutes old", async () => {
    expect(await verify(SECRET, await signedRequest({ ageSeconds: 300 }), NOW)).toBe(true);
  });

  test.each([
    ["a bad signature", { secret: "another-secret" }],
    ["a changed body", { body: JSON.stringify({ eventKey: "loan:abc:returned" }) }],
    ["a body with different whitespace", { body: JSON.stringify({ eventKey: "loan:abc:approved" }, null, 1) }],
    ["another path", { path: "/n8n/events/complete" }],
    ["another method", { method: "PUT" }],
    ["an old timestamp", { ageSeconds: 301 }],
    ["a timestamp from the future", { ageSeconds: -301 }],
  ])("refuses %s", async (_, overrides) => {
    expect(await verify(SECRET, await signedRequest(overrides), NOW)).toBe(false);
  });

  test.each([
    ["no secret configured", undefined, {}],
    ["a missing signature", SECRET, { signature: null }],
    ["a malformed signature", SECRET, { signature: "zz" }],
    ["a missing timestamp", SECRET, { timestamp: null }],
    ["a non-numeric timestamp", SECRET, { timestamp: "soon" }],
  ])("refuses %s", async (_, secret, change) => {
    expect(await verify(secret, { ...(await signedRequest()), ...change }, NOW)).toBe(false);
  });
});
