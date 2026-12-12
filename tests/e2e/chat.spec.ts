import AxeBuilder from "@axe-core/playwright";
import { expect, sayNoToCheck, test, type Page } from "./fixtures";
import { savedSessionText } from "./database";

const answerBox = (page: Page) => page.getByLabel("Your answer");
const log = (page: Page) => page.getByRole("log");

async function send(page: Page, text: string) {
  await answerBox(page).fill(text);
  await page.getByRole("button", { name: "Send" }).click();
}

async function tap(page: Page, label: string) {
  await log(page).getByRole("button", { name: label, exact: true }).click();
}

// Opens the chat and agrees to the privacy notice, which always comes first.
async function openChat(page: Page) {
  await page.goto("/start");
  await tap(page, "I agree, let's begin");
  await expect(log(page)).toContainText(
    "Thank you. To begin, how old are you?",
  );
}

async function intake(page: Page, age = "34") {
  await openChat(page);
  await send(page, age);
  await tap(page, "Female");
  await send(page, "Priya");
  await expect(log(page)).toContainText("Nice to meet you, Priya.");
}

async function recordTonsils(page: Page) {
  await send(page, "I had my tonsils removed when I was about 8");
  await expect(log(page)).toContainText("Saved · Tonsils removed");
}

async function openPanel(page: Page) {
  await page
    .getByRole("button", { name: "Your declaration", exact: true })
    .click();
}

test("the landing page button opens the chat", async ({ page }) => {
  await page.goto("/");
  await page
    .getByRole("link", { name: "Start your declaration" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/start$/);
  await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
});

test("the privacy notice comes first, and nothing can be typed until agreeing", async ({
  page,
}) => {
  await page.goto("/start");
  await expect(log(page)).toContainText(
    "Before we begin, a quick note on privacy.",
  );
  await expect(answerBox(page)).toBeDisabled();
  await expect(answerBox(page)).toHaveAttribute(
    "placeholder",
    "Tap “I agree” to begin",
  );
  // Opens in a new tab, so the conversation isn't lost.
  const policy = log(page).getByRole("link", {
    name: "Read the privacy policy (opens in a new tab)",
  });
  await expect(policy).toHaveAttribute("href", "/privacy");
  await expect(policy).toHaveAttribute("target", "_blank");
  await expect(
    page.getByRole("button", { name: "Your declaration" }),
  ).toHaveCount(0);
  await tap(page, "I agree, let's begin");
  await expect(answerBox(page)).toBeEnabled();
  await expect(answerBox(page)).toHaveAttribute("placeholder", "Your age");
  await expect(page.getByRole("heading", { name: "Hello" })).toHaveCount(0);
});

test("the whole conversation, ending at the review button", async ({
  page,
}) => {
  await openChat(page);
  await send(page, "not a number");
  await expect(log(page)).toContainText("Just your age in years is fine");
  await expect(page.getByRole("heading", { name: "Hello" })).toHaveCount(0);

  await send(page, "21");
  await tap(page, "Male");
  await tap(page, "Skip");
  await expect(log(page)).toContainText("No problem.");
  await expect(log(page)).toContainText("You · Childhood (0–12)");

  await tap(page, "Nothing comes to mind");
  await expect(log(page)).toContainText("You · Teens (13–19)");

  await send(page, "I had dengue in 2019 and was admitted for 3 days");
  await expect(log(page)).toContainText("Saved · Dengue, 2019");
  await tap(page, "Nothing else");
  // The 20s.
  await tap(page, "Nothing comes to mind");

  await expect(log(page)).toContainText("You · Right now");
  await send(page, "No");
  await sayNoToCheck(page);
  await expect(log(page)).toContainText("That covers your history");
  await expect(log(page)).toContainText("Need to do something else?");

  await tap(page, "Yes");
  await tap(page, "Daughter");
  await expect(log(page)).toContainText("What's her name?");
  await send(page, "Sunita");
  await expect(log(page)).toContainText("How old is she?");
  await send(page, "12");
  await expect(log(page)).toContainText(
    "Let's go through Sunita's history now.",
  );
  // Childhood and right now.
  await tap(page, "Nothing comes to mind");
  await tap(page, "Nothing comes to mind");
  await sayNoToCheck(page);
  await expect(log(page)).toContainText("That covers Sunita's history");

  await tap(page, "No");
  await tap(page, "Review your declaration");
  await expect(
    page.getByRole("heading", { name: "Review your declaration" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/start\?view=review$/);
});

test("someone can still be added after tapping No by mistake", async ({
  page,
}) => {
  await openChat(page);
  await send(page, "21");
  await tap(page, "Male");
  await tap(page, "Skip");
  // Childhood, the teens and the 20s.
  await tap(page, "Nothing comes to mind");
  await tap(page, "Nothing comes to mind");
  await tap(page, "Nothing comes to mind");
  await expect(log(page)).toContainText("You · Right now");
  await tap(page, "Nothing comes to mind");
  await sayNoToCheck(page);
  await tap(page, "No");

  // The button next to Review starts the usual questions.
  await tap(page, "Add someone else");
  await expect(log(page)).toContainText("Who are they to you?");
  await expect(
    log(page).getByRole("button", { name: "Review your declaration" }),
  ).toHaveCount(0);
  await tap(page, "Mother");
  await expect(log(page)).toContainText("What's her name?");
  await send(page, "Kamla");
  await send(page, "52");
  await tap(page, "Yes, she knows");
  await expect(log(page)).toContainText(
    "Let's go through Kamla's history now.",
  );
  // Childhood, teens, 20s, 30s, 40s, 50s and right now.
  for (let period = 0; period < 7; period += 1) {
    await tap(page, "Nothing comes to mind");
  }
  await sayNoToCheck(page);
  await tap(page, "No");

  // Typing it works too, and the relationship isn't asked again.
  await send(page, "Oh, I forgot to add my wife");
  await expect(log(page)).toContainText("Of course, let's add them.");
  await expect(log(page)).toContainText("What's their name?");
  await expect(log(page)).not.toContainText(
    /Who are they to you\?[\s\S]*Who are they to you\?/,
  );

  // A change of mind part-way through goes back to the review, leaving no trace.
  await tap(page, "Skip name");
  await expect(log(page)).toContainText("How old are they?");
  await tap(page, "Don't add them");
  await expect(log(page)).toContainText(
    "Skipped. Their details weren't saved.",
  );
  await expect(log(page)).not.toContainText("How old are they?");
  await expect(
    log(page).getByRole("button", { name: "Review your declaration" }),
  ).toHaveCount(1);
});

const FEEDBACK_FORM = "https://forms.gle/o7vyX7ynSYKxbezw6";
const feedbackAsk = (page: Page) =>
  page.getByRole("dialog", { name: "Got a minute?" });

test("Send feedback in the menu opens the feedback form in a new tab", async ({
  page,
}) => {
  await openChat(page);
  await page.getByRole("button", { name: "More options" }).click();
  const feedback = page.getByRole("link", {
    name: "Send feedback (opens in a new tab)",
  });
  await expect(feedback).toHaveAttribute("href", FEEDBACK_FORM);
  await expect(feedback).toHaveAttribute("target", "_blank");
  await expect(feedback).toHaveAttribute("rel", "noopener noreferrer");
});

test.describe("asking for feedback part-way through", () => {
  test("a long pause asks once, and never before starting", async ({
    page,
  }) => {
    await page.clock.install();
    await page.goto("/start");
    // Before agreeing, a pause never asks.
    await page.clock.runFor("03:30");
    await expect(feedbackAsk(page)).toHaveCount(0);

    await tap(page, "I agree, let's begin");
    await send(page, "34");
    await expect(log(page)).toContainText("And your gender?");
    await page.clock.runFor("02:00");
    await expect(feedbackAsk(page)).toHaveCount(0);
    await page.clock.runFor("01:30");
    const ask = feedbackAsk(page);
    await expect(ask).toBeVisible();
    await expect(ask).toContainText("Your answers so far are saved");
    await expect(
      ask.getByRole("link", { name: "Give feedback (opens in a new tab)" }),
    ).toHaveAttribute("href", FEEDBACK_FORM);
    await ask.getByRole("button", { name: "Not now" }).click();
    await expect(feedbackAsk(page)).toHaveCount(0);
    await expect(answerBox(page)).toBeVisible();

    // Once per browser, even after a reload.
    await page.clock.runFor("04:00");
    await expect(feedbackAsk(page)).toHaveCount(0);
    await page.reload();
    await page
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await page.clock.runFor("04:00");
    await expect(feedbackAsk(page)).toHaveCount(0);
  });

  test("heading for the top of the window asks, on a computer", async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, "Only a mouse can head for the close button");
    await openChat(page);
    await send(page, "34");
    await expect(log(page)).toContainText("And your gender?");
    await page.evaluate(() =>
      document.dispatchEvent(
        new MouseEvent("mouseout", { clientY: -1, bubbles: true }),
      ),
    );
    await expect(feedbackAsk(page)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(feedbackAsk(page)).toHaveCount(0);
  });

  test("opening the form from the menu means it never asks", async ({
    page,
    context,
  }) => {
    await page.clock.install();
    await openChat(page);
    await send(page, "34");
    await page.getByRole("button", { name: "More options" }).click();
    const opened = context.waitForEvent("page");
    await page
      .getByRole("link", { name: "Send feedback (opens in a new tab)" })
      .click();
    await (await opened).close();
    await page.clock.runFor("04:00");
    await expect(feedbackAsk(page)).toHaveCount(0);
  });
});

test("the chat keeps listening after a history has ended", async ({ page }) => {
  await intake(page, "34");
  for (let i = 0; i < 4; i++) await tap(page, "Nothing comes to mind");
  await sayNoToCheck(page);
  await expect(log(page)).toContainText(
    "Do you want to declare for someone else too?",
  );

  await send(page, "I forgot, I had diabetes");
  await expect(log(page)).toContainText("Saved · diabetes");
  await expect(
    log(page).getByRole("button", { name: "Yes", exact: true }),
  ).toBeVisible();

  await send(page, "add asthma for me in my 30s");
  await expect(log(page)).toContainText("Saved · asthma, 30s");

  await tap(page, "Yes");
  await tap(page, "Daughter");
  await send(page, "Sunita");
  await send(page, "12");
  await expect(log(page)).toContainText("Let's go through Sunita's history");
  await send(page, "add migraine");
  await expect(log(page)).toContainText("Who is this for?");
  await send(page, "my daughter");
  await expect(log(page)).toContainText("Saved · migraine");
  await tap(page, "Nothing else");
  await tap(page, "Nothing comes to mind");
  await sayNoToCheck(page);
  await tap(page, "No");

  await send(page, "add cataract for my daughter");
  await expect(log(page)).toContainText("Saved · cataract");
  await expect(
    log(page).getByRole("button", { name: "Review your declaration" }),
  ).toHaveCount(1);

  await openPanel(page);
  await expect(
    page.getByText("4 items recorded", { exact: false }),
  ).toBeVisible();
});

test.describe("privacy and consent", () => {
  test("agreeing is saved with its time and the notice's version", async ({
    page,
    context,
  }) => {
    await openChat(page);
    await send(page, "34");
    await expect(log(page)).toContainText("And your gender?");
    const { session } = await savedSessionText(context);
    expect(session.consent_version).toBe("2026-11-03");
    expect(session.consent_at).toBeTruthy();
  });

  test("an under-18 age shows on the page but is never saved", async ({
    page,
    context,
  }) => {
    await openChat(page);
    await send(page, "15");
    await expect(log(page)).toContainText("Tathiq is for adults");
    await expect(log(page)).toContainText("15");
    await expect(answerBox(page)).toBeDisabled();
    await expect(answerBox(page)).toHaveAttribute(
      "placeholder",
      "Ask a parent or guardian to continue",
    );
    const { text } = await savedSessionText(context);
    expect(text).not.toMatch(/\b15\b/);

    await page.reload();
    await page
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await expect(log(page)).toContainText("Tathiq is for adults");
    await expect(log(page)).not.toContainText(/\b15\b/);

    await tap(page, "I typed my age wrong");
    await send(page, "34");
    await expect(log(page)).toContainText("And your gender?");
  });

  test("a skipped person leaves no name or age anywhere", async ({
    page,
    context,
  }) => {
    await intake(page, "19");
    await tap(page, "Nothing comes to mind");
    await tap(page, "Nothing comes to mind");
    await sayNoToCheck(page);
    await tap(page, "Yes");
    await tap(page, "Mother");
    await send(page, "Sunita");
    await send(page, "47");
    await expect(log(page)).toContainText(
      "Does Sunita know you're recording her health history",
    );
    await tap(page, "Not yet");
    await expect(log(page)).toContainText("please check with her first");
    await tap(page, "Skip Sunita for now");

    // The whole exchange stays on this page, so it's clear why they were skipped...
    await expect(log(page)).toContainText(
      "Skipped. Their details weren't saved.",
    );
    await expect(log(page)).toContainText("Who are they to you?");
    await expect(log(page)).toContainText("Skip Sunita for now");
    await expect(
      log(page).getByRole("button", { name: "Yes", exact: true }),
    ).toBeVisible();

    // ...but none of it is saved.
    const { text, people } = await savedSessionText(context);
    expect(text).not.toContain("Sunita");
    expect(text).not.toMatch(/\b47\b/);
    expect(people).toHaveLength(1);

    await page.reload();
    await page
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await expect(log(page)).toContainText(
      "Skipped. Their details weren't saved.",
    );
    await expect(log(page)).not.toContainText("Sunita");
  });

  test("another person's name can be skipped, and nothing about it is saved", async ({
    page,
    context,
  }) => {
    await intake(page, "19");
    await tap(page, "Nothing comes to mind");
    await tap(page, "Nothing comes to mind");
    await sayNoToCheck(page);
    await tap(page, "Yes");
    await tap(page, "Father");
    await expect(log(page)).toContainText(
      "What's his name? You can skip this.",
    );
    await tap(page, "Skip name");
    await send(page, "52");
    await expect(log(page)).toContainText("Does your father know");
    await tap(page, "Yes, he knows");
    await expect(log(page)).toContainText(
      "Let's go through your father's history now.",
    );
    await expect(log(page)).toContainText("Father · Childhood (0–12)");
    const { people } = await savedSessionText(context);
    expect(people[1]).toMatchObject({ name: null, relationship: "Father" });
  });

  test("I've checked, continue records awareness, even after coming back", async ({
    page,
    context,
  }) => {
    await intake(page, "19");
    await tap(page, "Nothing comes to mind");
    await tap(page, "Nothing comes to mind");
    await sayNoToCheck(page);
    await tap(page, "Yes");
    await tap(page, "Spouse");
    await send(page, "Asha");
    await send(page, "33");
    await expect(log(page)).toContainText("and are they okay with it?");
    await tap(page, "Not yet");
    await expect(log(page)).toContainText("please check with them first");

    await page.reload();
    await page
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await tap(page, "I've checked, continue");
    await tap(page, "Female");
    await expect(log(page)).toContainText(
      "Let's go through Asha's history now.",
    );
    const { people } = await savedSessionText(context);
    expect(people[1].aware_confirmed_at).toBeTruthy();
    expect(people[0].aware_confirmed_at).toBeNull();
  });

  test("the privacy policy page is reachable from the footer and the dialog", async ({
    page,
  }) => {
    await page.goto("/");
    await page.getByRole("link", { name: "Privacy policy" }).click();
    await expect(page).toHaveURL(/\/privacy$/);
    await expect(
      page.getByRole("heading", { name: "Privacy policy", level: 1 }),
    ).toBeVisible();
    await expect(
      page.getByText("and we never sell your data or show you ads."),
    ).toBeVisible();

    await page.goto("/start");
    await page.getByRole("button", { name: "Email me a link" }).first().click();
    const dialogLink = page
      .getByRole("dialog")
      .getByRole("link", { name: "Privacy policy (opens in a new tab)" });
    await expect(dialogLink).toHaveAttribute("href", "/privacy");
    await expect(dialogLink).toHaveAttribute("target", "_blank");
  });
});

test("a choice chip goes to the AI and doesn't end the period", async ({
  page,
}) => {
  await intake(page);
  await tap(page, "Nothing comes to mind");
  await send(page, "I had my gallbladder removed last year");
  await tap(page, "Not sure");
  await expect(log(page)).toContainText("I'll note it as not sure");
  await expect(log(page)).not.toContainText("· 30s");
});

test("the declaration panel builds from answers, and edits and undoes", async ({
  page,
}) => {
  await intake(page);
  await recordTonsils(page);
  await openPanel(page);
  await expect(
    page.getByText("0 of 5 periods done · 1 item recorded"),
  ).toBeVisible();
  await expect(page.getByText("Around age 8 · Surgery")).toBeVisible();

  await page.getByRole("button", { name: "Edit Tonsils removed" }).click();
  await page.getByLabel("When").fill("2001");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("2001 · Surgery")).toBeVisible();

  await page.getByRole("button", { name: "Remove Tonsils removed" }).click();
  await expect(
    page.getByText("0 items recorded", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(
    page.getByText("1 item recorded", { exact: false }),
  ).toBeVisible();
});

test("changing a date moves the line to the right period", async ({ page }) => {
  await intake(page);
  await recordTonsils(page);
  await openPanel(page);
  await page.getByRole("button", { name: "Edit Tonsils removed" }).click();
  await page.getByLabel("When").fill("2025");
  await page.getByRole("button", { name: "Save" }).click();
  const thirties = page
    .getByRole("tabpanel")
    .locator("[data-state]", { hasText: "30s" })
    .first();
  await expect(thirties).toContainText("Tonsils removed");
  await expect(thirties).toContainText("2025 · Surgery");
});

for (const { width, name, dialog } of [
  { width: 1280, name: "column", dialog: false },
  { width: 900, name: "drawer", dialog: true },
  { width: 400, name: "sheet", dialog: true },
]) {
  test(`the panel opens as a ${name} and returns focus`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await intake(page);
    await openPanel(page);
    await expect(
      page.getByRole("heading", { name: "Your declaration" }),
    ).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(dialog ? 1 : 0);
    if (dialog) await page.keyboard.press("Escape");
    else await page.getByRole("button", { name: "Close declaration" }).click();
    await expect(
      page.getByRole("heading", { name: "Your declaration" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Your declaration" }),
    ).toBeFocused();
  });
}

test("the menu closes on outside tap and Escape, and Start over confirms", async ({
  page,
}) => {
  await intake(page);
  const more = page.getByRole("button", { name: "More options" });
  await more.click();
  await page.mouse.click(5, 300);
  await expect(page.getByRole("button", { name: "Start over" })).toHaveCount(0);

  await more.click();
  await page.keyboard.press("Escape");
  await expect(more).toBeFocused();

  await more.click();
  await page.getByRole("button", { name: "Start over" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel" })
    .click();
  await expect(log(page)).toContainText("Priya");

  await page.getByRole("button", { name: "Delete my data" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
  await expect(log(page)).not.toContainText("Priya");
});

test("the email dialog validates, shows where it went, and later cards say so", async ({
  page,
}) => {
  await intake(page, "19");
  await page.getByRole("button", { name: "Email me a link" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Send link" }).click();
  await expect(dialog).toContainText("Enter an email like name@example.com");

  await dialog.getByLabel("Email").fill("priya@tathiq.test");
  await dialog.getByRole("button", { name: "Send link" }).click();
  await expect(dialog).toContainText("Sent to priya@tathiq.test");
  await dialog.getByRole("button", { name: "Done" }).click();

  await tap(page, "Nothing comes to mind");
  await tap(page, "Nothing comes to mind");
  await sayNoToCheck(page);
  await expect(log(page)).toContainText("A link was sent to priya@tathiq.test");
  await expect(
    log(page).getByRole("button", { name: "Send again" }),
  ).toBeVisible();
});

test("clicking inside a dialog's padding keeps it open and the typed email", async ({
  page,
}) => {
  await page.goto("/start");
  await page.getByRole("button", { name: "Email me a link" }).first().click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Email").fill("a@tathiq.test");
  await dialog.click({ position: { x: 4, y: 4 } });
  await expect(dialog.getByLabel("Email")).toHaveValue("a@tathiq.test");
});

test("Delete my data also clears what was being typed", async ({ page }) => {
  await intake(page);
  await answerBox(page).fill("something private");
  await page.getByRole("button", { name: "Delete my data" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete" })
    .click();
  await expect(answerBox(page)).toHaveValue("");
});

test("keyboard focus stays useful after Remove, Undo and closing the menu's dialog", async ({
  page,
}) => {
  await intake(page);
  await recordTonsils(page);
  await openPanel(page);
  await page.getByRole("button", { name: "Remove Tonsils removed" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toBeFocused();
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Edit Tonsils removed" }).click();
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("button", { name: "Edit Tonsils removed" }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  const close = page.getByRole("button", { name: "Close declaration" });
  if (await close.count()) await close.click();

  const more = page.getByRole("button", { name: "More options" });
  await more.click();
  await page.getByRole("button", { name: "Start over" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Cancel" })
    .click();
  await expect(more).toBeFocused();
});

test("two removals can each be undone", async ({ page }) => {
  await intake(page);
  await recordTonsils(page);
  await tap(page, "Nothing else");
  await send(page, "I had dengue in 2019");
  await expect(log(page)).toContainText("Saved · Dengue");
  await openPanel(page);
  await page.getByRole("button", { name: "Remove Dengue" }).click();
  await page.getByRole("tab", { name: "Priya" }).click();
  await page.getByRole("button", { name: "Remove Tonsils removed" }).click();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).first().click();
  await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(1);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(
    page.getByText("2 items recorded", { exact: false }),
  ).toBeVisible();
});

test.describe("saving and resume", () => {
  test("coming back shows Welcome back first, hiding the answers", async ({
    page,
  }) => {
    await intake(page);
    await recordTonsils(page);
    await page.reload();

    await expect(
      page.getByRole("heading", { name: "Welcome back" }),
    ).toBeVisible();
    await expect(
      page.getByText("You were declaring for 1 person"),
    ).toBeVisible();
    await expect(page.getByText("last saved today")).toBeVisible();
    const html = await page.content();
    expect(html).not.toContain("Tonsils");
    expect(html).not.toContain("Priya");
    await expect(
      page.getByRole("button", { name: "Continue where I left off" }),
    ).toBeFocused();

    await page
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await expect(log(page)).toContainText("Welcome back, Priya");
    await expect(log(page)).toContainText("Saved · Tonsils removed");
    await expect(
      log(page).getByRole("button", { name: "Nothing else" }),
    ).toBeVisible();

    await openPanel(page);
    await expect(page.getByText("Around age 8 · Surgery")).toBeVisible();
  });

  test("the session cookie is HttpOnly, Secure, Lax and lasts 30 days", async ({
    page,
    context,
  }) => {
    await intake(page);
    const cookie = (await context.cookies()).find(
      ({ name }) => name === "tathiq_session",
    );
    expect(cookie).toMatchObject({
      httpOnly: true,
      secure: true,
      sameSite: "Lax",
    });
    const days = (cookie!.expires - Date.now() / 1000) / 86400;
    expect(days).toBeGreaterThan(29);
    expect(days).toBeLessThanOrEqual(30);
  });

  test("a panel edit survives a reload", async ({ page }) => {
    await intake(page);
    await recordTonsils(page);
    await openPanel(page);
    await page.getByRole("button", { name: "Edit Tonsils removed" }).click();
    await page.getByLabel("When").fill("2025");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("2025 · Surgery")).toBeVisible();
    await page.reload();
    await page
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await openPanel(page);
    const thirties = page
      .getByRole("tabpanel")
      .locator("[data-state]", { hasText: "30s" })
      .first();
    await expect(thirties).toContainText("2025 · Surgery");
  });

  test("leaving while Tathiq is thinking loses nothing", async ({ page }) => {
    await intake(page);
    await page.route("**/start", async (route) => {
      const actionBody = route.request().postData() ?? "";
      if (route.request().method() === "POST" && actionBody === "[]") {
        await route.abort();
        return;
      }
      await route.continue();
    });
    await send(page, "I had dengue in 2019");
    await expect(log(page)).toContainText("Couldn't get a reply");
    await page.unroute("**/start");
    await page.reload();
    await page
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await expect(log(page)).toContainText("Saved · Dengue");
    await expect(
      log(page).getByRole("button", { name: "Nothing else" }),
    ).toBeVisible();
  });

  test("a second tab that's out of date is told, and can reload", async ({
    page,
    context,
  }) => {
    await intake(page);
    const second = await context.newPage();
    await second.goto("/start");
    await second
      .getByRole("button", { name: "Continue where I left off" })
      .click();
    await expect(log(second)).toContainText("Welcome back, Priya");

    await send(page, "I had dengue in 2019");
    await expect(page.getByText("updated in another tab")).toBeVisible();
    await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
  });

  test("Start a new one keeps going fresh without the old answers", async ({
    page,
  }) => {
    await intake(page);
    await page.reload();
    await page.getByRole("button", { name: "Start a new one" }).click();
    await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
    await expect(log(page)).not.toContainText("Priya");
    await page.reload();
    await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
  });

  test("Delete it removes the session after confirming", async ({ page }) => {
    await intake(page);
    await page.reload();
    await page.getByRole("button", { name: "Delete it" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete" })
      .click();
    await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
  });

  test("blocked cookies are explained on the first answer", async ({
    page,
    context,
  }) => {
    await page.goto("/start");
    await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
    // Agreeing is the first thing saved, so it's where a blocked cookie shows up.
    await page.route("**/start", async (route) => {
      if (route.request().method() !== "POST") return route.continue();
      const response = await route.fetch();
      await context.clearCookies();
      const headers = { ...response.headers() };
      delete headers["set-cookie"];
      return route.fulfill({ response, headers });
    });
    await tap(page, "I agree, let's begin");
    await expect(
      page.getByText("Your browser is blocking saving"),
    ).toBeVisible();
    await expect(log(page)).toContainText("Not sent");
  });

  test("a session deleted elsewhere says so, and offers Reload", async ({
    page,
    context,
  }) => {
    await openChat(page);
    await send(page, "34");
    await expect(log(page)).toContainText("And your gender?");
    await context.clearCookies();
    await tap(page, "Female");
    await expect(page.getByText("no longer saved here")).toBeVisible();
    await expect(page.getByRole("button", { name: "Reload" })).toBeVisible();
  });

  test("a second tab with no session can't pull answers without Welcome back", async ({
    page,
    context,
  }) => {
    const stale = await context.newPage();
    await stale.goto("/start");
    await expect(stale.getByRole("heading", { name: "Hello" })).toBeVisible();
    await intake(page);
    await stale
      .getByRole("button", { name: "Email me a link" })
      .first()
      .click();
    const dialog = stale.getByRole("dialog");
    await dialog.getByLabel("Email").fill("a@tathiq.test");
    await dialog.getByRole("button", { name: "Send link" }).click();
    await expect(stale.getByText("updated in another tab")).toBeVisible();
    await expect(log(stale)).not.toContainText("Priya");
  });

  test("a retry after a lost response isn't mistaken for another tab", async ({
    page,
  }) => {
    await intake(page);
    let dropped = false;
    await page.route("**/start", async (route) => {
      if (route.request().method() === "POST" && !dropped) {
        dropped = true;
        await route.fetch();
        return route.abort();
      }
      return route.continue();
    });
    await send(page, "I had dengue in 2019");
    await expect(log(page)).toContainText("Not sent");
    await log(page).getByRole("button", { name: "Try again" }).click();
    await expect(log(page)).toContainText("Saved · Dengue");
  });
});

test("typed text stays when a message can't be sent, and long text is explained", async ({
  page,
}) => {
  await openChat(page);
  await answerBox(page).fill("x".repeat(4001));
  await expect(page.getByText("a little long for one message")).toBeVisible();
  // Forced, because the button is marked disabled and a real tap can still land on it.
  await page.getByRole("button", { name: "Send" }).click({ force: true });
  await expect(answerBox(page)).toHaveValue("x".repeat(4001));
});

test("a failed reply keeps the answer and can be tried again", async ({
  page,
}) => {
  await intake(page);
  await send(page, "__fail__");
  await expect(log(page)).toContainText(
    "Couldn't get a reply. Your answer is saved.",
  );
  await expect(log(page)).toContainText("__fail__");
  await expect(
    log(page).getByRole("button", { name: "Try again" }),
  ).toBeVisible();
});

test("a message that can't be sent stays, then sends when the connection is back", async ({
  page,
}) => {
  await intake(page);
  await page.route("**/start", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue(),
  );
  await send(page, "I had dengue in 2019");
  await expect(log(page)).toContainText("Not sent");
  await page.unroute("**/start");
  await log(page).getByRole("button", { name: "Try again" }).click();
  await expect(log(page)).toContainText("Saved · Dengue");
});

test("a slow reply says so, then offers to try again", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "timing is the same at every width",
  );
  test.setTimeout(45_000);
  await intake(page);
  await send(page, "__slow__");
  await expect(page.getByText("Thinking", { exact: true })).toBeVisible();
  await expect(page.getByText("Still thinking")).toBeVisible({
    timeout: 10_000,
  });
  await expect(
    log(page).getByRole("button", { name: "Try again" }),
  ).toBeVisible({
    timeout: 14_000,
  });
});

test("scrolling up stops the thread following, and Latest brings you back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 400, height: 500 });
  await intake(page);
  for (const text of ["one", "two"]) {
    await send(page, `I had ${text} long answer about my health`);
    await expect(log(page)).toContainText(`I had ${text} long`);
    await expect(
      log(page).getByRole("button", { name: "Nothing else" }),
    ).toBeVisible();
  }
  const scroller = log(page).locator("..");
  await scroller.evaluate((el) => el.scrollTo({ top: 0 }));
  const latest = page.getByRole("button", { name: "Latest" });
  await expect(latest).toBeVisible();
  await latest.click();
  await expect(latest).toHaveCount(0);
});

test("text size is remembered and nothing overflows at 360px and 130%", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 700 });
  await intake(page);
  const larger = page.getByRole("button", { name: "Larger text" });
  await expect(
    page.getByRole("button", { name: "More options" }),
  ).toBeInViewport({
    ratio: 1,
  });
  await larger.click();
  await larger.click();
  await expect(larger).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "More options" }),
  ).toBeInViewport({
    ratio: 1,
  });
  await expect(page.locator("html")).toHaveCSS("font-size", "20.8px");
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await page.reload();
  await expect(page.locator("html")).toHaveCSS("font-size", "20.8px");
  await expect(
    page.getByRole("heading", { name: "Welcome back" }),
  ).toBeVisible();
  expect(await overflow()).toBeLessThanOrEqual(0);
});

test("Enter sends on desktop and adds a line on phones", async ({
  page,
}, testInfo) => {
  await openChat(page);
  await answerBox(page).fill("34");
  await answerBox(page).press("Enter");
  if (testInfo.project.name === "desktop") {
    await expect(log(page)).toContainText("And your gender?");
  } else {
    await expect(answerBox(page)).toHaveValue("34\n");
  }
});

test("no accessibility violations on the start screen and with the panel open", async ({
  page,
}) => {
  await page.goto("/start");
  await expect(page.getByRole("heading", { name: "Hello" })).toBeVisible();
  // Messages fade in over 200ms. Checked mid-fade, text reads as lighter than it is.
  await page.waitForTimeout(400);
  const start = await new AxeBuilder({ page }).analyze();
  expect(start.violations).toEqual([]);
  await tap(page, "I agree, let's begin");
  await send(page, "34");
  await tap(page, "Female");
  await send(page, "Priya");
  await recordTonsils(page);
  await openPanel(page);
  await expect(
    page.getByRole("heading", { name: "Your declaration" }),
  ).toBeVisible();
  await page.waitForTimeout(1700);
  const open = await new AxeBuilder({ page }).analyze();
  expect(open.violations).toEqual([]);
});

test.describe("with reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("the lattice is still and messages don't animate", async ({ page }) => {
    await intake(page);
    await send(page, "__slow__");
    const dot = page.locator("[role=log] span[aria-hidden] i").first();
    await expect(dot).toHaveCSS("animation-name", "none");
    await expect(dot).toHaveCSS("opacity", "0.5");
  });
});
