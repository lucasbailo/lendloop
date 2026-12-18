import type { Page } from "@playwright/test";
import { clerk } from "@clerk/testing/playwright";

/**
 * Clerk test users. The +clerk_test suffix is Clerk's convention for test
 * addresses: they never receive email. global-setup creates them if missing.
 */
export const OWNER = { email: "e2e-owner+clerk_test@example.com", firstName: "Olivia", lastName: "Owner" };
export const BORROWER = { email: "e2e-borrower+clerk_test@example.com", firstName: "Bento", lastName: "Borrower" };
export const ADMIN = { email: "e2e-admin+clerk_test@example.com", firstName: "Ada", lastName: "Admin" };

export const displayName = (user: typeof OWNER) => `${user.firstName} ${user.lastName}`;

/**
 * Signs a user in with a Clerk sign-in token, the supported way past bot
 * protection in tests, and waits until the app has created their user row.
 */
export async function signIn(page: Page, user: typeof OWNER) {
  await page.goto("/");
  await clerk.signIn({ page, emailAddress: user.email });
  await page.goto("/board");
  await page.getByRole("heading", { name: "The board" }).waitFor();
}

/** "YYYY-MM-DD" for today plus `offset` days, in the browser's time zone. */
export function dayFromToday(offset: number) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
