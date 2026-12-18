import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["convex/**/*.test.ts", "src/**/*.test.ts"],
    // Convex reads these through the generated `env` (process.env in tests).
    // Test-only values, never used anywhere else.
    env: {
      CLERK_JWT_ISSUER_DOMAIN: "https://clerk.test",
      COMMUNITY_TIMEZONE: "America/Sao_Paulo",
      N8N_WEBHOOK_URL: "http://n8n.test/webhook/lendloop-events",
      CONVEX_TO_N8N_SECRET: "test-only-convex-to-n8n",
      N8N_TO_CONVEX_SECRET: "test-only-n8n-to-convex",
    },
  },
});
