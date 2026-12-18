import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { MAX_ATTEMPTS } from "./lib/delivery";
import { signedHeaders, verify, SIGNATURE_HEADER, TIMESTAMP_HEADER } from "./lib/signature";
import { ana, bruno, runScheduledInOrder, setup, signIn } from "./test.setup";

const N8N_SECRET = "test-only-n8n-to-convex";
const CONVEX_SECRET = "test-only-convex-to-n8n";
const TODAY = "2026-01-10";

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-01-10T15:00:00Z")); // noon in São Paulo
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

type T = ReturnType<typeof setup>;

/** A request from n8n, signed the way the workflows sign it. */
async function fromN8n(
  t: T,
  method: "GET" | "POST",
  path: string,
  body?: unknown,
  { secret = N8N_SECRET, tamper }: { secret?: string; tamper?: (raw: string) => string } = {},
) {
  const raw = body === undefined ? "" : JSON.stringify(body);
  const headers = await signedHeaders(secret, method, path, raw);
  const response = await t.fetch(path, {
    method,
    headers: { "Content-Type": "application/json", ...headers },
    body: method === "GET" ? undefined : tamper ? tamper(raw) : raw,
  });
  return { status: response.status, body: response.status === 200 ? await response.json() : await response.text() };
}

/** Ana lends a drill; Bruno borrows it. */
async function world() {
  const t = setup();
  const owner = await signIn(t, ana);
  const borrower = await signIn(t, bruno);
  const toolId = await owner.as.mutation(api.tools.create, {
    name: "Cordless drill",
    category: "power_tools",
    condition: "good",
    description: "Private notes the email must not carry.",
  });
  return { t, owner, borrower, toolId };
}

const addLoan = (w: Awaited<ReturnType<typeof world>>, startDate: string, endDate: string, status: "approved" | "pending") =>
  w.t.run((ctx) =>
    ctx.db.insert("loans", { toolId: w.toolId, ownerId: w.owner.userId, borrowerId: w.borrower.userId, startDate, endDate, status }),
  );

const eventByKey = (t: T, key: string) =>
  t.run((ctx) => ctx.db.query("automationEvents").withIndex("by_key", (q) => q.eq("key", key)).unique());

describe("signed endpoints", () => {
  test.each([
    ["a bad signature", { secret: "wrong-secret" }],
    ["a changed body", { tamper: (raw: string) => raw.replace("approved", "returned") }],
  ])("refuse %s with 401 and no detail", async (_, options) => {
    const w = await world();
    const result = await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: "loan:abc:approved" }, options);
    expect(result).toEqual({ status: 401, body: "" });
  });

  test("refuse an old timestamp", async () => {
    const w = await world();
    const raw = JSON.stringify({ eventKey: "loan:abc:approved" });
    const headers = await signedHeaders(N8N_SECRET, "POST", "/n8n/events/claim", raw, Date.now() - 6 * 60_000);
    const response = await w.t.fetch("/n8n/events/claim", { method: "POST", headers, body: raw });
    expect(response.status).toBe(401);
  });

  test("refuse everything when no secret is configured", async () => {
    vi.stubEnv("N8N_TO_CONVEX_SECRET", "");
    const w = await world();
    expect((await fromN8n(w.t, "GET", "/n8n/overdue")).status).toBe(401);
  });

  test("answer 400 to a signed body that is not the expected shape", async () => {
    const w = await world();
    expect((await fromN8n(w.t, "POST", "/n8n/events/claim", { key: "x" })).status).toBe(400);
    expect((await fromN8n(w.t, "POST", "/n8n/events/complete", { claimId: "x", result: "maybe" })).status).toBe(400);
  });
});

describe("POST /n8n/events/claim and /complete", () => {
  async function requested() {
    const w = await world();
    const loanId = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: TODAY, endDate: "2026-01-12" });
    return { ...w, key: `loan:${loanId}:pending` };
  }

  test("only one claim wins, so the same event sent twice produces one email", async () => {
    const { t, key } = await requested();
    const first = await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key });
    const second = await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key });
    expect(first.body).toMatchObject({ claimed: true, claimId: expect.any(String) });
    expect(second.body).toEqual({ claimed: false, reason: "claimed_elsewhere" });

    await fromN8n(t, "POST", "/n8n/events/complete", { claimId: first.body.claimId, result: "sent" });
    expect((await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key })).body).toEqual({
      claimed: false,
      reason: "already_sent",
    });
    expect((await eventByKey(t, key))?.status).toBe("sent");
  });

  test("completing twice changes nothing", async () => {
    const { t, key } = await requested();
    const { body } = await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key });
    expect((await fromN8n(t, "POST", "/n8n/events/complete", { claimId: body.claimId, result: "sent" })).body).toEqual({ recorded: true });
    const before = await eventByKey(t, key);
    expect((await fromN8n(t, "POST", "/n8n/events/complete", { claimId: body.claimId, result: "sent" })).body).toEqual({ recorded: true });
    expect(await eventByKey(t, key)).toEqual(before);
  });

  test("a failed event can be claimed again", async () => {
    const { t, key } = await requested();
    const { body } = await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key });
    await fromN8n(t, "POST", "/n8n/events/complete", { claimId: body.claimId, result: "failed", error: "SMTP timeout" });
    expect(await eventByKey(t, key)).toMatchObject({ status: "failed", lastError: "SMTP timeout" });
    expect((await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key })).body).toMatchObject({ claimed: true });
  });

  test("a claim older than 15 minutes can be taken over, and the old run's result no longer counts", async () => {
    const { t, key } = await requested();
    const crashed = await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key });
    vi.advanceTimersByTime(14 * 60_000);
    expect((await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key })).body).toMatchObject({ claimed: false });
    vi.advanceTimersByTime(2 * 60_000);
    const takeover = await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: key });
    expect(takeover.body).toMatchObject({ claimed: true });

    const late = await fromN8n(t, "POST", "/n8n/events/complete", { claimId: crashed.body.claimId, result: "failed" });
    expect(late.body).toEqual({ recorded: false });
    expect((await eventByKey(t, key))?.status).toBe("claimed");
  });

  test("refuses a key that names no known event", async () => {
    const { t } = await requested();
    expect((await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: "loan:abc:approved" })).body).toEqual({
      claimed: false,
      reason: "not_due",
    });
    expect((await fromN8n(t, "POST", "/n8n/events/claim", { eventKey: "user:abc" })).body).toEqual({
      claimed: false,
      reason: "unknown_event",
    });
  });
});

describe("GET /n8n/overdue", () => {
  test("returns overdue loans as borrower payloads, and running twice in a day produces one reminder", async () => {
    const w = await world();
    const loanId = await addLoan(w, "2026-01-05", "2026-01-08", "approved");
    await addLoan(w, "2026-01-09", "2026-01-12", "approved"); // not overdue yet

    const first = await fromN8n(w.t, "GET", "/n8n/overdue");
    const key = `loan:${loanId}:overdue:${TODAY}`;
    expect(first.body).toEqual({
      events: [
        {
          eventKey: key,
          type: "loan.overdue",
          recipient: { name: "Bruno", email: "bruno@example.com" },
          toolName: "Cordless drill",
          startDate: "2026-01-05",
          endDate: "2026-01-08",
        },
      ],
    });

    const claim = await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: key });
    expect(claim.body).toMatchObject({ claimed: true });
    await fromN8n(w.t, "POST", "/n8n/events/complete", { claimId: claim.body.claimId, result: "sent" });

    // The second run the same day finds nothing to send.
    expect((await fromN8n(w.t, "GET", "/n8n/overdue")).body).toEqual({ events: [] });
    expect((await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: key })).body).toMatchObject({ claimed: false });

    // Tomorrow it is due again, with a new key.
    vi.setSystemTime(new Date("2026-01-11T15:00:00Z"));
    expect((await fromN8n(w.t, "GET", "/n8n/overdue")).body.events[0].eventKey).toBe(`loan:${loanId}:overdue:2026-01-11`);
  });

  test("will not create a reminder for another day or a returned loan", async () => {
    const w = await world();
    const loanId = await addLoan(w, "2026-01-05", "2026-01-08", "approved");
    const yesterday = `loan:${loanId}:overdue:2026-01-09`;
    expect((await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: yesterday })).body).toMatchObject({ claimed: false });
    await w.t.run((ctx) => ctx.db.patch("loans", loanId, { status: "returned" }));
    const today = `loan:${loanId}:overdue:${TODAY}`;
    expect((await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: today })).body).toMatchObject({ claimed: false });
  });
});

describe("POST /n8n/errors", () => {
  test("records a failed run once per execution id, without emails", async () => {
    const w = await world();
    const report = { workflow: "request-notification", node: "Send email", executionId: "1042", message: "Mailbox ana@example.com rejected" };
    expect((await fromN8n(w.t, "POST", "/n8n/errors", report)).body).toEqual({ recorded: true });
    expect((await fromN8n(w.t, "POST", "/n8n/errors", report)).body).toEqual({ recorded: false });
    const rows = await w.t.run((ctx) => ctx.db.query("workflowErrors").collect());
    expect(rows).toHaveLength(1);
    expect(rows[0].message).toBe("Mailbox [email] rejected");
  });
});

describe("delivery to n8n", () => {
  type Sent = { url: string; headers: Headers; body: string };

  function stubN8n(answers: Array<"ok" | "down" | 500>) {
    const sent: Sent[] = [];
    let call = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        sent.push({ url, headers: new Headers(init.headers), body: String(init.body) });
        const answer = answers[Math.min(call++, answers.length - 1)];
        if (answer === "down") throw new TypeError("fetch failed");
        return new Response(null, { status: answer === "ok" ? 200 : answer });
      }),
    );
    return sent;
  }

  async function requestAndDeliver(answers: Array<"ok" | "down" | 500>) {
    const w = await world();
    const sent = stubN8n(answers);
    const loanId = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: TODAY, endDate: "2026-01-12" });
    await runScheduledInOrder(w.t);
    return { ...w, sent, loanId, event: await eventByKey(w.t, `loan:${loanId}:pending`) };
  }

  test("sends a signed payload with only what the email needs", async () => {
    const { sent, loanId, event } = await requestAndDeliver(["ok"]);
    expect(sent).toHaveLength(1);
    const [request] = sent;
    expect(request.url).toBe("http://n8n.test/webhook/lendloop-events");
    expect(JSON.parse(request.body)).toEqual({
      eventKey: `loan:${loanId}:pending`,
      type: "loan.requested",
      recipient: { name: "Ana Souza", email: "ana@example.com" },
      toolName: "Cordless drill",
      startDate: TODAY,
      endDate: "2026-01-12",
    });
    expect(request.body).not.toContain("Private notes");
    expect(request.body).not.toContain("bruno@example.com");
    const valid = await verify(CONVEX_SECRET, {
      method: "POST",
      path: "/webhook/lendloop-events",
      rawBody: request.body,
      timestamp: request.headers.get(TIMESTAMP_HEADER),
      signature: request.headers.get(SIGNATURE_HEADER),
    });
    expect(valid).toBe(true);
    expect(event).toMatchObject({ status: "queued", attempts: 1 });
    expect(event).not.toHaveProperty("pendingAttempt");
  });

  test("with n8n down, the request still succeeds, then delivery retries 5 times and gives up as failed", async () => {
    const { sent, event } = await requestAndDeliver(["down"]);
    expect(sent).toHaveLength(MAX_ATTEMPTS);
    expect(MAX_ATTEMPTS).toBe(6);
    expect(event).toMatchObject({ status: "failed", attempts: 6, lastError: "n8n unreachable (TypeError)" });
  });

  test("when n8n comes back within the retries, the event arrives", async () => {
    const { sent, event } = await requestAndDeliver(["down", 500, "ok"]);
    expect(sent).toHaveLength(3);
    expect(event).toMatchObject({ status: "queued", attempts: 3 });
    expect(event).not.toHaveProperty("pendingAttempt");
  });

  test("an attempt whose action never reports back is retried by the timeout check", async () => {
    const w = await world();
    stubN8n(["ok"]);
    const loanId = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: TODAY, endDate: "2026-01-12" });
    const event = (await eventByKey(w.t, `loan:${loanId}:pending`))!;
    // As if the deliver action crashed: only the timeout check runs.
    await w.t.mutation(internal.delivery.timeoutCheck, { eventId: event._id, attempt: 1 });
    expect(await eventByKey(w.t, event.key)).toMatchObject({ attempts: 2, pendingAttempt: 2, lastError: expect.stringContaining("timed out") });
  });

  test("is off when N8N_WEBHOOK_URL is not set, and events wait in the ledger", async () => {
    vi.stubEnv("N8N_WEBHOOK_URL", "");
    const { sent, event } = await requestAndDeliver(["ok"]);
    expect(sent).toHaveLength(0);
    expect(event).toMatchObject({ status: "queued", attempts: 0 });
  });

  test("a late report from an older attempt is ignored", async () => {
    const w = await world();
    stubN8n(["ok"]);
    const loanId = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: TODAY, endDate: "2026-01-12" });
    const event = (await eventByKey(w.t, `loan:${loanId}:pending`))!;
    await w.t.mutation(internal.delivery.timeoutCheck, { eventId: event._id as Id<"automationEvents">, attempt: 1 });
    const before = await eventByKey(w.t, event.key);
    await w.t.mutation(internal.delivery.recordAttempt, { eventId: event._id, attempt: 1, error: "late" });
    expect(await eventByKey(w.t, event.key)).toEqual(before);
  });
});

describe("a notification must still be true when n8n claims it", () => {
  test("a request cancelled before delivery is skipped, not sent", async () => {
    const w = await world();
    const loanId = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: TODAY, endDate: "2026-01-12" });
    await w.borrower.as.mutation(api.loans.cancel, { loanId });

    const result = await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: `loan:${loanId}:pending` });
    expect(result.body).toEqual({ claimed: false, reason: "stale" });
    expect(await eventByKey(w.t, `loan:${loanId}:pending`)).toMatchObject({
      status: "skipped",
      lastError: "No longer true: the loan is now cancelled.",
    });
    // The cancellation itself is still true, so it goes out.
    expect((await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: `loan:${loanId}:cancelled` })).body).toMatchObject({ claimed: true });
  });

  test("yesterday's reminder is skipped when retried today", async () => {
    const w = await world();
    const loanId = await addLoan(w, "2026-01-05", "2026-01-08", "approved");
    const key = `loan:${loanId}:overdue:${TODAY}`;
    const claim = await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: key });
    await fromN8n(w.t, "POST", "/n8n/events/complete", { claimId: claim.body.claimId, result: "failed", error: "SMTP down" });

    vi.setSystemTime(new Date("2026-01-11T15:00:00Z"));
    expect((await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: key })).body).toEqual({ claimed: false, reason: "stale" });
    expect((await eventByKey(w.t, key))?.status).toBe("skipped");
  });

  test("an error reported on completion is stored without email addresses", async () => {
    const w = await world();
    const loanId = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: TODAY, endDate: "2026-01-12" });
    const key = `loan:${loanId}:pending`;
    const claim = await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: key });
    await fromN8n(w.t, "POST", "/n8n/events/complete", { claimId: claim.body.claimId, result: "failed", error: "Mailbox ana@example.com is full" });
    expect((await eventByKey(w.t, key))?.lastError).toBe("Mailbox [email] is full");
  });
});

describe("delivery.requeueStaleClaims", () => {
  test("puts claims older than 15 minutes back in the queue, and leaves fresh ones", async () => {
    const w = await world();
    const stale = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: TODAY, endDate: "2026-01-11" });
    await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: `loan:${stale}:pending` });
    vi.advanceTimersByTime(16 * 60_000);
    const fresh = await w.borrower.as.mutation(api.loans.request, { toolId: w.toolId, startDate: "2026-01-14", endDate: "2026-01-15" });
    await fromN8n(w.t, "POST", "/n8n/events/claim", { eventKey: `loan:${fresh}:pending` });

    expect(await w.t.mutation(internal.delivery.requeueStaleClaims, {})).toBe(1);
    expect(await eventByKey(w.t, `loan:${stale}:pending`)).toMatchObject({ status: "queued", attempts: 1, pendingAttempt: 1 });
    expect((await eventByKey(w.t, `loan:${fresh}:pending`))?.status).toBe("claimed");
  });
});
