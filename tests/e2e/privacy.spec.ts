import { expect, test } from "@playwright/test";

test("the privacy policy reads in full, with nothing left to fill in", async ({
  page,
}) => {
  await page.goto("/privacy");
  await expect(
    page.getByRole("heading", { name: "Privacy policy", level: 1 }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("[[");
  await expect(
    page.getByRole("link", { name: "privacy@tathiq.com" }),
  ).toHaveAttribute("href", "mailto:privacy@tathiq.com");
  await expect(
    page.getByRole("region", { name: "Companies that handle your data" }),
  ).toContainText("Anthropic (Claude)");

  // The header links back to the landing page. On a phone they're in the closed menu.
  const header = page.locator("header");
  await expect(
    header
      .getByRole("link", { name: "How it works", includeHidden: true })
      .first(),
  ).toHaveAttribute("href", "/#how");

  // The page never scrolls sideways, even with the table on a phone.
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - innerWidth,
  );
  expect(overflow).toBe(0);
});

test("the contents list marks the section being read", async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile === true, "The list is only shown on wide screens");
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto("/privacy");
  const contents = page.getByRole("navigation", { name: "On this page" });
  await expect(
    contents.getByRole("link", { name: "The short version" }),
  ).toHaveAttribute("aria-current", "location");
  await contents.getByRole("link", { name: "Contact us" }).click();
  await expect(
    contents.getByRole("link", { name: "Contact us" }),
  ).toHaveAttribute("aria-current", "location");
  await contents.getByRole("link", { name: "Cookies and storage" }).click();
  await expect(
    contents.getByRole("link", { name: "Cookies and storage" }),
  ).toHaveAttribute("aria-current", "location");
});

test("Privacy in the header opens the policy from the landing page", async ({
  page,
  isMobile,
}) => {
  await page.goto("/");
  const header = page.locator("header");
  if (isMobile) await header.getByRole("button", { name: "Open menu" }).click();
  await header.getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(
    page.getByRole("heading", { name: "Privacy policy", level: 1 }),
  ).toBeVisible();
});

test("the terms of use read in full and link to the privacy policy", async ({
  page,
}) => {
  await page.goto("/");
  await page.locator("footer").getByRole("link", { name: "Terms" }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(
    page.getByRole("heading", { name: "Terms of use", level: 1 }),
  ).toBeVisible();
  await expect(page.locator("main")).not.toContainText("[[");
  await expect(
    page.locator("main").getByRole("link", { name: "privacy policy" }).first(),
  ).toHaveAttribute("href", "/privacy");
  await expect(
    page.getByRole("link", { name: "hello@tathiq.com" }),
  ).toHaveAttribute("href", "mailto:hello@tathiq.com");
});

test("previews are kept out of search results", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
});
