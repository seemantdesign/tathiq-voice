import { expect, test } from "@playwright/test";

test("has one h1 and no horizontal scroll", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveCount(1);
  await expect(page.locator("h1")).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("search engines are told not to index the page before launch", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
    "content",
    "noindex, nofollow",
  );
});

test("the hero is readable while scripts are still loading", async ({
  page,
}) => {
  await page.route("**/_next/static/**/*.js", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 3000));
    await route.continue();
  });
  await page.goto("/", { waitUntil: "commit" });
  await expect(page.locator("h1")).toBeVisible({ timeout: 2000 });
  await expect(page.locator("h1")).toHaveCSS("opacity", "1");
});

test("the aura drifts continuously", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("[data-aura] span").first()).toHaveCSS(
    "animation-iteration-count",
    "infinite",
  );
});

test("the typewriter moves on to the next word by itself", async ({ page }) => {
  await page.goto("/");
  const typed = page
    .getByRole("heading", { level: 2 })
    .filter({ hasText: "Rewriting" })
    .locator("span[aria-hidden]");
  await typed.scrollIntoViewIfNeeded();
  await expect(typed).toContainText("proposal forms", { timeout: 20_000 });
});

test("the demo swaps examples from the keyboard", async ({ page }) => {
  await page.goto("/");
  const example = page.getByRole("button", { name: /which insurer/i });
  await example.focus();
  await page.keyboard.press("Enter");
  await expect(example).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText(/can't recommend insurers/i)).toBeVisible();
});

test("the FAQ opens with the first question open", async ({ page }) => {
  await page.goto("/");
  const details = page.locator("details");
  await expect(details.first()).toHaveAttribute("open");
  await details.nth(1).locator("summary").click();
  await expect(details.nth(1)).toHaveAttribute("open");
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("shows everything with nothing hidden or typing", async ({ page }) => {
    await page.goto("/");
    const hidden = await page
      .locator("[data-reveal]")
      .evaluateAll(
        (elements) =>
          elements.filter((el) => getComputedStyle(el).opacity !== "1").length,
      );
    expect(hidden).toBe(0);
    await page
      .getByRole("heading", { level: 2 })
      .first()
      .scrollIntoViewIfNeeded();
    await expect(
      page.getByRole("heading", { name: "Rewriting the rules of disclosure" }),
    ).toBeVisible();
  });
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("content is visible and the FAQ works", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("h1")).toBeVisible();
    await expect(page.getByText("You check every line")).toBeVisible();
    const details = page.locator("details").nth(1);
    await details.locator("summary").click();
    await expect(details).toHaveAttribute("open");
  });
});

test("the mobile menu opens, closes on Escape and returns focus", async ({
  page,
}, testInfo) => {
  test.skip(testInfo.project.name !== "phone", "phone only");
  await page.goto("/");
  const toggle = page.getByRole("button", { name: "Open menu" });
  await toggle.click();
  const closeToggle = page.getByRole("button", { name: "Close menu" });
  await expect(closeToggle).toHaveAttribute("aria-expanded", "true");
  await expect(
    page.getByRole("navigation", { name: "Main menu" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(toggle).toBeFocused();
  await expect(
    page.getByRole("navigation", { name: "Main menu" }),
  ).toBeHidden();
});

test("the sample declaration opens as a PDF in a new tab", async ({
  page,
  request,
}) => {
  await page.goto("/");
  const footer = page.locator("footer");
  const sample = footer.getByRole("link", { name: /Sample declaration/ });
  await expect(sample).toHaveAttribute("href", "/sample-declaration.pdf");
  await expect(sample).toHaveAttribute("target", "_blank");
  await expect(footer.getByText("Company")).toHaveCount(0);

  const response = await request.get("/sample-declaration.pdf");
  expect(response.status()).toBe(200);
  expect(response.headers()["content-type"]).toBe("application/pdf");
  expect(response.headers()["content-disposition"]).toContain("inline");
});

test("no link on the landing page goes nowhere", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator('a[href="#"]')).toHaveCount(0);
  await expect(page.getByRole("link", { name: /Write to us/ })).toHaveAttribute(
    "href",
    "mailto:hello@tathiq.com",
  );
});

test("Delete my data in the footer asks to delete what's saved", async ({
  page,
}) => {
  // Nothing saved yet: the chat opens as usual, with nothing to confirm.
  await page.goto("/");
  await page
    .locator("footer")
    .getByRole("link", { name: "Delete my data" })
    .click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page.getByText(
      "Nothing is saved in this browser, so there's nothing to delete.",
    ),
  ).toBeVisible();

  // Agreeing to the privacy note saves a declaration in this browser.
  await page.getByRole("button", { name: "I agree, let's begin" }).click();
  await expect(page.getByText("To begin, how old are you?")).toBeVisible();

  await page.goto("/");
  await page
    .locator("footer")
    .getByRole("link", { name: "Delete my data" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Delete your data?" });
  await expect(dialog).toBeVisible();
  // The address is cleaned up, so a reload doesn't ask again.
  await expect(page).toHaveURL(/\/start$/);
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await expect(dialog).toBeHidden();
});
