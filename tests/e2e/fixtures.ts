import { test as base, type Browser, type Page } from "@playwright/test";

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
