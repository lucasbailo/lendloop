import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { ADMIN, BORROWER, signIn } from "./users";

/** WCAG 2.1 A and AA rules, the level LendLoop aims for. */
async function expectNoViolations(page: Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // Next.js's development overlay is not part of the app.
    .exclude("nextjs-portal")
    .analyze();
  const summary = results.violations.map(
    (v) => `${name}: ${v.id} (${v.impact}) ${v.help}\n  ${v.nodes.map((n) => n.target.join(" ")).join("\n  ")}`,
  );
  expect(summary, summary.join("\n")).toEqual([]);
}

/** Waits for live data, so the check sees the page people see, not its skeleton. */
async function settle(page: Page) {
  await page.waitForLoadState("load");
  await expect(page.locator('[role="status"][aria-label^="Loading"]')).toHaveCount(0, { timeout: 20_000 });
}

const themes = ["light", "dark"] as const;

for (const colorScheme of themes) {
  test.describe(`every page passes automated accessibility checks (${colorScheme})`, () => {
    test.use({ colorScheme });

    test("as a visitor", async ({ page }) => {
      for (const path of ["/", "/sign-in", "/sign-up"]) {
        await page.goto(path);
        await settle(page);
        await page.waitForTimeout(1000); // Clerk's form renders after load
        await expectNoViolations(page, path);
      }
    });

    test("as a neighbor", async ({ page }) => {
      await signIn(page, BORROWER);
      for (const path of ["/board", "/board?category=garden", "/my-listings", "/requests", "/requests?view=mine"]) {
        await page.goto(path);
        await settle(page);
        await expectNoViolations(page, path);
      }
    });

    test("with a sheet and a dialog open", async ({ page }) => {
      await signIn(page, BORROWER);
      await page.goto("/my-listings");
      await settle(page);
      await page.getByRole("button", { name: "List a tool" }).first().click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await expectNoViolations(page, "/my-listings with the List a tool sheet");
    });

    test("as an admin", async ({ page }) => {
      await signIn(page, ADMIN);
      for (const view of ["", "?view=listings", "?view=neighbors", "?view=automation"]) {
        await page.goto(`/admin${view}`);
        await settle(page);
        await expect(page.getByRole("heading", { name: "Admin", exact: true })).toBeVisible();
        await expectNoViolations(page, `/admin${view}`);
      }
    });

    test("a neighbor refused on the admin page", async ({ page }) => {
      await signIn(page, BORROWER);
      await page.goto("/admin");
      await expect(page.getByRole("heading", { name: "This page is for admins" })).toBeVisible();
      await expectNoViolations(page, "/admin refused");
    });

    test("the styleguide", async ({ page }) => {
      // It shows loading skeletons on purpose, so it never "settles".
      await page.goto("/styleguide");
      await page.waitForLoadState("load");
      await expectNoViolations(page, "/styleguide");
    });
  });
}
