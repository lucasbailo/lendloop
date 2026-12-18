import { httpRouter } from "convex/server";
import { internal } from "./_generated/api";
import { env, httpAction, type ActionCtx } from "./_generated/server";
import { SIGNATURE_HEADER, TIMESTAMP_HEADER, verify } from "./lib/signature";

/**
 * Endpoints n8n calls (see docs/ARCHITECTURE.md, "HTTP endpoints"). Every
 * request is checked in this order: timestamp, signature over the raw text,
 * JSON, then shape. A failed check answers 401 with no detail.
 */
const http = httpRouter();

type Body = Record<string, unknown>;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

function signed(handler: (ctx: ActionCtx, body: Body) => Promise<Response>) {
  return httpAction(async (ctx, request) => {
    const rawBody = await request.text();
    const ok = await verify(env.N8N_TO_CONVEX_SECRET, {
      method: request.method,
      path: new URL(request.url).pathname,
      rawBody,
      timestamp: request.headers.get(TIMESTAMP_HEADER),
      signature: request.headers.get(SIGNATURE_HEADER),
    });
    if (!ok) {
      console.log(`n8n ${request.method} ${new URL(request.url).pathname}: refused signature`);
      return new Response(null, { status: 401 });
    }
    if (request.method === "GET") return handler(ctx, {});
    let body: unknown;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return json(400, { error: "invalid_json" });
    }
    if (typeof body !== "object" || body === null || Array.isArray(body)) return json(400, { error: "invalid_body" });
    return handler(ctx, body as Body);
  });
}

const isString = (value: unknown, max = 500): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= max;

http.route({
  path: "/n8n/overdue",
  method: "GET",
  handler: signed(async (ctx) => json(200, { events: await ctx.runQuery(internal.n8n.overdueEvents, {}) })),
});

http.route({
  path: "/n8n/events/claim",
  method: "POST",
  handler: signed(async (ctx, body) => {
    if (!isString(body.eventKey, 200)) return json(400, { error: "invalid_body" });
    const result = await ctx.runMutation(internal.n8n.claim, { eventKey: body.eventKey });
    console.log(`n8n claim ${body.eventKey}: ${result.claimed ? "claimed" : result.reason}`);
    return json(200, result);
  }),
});

http.route({
  path: "/n8n/events/complete",
  method: "POST",
  handler: signed(async (ctx, body) => {
    const { claimId, result, error } = body;
    if (!isString(claimId, 100) || (result !== "sent" && result !== "failed")) return json(400, { error: "invalid_body" });
    if (error !== undefined && typeof error !== "string") return json(400, { error: "invalid_body" });
    return json(200, await ctx.runMutation(internal.n8n.complete, { claimId, result, error }));
  }),
});

http.route({
  path: "/n8n/errors",
  method: "POST",
  handler: signed(async (ctx, body) => {
    const { workflow, node, executionId, message } = body;
    if (!isString(workflow, 200) || !isString(executionId, 200) || typeof message !== "string") {
      return json(400, { error: "invalid_body" });
    }
    if (node !== undefined && typeof node !== "string") return json(400, { error: "invalid_body" });
    const result = await ctx.runMutation(internal.n8n.recordWorkflowError, {
      workflow,
      node: node || undefined,
      executionId,
      message: message || "No message",
    });
    console.log(`n8n error report ${executionId}: ${result.recorded ? "recorded" : "duplicate"}`);
    return json(200, result);
  }),
});

export default http;
