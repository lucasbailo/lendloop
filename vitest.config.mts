import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "edge-runtime",
    include: ["convex/**/*.test.ts", "src/**/*.test.ts"],
    // Convex reads these through the generated `env` (process.env in tests).
    env: {
      CLERK_JWT_ISSUER_DOMAIN: "https://clerk.test",
      COMMUNITY_TIMEZONE: "America/Sao_Paulo",
    },
  },
});
