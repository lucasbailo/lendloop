import { defineApp } from "convex/server";
import { v } from "convex/values";

// Declared variables are typed in `env` and checked on every deploy.
const app = defineApp({
  env: {
    // Clerk's Frontend API URL, such as https://verb-noun-00.clerk.accounts.dev
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    // IANA time zone that decides when "today" starts, such as America/Sao_Paulo
    COMMUNITY_TIMEZONE: v.string(),
    // The n8n webhook for loan events, such as http://localhost:5678/webhook/lendloop-events.
    // Leave it unset to turn delivery off: events then wait in the ledger as "queued".
    N8N_WEBHOOK_URL: v.optional(v.string()),
    // Signs events sent to n8n.
    CONVEX_TO_N8N_SECRET: v.optional(v.string()),
    // Verifies calls from n8n. Without it, every call from n8n is refused.
    N8N_TO_CONVEX_SECRET: v.optional(v.string()),
  },
});

export default app;
