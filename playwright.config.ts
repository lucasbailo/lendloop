import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against the local app. They need, already running:
 *   npx convex dev, and docker compose (n8n and Mailpit are optional).
 * Clerk keys come from .env.local. Run with: npm run test:e2e
 */
export default defineConfig({
  testDir: "e2e",
  // The loan flow is one story across two users, so tests run in order.
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: "http://localhost:3000",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    command: "npm run dev",
    url: "http://localhost:3000",
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
