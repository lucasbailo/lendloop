import { execFileSync } from "node:child_process";
import { createClerkClient } from "@clerk/backend";
import { clerkSetup } from "@clerk/testing/playwright";
import { chromium } from "@playwright/test";
import { ADMIN, BORROWER, OWNER, signIn } from "./users";

/**
 * Prepares the three test users: creates them in the Clerk development
 * instance if missing, signs each in once so the app stores their user row,
 * and makes one of them an admin through the internal Convex mutation.
 */
export default async function globalSetup() {
  process.loadEnvFile(".env.local");
  const secretKey = process.env.CLERK_SECRET_KEY;
  const publishableKey = process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
  if (!secretKey || !publishableKey) throw new Error("Set the Clerk keys in .env.local first.");
  if (!publishableKey.startsWith("pk_test_")) throw new Error("End-to-end tests run only against a Clerk development instance.");

  await clerkSetup({ publishableKey, secretKey });

  const clerk = createClerkClient({ secretKey });
  for (const user of [OWNER, BORROWER, ADMIN]) {
    const found = await clerk.users.getUserList({ emailAddress: [user.email] });
    if (found.data.length === 0) {
      await clerk.users.createUser({
        emailAddress: [user.email],
        firstName: user.firstName,
        lastName: user.lastName,
        skipPasswordRequirement: true,
      });
    }
  }

  const browser = await chromium.launch();
  for (const user of [OWNER, BORROWER, ADMIN]) {
    const page = await browser.newPage({ baseURL: "http://localhost:3000" });
    await signIn(page, user);
    await page.close();
  }
  await browser.close();

  // The Convex CLI through node, with no shell, so the JSON argument arrives intact on Windows too.
  execFileSync(
    process.execPath,
    ["node_modules/convex/bin/main.js", "run", "users:promoteToAdmin", JSON.stringify({ email: ADMIN.email })],
    { stdio: "ignore" },
  );
}
