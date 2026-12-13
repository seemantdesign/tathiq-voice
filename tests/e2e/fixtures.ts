import {
  expect,
  test as base,
  type Browser,
  type Page,
} from "@playwright/test";

export { expect, type Page } from "@playwright/test";

// Voice is the chat's default view. These tests are about the conversation itself,
// so whenever the language picker appears they choose English and switch to typing.
export async function typeByDefault(page: Page) {
  // The first time it asks for a language; after that it offers "Start in English".
  const english = page.getByRole("button", {
    name: /^(English|Start in English)$/,
  });
  await page.addLocatorHandler(english, async (button) => {
    await button.first().click();
    await page.getByRole("button", { name: "Type instead" }).click();
  });
}

// A page in a fresh browser, such as another device opening an emailed link.
export async function typingPage(browser: Browser) {
  const page = await (await browser.newContext()).newPage();
  await typeByDefault(page);
  return page;
}

export const test = base.extend({
  context: async ({ context }, provide) => {
    context.on("page", (page) => void typeByDefault(page));
    await provide(context);
  },
  page: async ({ page }, provide) => {
    await typeByDefault(page);
    await provide(page);
  },
});

// Answers "No" to every question of the closing check, then gives a height and weight.
// Only the check offers "Not sure", so "No" is never tapped on another question.
export async function sayNoToCheck(page: Page) {
  const log = page.getByRole("log");
  const covered = log.getByText(/^That covers .* history/);
  const notSure = log.getByRole("button", { name: "Not sure", exact: true });
  const questions = log.getByText(
    /^(Before we finish|What about|Have you ever|Has .* ever had|Do you smoke|Does .* smoke|Are you pregnant|Is .* pregnant|Finally, roughly how tall)/,
  );
  const lastOne = log.getByText(/^Finally, roughly how tall/);
  const coveredBefore = await covered.count();
  const lastOnesBefore = await lastOne.count();
  for (;;) {
    await expect(
      notSure.or(covered).or(lastOne.nth(lastOnesBefore)).first(),
    ).toBeVisible();
    if (!(await notSure.count())) break;
    const asked = await questions.count();
    await log.getByRole("button", { name: "No", exact: true }).click();
    // Wait for the next question, or the end, before looking again.
    await expect
      .poll(async () =>
        (await covered.count()) > coveredBefore ? Infinity : questions.count(),
      )
      .toBeGreaterThan(asked);
  }
  // Then height and weight, which can't be skipped.
  await expect.poll(() => lastOne.count()).toBeGreaterThan(lastOnesBefore);
  await page.getByLabel("Your answer").fill("5 feet 4, 60 kilo");
  await page.getByRole("button", { name: "Send" }).click();
  await expect.poll(() => covered.count()).toBeGreaterThan(coveredBefore);
}
