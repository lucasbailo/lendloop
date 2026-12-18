import { expect, test, type Browser, type Page } from "@playwright/test";
import { BORROWER, OWNER, dayFromToday, displayName, signIn } from "./users";

/**
 * The whole story with two people: a visitor is sent to sign in, the owner
 * lists a tool, the borrower asks for it, the owner approves and later marks
 * it returned, and the borrower sees each step.
 */
test.describe.serial("lending a tool between two neighbors", () => {
  // A new name each run, so runs never collide.
  const toolName = `E2E drill ${Date.now()}`;
  const start = dayFromToday(3);
  const end = dayFromToday(4);
  let owner: Page;
  let borrower: Page;

  async function newPage(browser: Browser) {
    return (await browser.newContext()).newPage();
  }

  test.beforeAll(async ({ browser }) => {
    owner = await newPage(browser);
    borrower = await newPage(browser);
  });

  test.afterAll(async () => {
    // Leave the board as it was.
    await owner.goto("/my-listings");
    await owner.getByRole("heading", { name: "My listings" }).waitFor();
    // Wait for the list itself, or the button would not be there yet.
    await owner.getByRole("list", { name: "Your tools" }).or(owner.getByText("You haven't listed anything yet")).waitFor();
    const remove = owner.getByRole("button", { name: `Remove ${toolName}` });
    if (await remove.count()) {
      await remove.click();
      await owner.getByRole("alertdialog").getByRole("button", { name: "Remove", exact: true }).click();
      await expect(owner.getByRole("heading", { name: toolName })).toHaveCount(0);
    }
  });

  test("a visitor on a signed-in page is sent to sign in", async ({ page }) => {
    await page.goto("/board");
    await expect(page).toHaveURL(/\/sign-in\?redirect_url=/);
    await expect(page.getByRole("heading", { name: /sign in/i })).toBeVisible();
  });

  test("both neighbors sign in", async () => {
    await signIn(owner, OWNER);
    await signIn(borrower, BORROWER);
    await expect(owner.getByRole("link", { name: "My listings" })).toBeVisible();
  });

  test("the owner lists a tool", async () => {
    await owner.goto("/my-listings");
    await owner.getByRole("button", { name: "List a tool" }).first().click();
    await owner.getByLabel("Name").fill(toolName);
    await owner.getByLabel("Description").fill("Two batteries and a charger.");
    await owner.getByRole("button", { name: "List tool" }).click();

    await expect(owner.getByRole("heading", { name: toolName })).toBeVisible();
    await expect(owner.getByRole("status").filter({ hasText: `Listed ${toolName}.` })).toBeAttached();
  });

  test("the borrower asks to borrow it for two days", async () => {
    await borrower.goto("/board");
    await borrower.getByRole("button", { name: toolName }).click();
    const sheet = borrower.getByRole("dialog");
    await expect(sheet.getByText(`Lent by ${displayName(OWNER)}`)).toBeVisible();

    for (const day of [start, end]) {
      const cell = sheet.locator(`td[data-day="${day}"] button`);
      if (!(await cell.count())) await sheet.getByRole("button", { name: /next month/i }).click();
      await sheet.locator(`td[data-day="${day}"] button`).click();
    }
    await expect(sheet.getByText("2 days")).toBeVisible();
    await sheet.getByRole("button", { name: "Ask to borrow" }).click();

    await expect(borrower.getByText(`Request sent. ${displayName(OWNER)} will see you asked for ${toolName}`)).toBeVisible();
  });

  test("the owner approves the request", async () => {
    await owner.goto("/requests");
    const row = owner.locator('ul[aria-label="Incoming requests"] > li').filter({ hasText: toolName });
    await expect(row.getByText(`Asked by ${displayName(BORROWER)}`)).toBeVisible();
    await expect(row.locator('[data-status="pending"]')).toBeVisible();

    await row.getByRole("button", { name: `Approve ${displayName(BORROWER)}'s request for ${toolName}` }).click();
    await expect(row.locator('[data-status="approved"]')).toBeVisible();
  });

  test("the borrower sees the approval", async () => {
    await borrower.goto("/requests?view=mine");
    const row = borrower.locator('ul[aria-label="My requests"] > li').filter({ hasText: toolName });
    await expect(row.locator('[data-status="approved"]')).toBeVisible();
    await expect(row.getByText(`Lent by ${displayName(OWNER)}`)).toBeVisible();
  });

  test("the owner marks it returned, after confirming", async () => {
    await owner.goto("/requests");
    const row = owner.locator('ul[aria-label="Incoming requests"] > li').filter({ hasText: toolName });
    await row.getByRole("button", { name: `Mark as returned: ${toolName}` }).click();

    const dialog = owner.getByRole("alertdialog");
    await expect(dialog.getByRole("heading", { name: `Is your ${toolName} back?` })).toBeVisible();
    await dialog.getByRole("button", { name: "Mark as returned" }).click();

    await expect(row.locator('[data-status="returned"]')).toBeVisible();
  });

  test("the borrower sees it returned", async () => {
    await borrower.goto("/requests?view=mine");
    const row = borrower.locator('ul[aria-label="My requests"] > li').filter({ hasText: toolName });
    await expect(row.locator('[data-status="returned"]')).toBeVisible();
  });
});
