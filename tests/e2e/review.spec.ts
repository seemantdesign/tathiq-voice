import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, sayNoToCheck, test, type Page } from "./fixtures";

// From the chat to a downloaded declaration. Runs at 360px and on desktop.

const log = (page: Page) => page.getByRole("log");
const main = (page: Page) => page.getByRole("main");

async function send(page: Page, text: string) {
  await page.getByLabel("Your answer").fill(text);
  await page.getByRole("button", { name: "Send" }).click();
}

async function tap(page: Page, label: string) {
  await log(page).getByRole("button", { name: label, exact: true }).click();
}

const button = (page: Page, name: string | RegExp) =>
  main(page).getByRole("button", { name, exact: typeof name === "string" });

// A 34-year-old with tonsils as a child and a cataract operation in their 30s, missing
// whether they stayed in hospital.
async function finishHistory(page: Page) {
  await page.goto("/start");
  await tap(page, "I agree, let's begin");
  await send(page, "34");
  await tap(page, "Female");
  await tap(page, "Skip");
  await send(page, "I had my tonsils removed when I was about 8");
  await expect(log(page)).toContainText("Saved · Tonsils removed");
  await tap(page, "Nothing else");
  // The teens and the 20s.
  await tap(page, "Nothing comes to mind");
  await tap(page, "Nothing comes to mind");
  await expect(log(page)).toContainText("You · 30s");
  await send(page, "I had cataract surgery");
  await expect(log(page)).toContainText("Saved · Cataract surgery");
  await tap(page, "Nothing else");
  await expect(log(page)).toContainText("You · Right now");
  await tap(page, "Nothing comes to mind");
  await sayNoToCheck(page);
  await tap(page, "No");
  await tap(page, "Review your declaration");
}

async function expectNoAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page }).include("main").analyze();
  expect(results.violations).toEqual([]);
}

test("from the chat to a downloaded declaration", async ({ page, context }) => {
  test.setTimeout(120_000);
  await finishHistory(page);
  await expect(page).toHaveURL(/view=review$/);
  await expect(
    main(page).getByRole("heading", { name: "You", exact: true }),
  ).toBeVisible();
  await expect(main(page)).toContainText("34yr · Female");
  await expect(main(page)).toContainText("Nothing to declare");
  await expectNoAxeViolations(page);

  // Blocked until the open question is answered, and it says why.
  const check = button(page, "I've checked my history");
  await expect(check).toHaveAttribute("aria-disabled", "true");
  await expect(main(page)).toContainText("Answer the 1 question above first.");
  // It stays focusable, so Enter takes the person to the open question.
  await check.focus();
  await page.keyboard.press("Enter");
  await expect(
    main(page).getByRole("button", { name: "No", exact: true }),
  ).toBeFocused();
  await expect(
    main(page).getByText("Did you stay in hospital for this?"),
  ).toBeVisible();
  await button(page, "Not sure").click();
  await expect(main(page)).not.toContainText("Needs one detail");
  await expect(main(page)).toContainText("Hospital stay: not sure");
  await expect(check).toHaveAttribute("aria-disabled", "false");

  // A name is optional, and the heading stays "You". A Bangla name makes the PDF use
  // HarfBuzz, so the download below checks it works in a production build.
  await button(page, "Add a name").click();
  await page.getByLabel("Your name").fill("প্রিয়া");
  await button(page, "Save").click();
  await expect(main(page)).toContainText("প্রিয়া · 34yr · Female");

  // Edit a line.
  await button(page, "Edit Tonsils removed").click();
  await main(page).getByLabel("Now").selectOption("recovered");
  await button(page, "Save").click();
  await expect(page.getByRole("status")).toHaveText("Saved");
  await expect(main(page)).toContainText("Tonsils removed Recovered");

  // Add something that was missed, then remove it and undo.
  await button(page, "+ Add something that was missed").click();
  await main(page)
    .getByLabel("Condition, illness or treatment")
    .fill("Typhoid");
  await main(page).getByLabel("When in life").selectOption("ages-20-29");
  await main(page).getByLabel("Roughly when").fill("2015");
  await button(page, "Add").click();
  await expect(main(page).getByText("Typhoid", { exact: true })).toBeVisible();
  await button(page, "Edit Typhoid").click();
  await button(page, "Remove").click();
  await expect(page.getByRole("status")).toContainText("Removed Typhoid");
  await expect(main(page).getByText("Typhoid", { exact: true })).toHaveCount(0);
  await page.getByRole("status").getByRole("button", { name: "Undo" }).click();
  await expect(main(page).getByText("Typhoid", { exact: true })).toBeVisible();

  await check.click();
  await expect(main(page)).toContainText("Everyone's history is checked");
  await button(page, "Create declaration").click();
  await expect(page).toHaveURL(/view=declaration$/);
  await expect(
    page.getByRole("heading", { name: "Your declaration is ready" }),
  ).toBeVisible();
  const document = main(page).getByRole("article", {
    name: "Health declaration",
  });
  await expect(document).toContainText(
    "Self · 34yr · Female · 163 cm (5 ft 4 in) · 60 kg · BMI 22.6",
  );
  await expect(document).toContainText(
    "Hospital stay not sure, check before submitting",
  );
  await expect(main(page)).toContainText(/deleted on \d{1,2} \w+ \d{4}/);
  const feedback = main(page).getByRole("link", {
    name: "Tell us in 3 minutes (opens in a new tab)",
  });
  await expect(feedback).toHaveAttribute(
    "href",
    "https://forms.gle/o7vyX7ynSYKxbezw6",
  );
  await expect(feedback).toHaveAttribute("target", "_blank");
  await expectNoAxeViolations(page);

  // Editing after creating means checking and creating again.
  await button(page, "Edit").click();
  await button(page, "Edit Typhoid").click();
  await main(page).getByLabel("Roughly when").fill("2016");
  await button(page, "Save").click();
  await expect(button(page, "I've checked my history")).toBeVisible();
  await button(page, "I've checked my history").click();
  await button(page, "Create declaration").click();
  await expect(document).toContainText("2016");

  // Group by type: a line can sit under more than one heading.
  await button(page, "Type").click();
  await expect(button(page, "Type")).toHaveAttribute("aria-pressed", "true");
  await expect(document).toContainText("Operations and procedures");
  await expect(document).toContainText("Hospital stays");

  // Copy text follows the grouping.
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await button(page, "Copy text").click();
  await expect(page.getByRole("status")).toHaveText(
    "Copied. Paste it anywhere.",
  );
  const copied = await page.evaluate(() => navigator.clipboard.readText());
  expect(copied).toContain("HEALTH DECLARATION");
  expect(copied).toContain(
    "প্রিয়া (Self, 34yr, Female, 163 cm (5 ft 4 in), 60 kg, BMI 22.6)",
  );
  expect(copied).toContain(
    "  Hospital stays\n- Cataract surgery: 2020; Both eyes; Hospital stay not sure. Check before submitting",
  );

  // The PDF downloads with a dated name.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    button(page, "Download PDF").click(),
  ]);
  expect(download.suggestedFilename()).toMatch(
    /^tathiq-declaration-\d{4}-\d{2}-\d{2}\.pdf$/,
  );
  const pdf = await readFile(await download.path());
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");

  // The group-by choice is saved with the session.
  await page.reload();
  await page.getByRole("button", { name: "Continue where I left off" }).click();
  await expect(button(page, "Type")).toHaveAttribute("aria-pressed", "true");
});

test("the PDF isn't given out before a declaration is created", async ({
  request,
}) => {
  const response = await request.get("/start/declaration-pdf");
  expect(response.status()).toBe(404);
});
