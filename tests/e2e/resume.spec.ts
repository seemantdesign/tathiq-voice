import { readFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import {
  checkCodeDirectly,
  linksFor,
  removeTestLinks,
  sessionIdFor,
  updateLinks,
  updateSession,
} from "./database";

const OUTBOX = "test-results/outbox.jsonl";
const log = (page: Page) => page.getByRole("log");

type Email = { to: string; subject: string; text: string; html: string };

function emailsTo(address: string): Email[] {
  let lines: string[] = [];
  try {
    lines = readFileSync(OUTBOX, "utf8").trim().split("\n");
  } catch {
    return [];
  }
  return lines
    .filter(Boolean)
    .map((line) => JSON.parse(line) as Email)
    .filter(({ to }) => to === address);
}

async function latestEmail(address: string, subject: RegExp) {
  await expect
    .poll(() => emailsTo(address).filter((e) => subject.test(e.subject)).length)
    .toBeGreaterThan(0);
  return emailsTo(address)
    .filter((e) => subject.test(e.subject))
    .at(-1) as Email;
}

const linkIn = (email: Email) => {
  const url = email.text.match(/https?:\/\/\S+\/r\/[\w-]+/)?.[0];
  if (!url) throw new Error("No link in the email");
  return new URL(url).pathname;
};
const codeIn = (email: Email) => email.text.match(/\b\d{6}\b/)?.[0] ?? "";

const uniqueAddress = (name: string) =>
  `${name}-${Date.now()}-${Math.round(Math.random() * 1e6)}@tathiq.test`;

async function startWithLink(page: Page, address: string) {
  await page.goto("/start");
  await log(page).getByRole("button", { name: "I agree, let's begin" }).click();
  await page.getByLabel("Your answer").fill("34");
  await page.getByRole("button", { name: "Send" }).click();
  await log(page).getByRole("button", { name: "Female", exact: true }).click();
  await page.getByLabel("Your answer").fill("Priya");
  await page.getByRole("button", { name: "Send" }).click();
  await page.getByLabel("Your answer").fill("I had my tonsils removed");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(log(page)).toContainText("Saved · Tonsils removed");

  await page.getByRole("button", { name: "Email me a link" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill(address);
  await dialog.getByRole("button", { name: "Send link" }).click();
  await expect(dialog).toContainText(`Sent to ${address}`);
  await dialog.getByRole("button", { name: "Done" }).click();
  return latestEmail(address, /private Tathiq link/);
}

test.afterAll(removeTestLinks);

test("the link email has only the link, and the same browser goes straight back", async ({
  page,
}) => {
  const address = uniqueAddress("same");
  const email = await startWithLink(page, address);
  expect(email.text).not.toContain("Priya");
  expect(email.text).not.toMatch(/tonsil/i);
  expect(email.text).toMatch(/It works until \d{1,2} \w+ \d{4}/);

  await page.goto(linkIn(email));
  await expect(page).toHaveURL(/\/start$/);
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
});

test("a new device needs the emailed code, then continues", async ({
  page,
  browser,
}) => {
  const address = uniqueAddress("device");
  const email = await startWithLink(page, address);

  const other = await (await browser.newContext()).newPage();
  await other.goto(linkIn(email));
  await expect(
    other.getByText(/Enter the code we sent to de••••@tathiq\.test/),
  ).toBeVisible();
  const code = codeIn(await latestEmail(address, /Tathiq code/));
  expect(code).toMatch(/^\d{6}$/);

  const input = other.getByLabel(/Enter the code we sent to/);
  await input.fill(code === "000000" ? "111111" : "000000");
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other.getByText("That code isn't right.")).toBeVisible();

  await input.fill(code);
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other).toHaveURL(/\/start$/);
  await other
    .getByRole("button", { name: "Continue where I left off" })
    .click();
  await expect(log(other)).toContainText("Welcome back, Priya");
});

test("five wrong codes lock it, even for the right one", async ({
  page,
  browser,
}) => {
  const address = uniqueAddress("lock");
  const email = await startWithLink(page, address);
  const other = await (await browser.newContext()).newPage();
  await other.goto(linkIn(email));
  const code = codeIn(await latestEmail(address, /Tathiq code/));
  const wrong = code === "000000" ? "111111" : "000000";
  const input = other.getByLabel(/Enter the code we sent to/);
  for (let i = 0; i < 5; i++) {
    await input.fill(wrong);
    await other.getByRole("button", { name: "Continue" }).click();
    await expect(other.getByRole("status")).toBeVisible();
  }
  await expect(other.getByText("Too many tries.")).toBeVisible();
  await input.fill(code);
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other.getByText("Too many tries.")).toBeVisible();
  await expect(other).not.toHaveURL(/\/start$/);
});

test("guesses sent all at once still count one by one, and lock the link", async ({
  page,
  context,
  browser,
}) => {
  const address = uniqueAddress("race");
  const email = await startWithLink(page, address);
  // Opening the link on another device is what sends a code to guess against.
  const other = await (await browser.newContext()).newPage();
  await other.goto(linkIn(email));
  await latestEmail(address, /Tathiq code/);
  const [link] = await linksFor(await sessionIdFor(context));
  const results = await Promise.all(
    Array.from({ length: 10 }, (_, i) =>
      checkCodeDirectly(link.id as string, `not-a-real-code-${i}`),
    ),
  );
  expect(results.filter((r) => r === "wrong")).toHaveLength(4);
  expect(results.filter((r) => r === "locked").length).toBeGreaterThanOrEqual(
    6,
  );
  const [after] = await linksFor(await sessionIdFor(context));
  expect(after.total_failed_attempts).toBe(5);
  expect(after.locked_until).toBeTruthy();
});

test("a new code doesn't reset the count, and 15 wrong tries end the link", async ({
  page,
  context,
  browser,
}) => {
  const address = uniqueAddress("cap");
  const email = await startWithLink(page, address);
  const sessionId = await sessionIdFor(context);
  await updateLinks(sessionId, { total_failed_attempts: 14 });

  const other = await (await browser.newContext()).newPage();
  await other.goto(linkIn(email));
  const code = codeIn(await latestEmail(address, /Tathiq code/));
  const input = other.getByLabel(/Enter the code we sent to/);
  await input.fill(code === "000000" ? "111111" : "000000");
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other.getByText("this link no longer works")).toBeVisible();
  await input.fill(code);
  await other.getByRole("button", { name: "Continue" }).click();
  await expect(other.getByText("this link no longer works")).toBeVisible();
  await expect(other).not.toHaveURL(/\/start$/);
});

test("opening a link in a browser with another declaration says so first", async ({
  page,
  browser,
}) => {
  const address = uniqueAddress("other");
  const email = await startWithLink(page, address);
  const other = await (await browser.newContext()).newPage();
  await other.goto("/start");
  await log(other)
    .getByRole("button", { name: "I agree, let's begin" })
    .click();
  await expect(log(other)).toContainText("how old are you?");
  await other.goto(linkIn(email));
  await expect(
    other.getByText("Another declaration is open in this browser."),
  ).toBeVisible();
});

test("a newer link replaces the older one", async ({ page, browser }) => {
  const address = uniqueAddress("replace");
  const first = await startWithLink(page, address);
  await page.getByRole("button", { name: "Email me a link" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Send link" }).click();
  await expect(dialog).toContainText(`Sent to ${address}`);
  await expect
    .poll(() => emailsTo(address).filter((e) => /link/.test(e.subject)).length)
    .toBe(2);

  const other = await (await browser.newContext()).newPage();
  await other.goto(linkIn(first));
  await expect(
    other.getByText("This link was replaced by a newer one."),
  ).toBeVisible();
});

test("after Delete my data, the link says the declaration was deleted", async ({
  page,
  browser,
}) => {
  const address = uniqueAddress("deleted");
  const email = await startWithLink(page, address);
  await page.getByRole("button", { name: "Delete my data" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();

  const other = await (await browser.newContext()).newPage();
  await other.goto(linkIn(email));
  await expect(other.getByText("This declaration was deleted.")).toBeVisible();
});

test("an expired link says the answers were deleted as promised", async ({
  page,
  context,
  browser,
}) => {
  const address = uniqueAddress("expired");
  const email = await startWithLink(page, address);
  const sessionId = await sessionIdFor(context);
  const past = new Date(Date.now() - 60_000).toISOString();
  await updateLinks(sessionId, { expires_at: past });

  const other = await (await browser.newContext()).newPage();
  await other.goto(linkIn(email));
  await expect(
    other.getByText(
      "This link has expired, and the answers were deleted as promised.",
    ),
  ).toBeVisible();
});

test("the day-25 reminder goes once, with a fresh link and no health details", async ({
  page,
  context,
  request,
}) => {
  const unauthorised = await request.get("/api/cron/reminders");
  expect(unauthorised.status()).toBe(401);

  const address = uniqueAddress("reminder");
  await startWithLink(page, address);
  const sessionId = await sessionIdFor(context);
  const daysAgo = new Date(Date.now() - 26 * 24 * 60 * 60 * 1000).toISOString();
  await updateSession(sessionId, { created_at: daysAgo });

  const run = () =>
    request.get("/api/cron/reminders", {
      headers: { authorization: "Bearer test-cron-secret" },
    });
  expect((await run()).status()).toBe(200);
  const reminder = await latestEmail(address, /deleted in 5 days/);
  expect(reminder.text).not.toContain("Priya");
  expect(linkIn(reminder)).toMatch(/^\/r\//);

  await run();
  expect(
    emailsTo(address).filter((e) => /deleted in 5 days/.test(e.subject)),
  ).toHaveLength(1);
});
