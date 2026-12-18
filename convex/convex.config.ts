import { defineApp } from "convex/server";
import { v } from "convex/values";

// Declared variables are typed in `env` and checked on every deploy.
const app = defineApp({
  env: {
    // Clerk's Frontend API URL, such as https://verb-noun-00.clerk.accounts.dev
    CLERK_JWT_ISSUER_DOMAIN: v.string(),
    // IANA time zone that decides when "today" starts, such as America/Sao_Paulo
    COMMUNITY_TIMEZONE: v.string(),
  },
});

export default app;
