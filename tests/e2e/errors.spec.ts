import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("an unknown address shows Tathiq's own 404 page", async ({ page }) => {
  const response = await page.goto("/no-such-page");
  expect(response?.status()).toBe(404);
  await expect(page).toHaveTitle("Page not found · Tathiq");
  await expect(
    page.getByRole("heading", { name: "This page isn't on record." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Back to home" }),
  ).toHaveAttribute("href", "/");
  await expect(
    page.getByRole("link", { name: "Continue your declaration" }),
  ).toHaveAttribute("href", "/start");
  // The dots never push the page sideways on a phone.
  const width = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(width).toBeLessThanOrEqual(0);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations).toEqual([]);
});
