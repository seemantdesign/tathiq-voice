import { expect, test, type Page } from "@playwright/test";

// No real microphone or speakers in a test browser, so speech is replaced by stand-ins
// that the test controls: `__say` queues what the person "says" next, `__heard` records
// what Tathiq read aloud, and `__micStarts` counts each time listening began.
async function fakeSpeech(page: Page, { denied = false, speakMs = 50 } = {}) {
  await page.addInitScript(
    ({ deny, speakMs }) => {
      const scope = window as unknown as Record<string, unknown>;
      const say: string[] = [];
      const heard: string[] = [];
      scope.__say = say;
      scope.__heard = heard;
      scope.__micStarts = 0;
      class FakeRecognition {
        onresult: ((event: unknown) => void) | null = null;
        onerror: ((event: { error: string }) => void) | null = null;
        onend: (() => void) | null = null;
        start() {
          scope.__micStarts = (scope.__micStarts as number) + 1;
          if (deny) {
            setTimeout(() => this.onerror?.({ error: "not-allowed" }), 50);
            return;
          }
          const text = say.shift();
          if (text) {
            setTimeout(
              () =>
                this.onresult?.({
                  results: [{ isFinal: true, 0: { transcript: text } }],
                }),
              100,
            );
          }
        }
        stop() {}
        abort() {}
      }
      scope.SpeechRecognition = FakeRecognition;
      scope.webkitSpeechRecognition = FakeRecognition;
      speechSynthesis.speak = (utterance) => {
        if (utterance.text.trim()) heard.push(utterance.text);
        setTimeout(() => utterance.onstart?.(new Event("start") as never), 0);
        setTimeout(() => utterance.onend?.(new Event("end") as never), speakMs);
      };
    },
    { deny: denied, speakMs },
  );
}

const say = (page: Page, text: string) =>
  page.evaluate((words) => {
    (window as unknown as { __say: string[] }).__say.push(words);
  }, text);
const heard = (page: Page) =>
  page.evaluate(() => (window as unknown as { __heard: string[] }).__heard);
const micStarts = (page: Page) =>
  page.evaluate(
    () => (window as unknown as { __micStarts: number }).__micStarts,
  );

async function startInEnglish(page: Page) {
  await page.goto("/start");
  await page.getByRole("button", { name: "English", exact: true }).click();
}

test("the language comes first, and the mic waits for consent", async ({
  page,
}) => {
  await fakeSpeech(page);
  await page.goto("/start");
  await expect(
    page.getByRole("heading", { name: "Which language will you speak?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "English", exact: true }).click();
  // The privacy note is read out, but nothing listens before "I agree" is tapped.
  await expect
    .poll(() => heard(page))
    .toContainEqual(expect.stringContaining("Before we begin"));
  await expect(
    page.getByText("Use headphones if others are around."),
  ).toBeVisible();
  expect(await micStarts(page)).toBe(0);
  await page.getByRole("button", { name: "I agree, let's begin" }).click();
  await expect.poll(() => micStarts(page)).toBe(1);
});

test("I agree appears once Tathiq says to tap, and that's said only once", async ({
  page,
}) => {
  // Each sentence takes a moment to say, so the button can be checked meanwhile.
  await fakeSpeech(page, { speakMs: 700 });
  await startInEnglish(page);
  const voice = page.getByRole("region", { name: "Voice conversation" });
  const agree = voice.getByRole("button", { name: "I agree, let's begin" });
  await expect
    .poll(() => heard(page))
    .toContainEqual(expect.stringContaining("Before we begin"));
  await expect(agree).toHaveCount(0);
  await expect(agree).toBeVisible({ timeout: 15_000 });
  await page.waitForTimeout(3000);
  const prompts = (await heard(page)).filter((line) =>
    line.includes("please tap"),
  );
  expect(prompts).toHaveLength(1);
  expect(await micStarts(page)).toBe(0);
});

test("asks for the mic on the language tap, and says so while it waits to listen", async ({
  page,
}) => {
  await fakeSpeech(page);
  // The browser's "Allow microphone?" box is open and hasn't been answered.
  await page.addInitScript(() => {
    const scope = window as unknown as { __micAsks: number };
    scope.__micAsks = 0;
    navigator.mediaDevices.getUserMedia = () => {
      scope.__micAsks += 1;
      return new Promise(() => undefined);
    };
    navigator.permissions.query = async () =>
      ({
        state: "prompt",
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as PermissionStatus;
  });
  await startInEnglish(page);
  expect(
    await page.evaluate(
      () => (window as unknown as { __micAsks: number }).__micAsks,
    ),
  ).toBeGreaterThan(0);
  // The mic is only used after agreeing, so that's when the label shows.
  await page.getByRole("button", { name: "I agree, let's begin" }).click();
  await expect(
    page
      .getByRole("region", { name: "Voice conversation" })
      .getByText("Allow the microphone in your browser to talk to Tathiq"),
  ).toBeVisible();
});

test("a spoken answer is sent after the pause, like a typed one", async ({
  page,
}) => {
  await fakeSpeech(page);
  await startInEnglish(page);
  await say(page, "34");
  await page.getByRole("button", { name: "I agree, let's begin" }).click();
  await expect
    .poll(() => heard(page))
    .toContain("Thank you. To begin, how old are you?");
  // After the pause, the spoken "34" is sent and Tathiq moves on.
  await expect.poll(() => heard(page)).toContain("Thanks. And your gender?");
  await expect(page.getByRole("button", { name: "Female" })).toBeVisible();

  // The transcript is the same thread as the text chat.
  await page.getByRole("button", { name: "Show transcript" }).click();
  await expect(page.getByText("34", { exact: true })).toBeVisible();
});

test("after a turn with nothing understood, it listens again", async ({
  page,
}) => {
  await fakeSpeech(page);
  await startInEnglish(page);
  // Only punctuation comes back, which isn't an answer.
  await say(page, ".");
  await say(page, "34");
  await page.getByRole("button", { name: "I agree, let's begin" }).click();
  await expect.poll(() => heard(page)).toContain("Thanks. And your gender?");
  // Listening starts again once the question has been read.
  await expect.poll(() => micStarts(page)).toBe(3);
});

test("the keyboard leads to typing, and the mic leads back", async ({
  page,
}) => {
  await fakeSpeech(page);
  await startInEnglish(page);
  await page.getByRole("button", { name: "Type instead" }).click();
  const composer = page.getByRole("textbox", { name: "Your answer" });
  await expect(composer).toBeVisible();
  await expect(page.getByRole("button", { name: "Type instead" })).toBeHidden();
  await page.getByRole("button", { name: "Back to voice" }).click();
  await expect(
    page.getByRole("button", { name: "Type instead" }),
  ).toBeVisible();
  await expect(composer).toBeHidden();
});

test("a mic blocked before agreeing is said straight away", async ({
  page,
}) => {
  await fakeSpeech(page);
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Blocked", "NotAllowedError"));
  });
  await startInEnglish(page);
  await expect(
    page.getByRole("alert").filter({ hasText: "The microphone is blocked" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Try voice again" }),
  ).toBeVisible();
});

test("the language is remembered, and can be changed before starting", async ({
  page,
}) => {
  await fakeSpeech(page);
  await startInEnglish(page);
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Start in English" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Change language" }).click();
  await expect(
    page.getByRole("button", { name: "English", exact: true }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: /हिन्दी/ })).toBeDisabled();
});

test("a blocked mic falls back to typing with a way to retry", async ({
  page,
}) => {
  await fakeSpeech(page, { denied: true });
  await startInEnglish(page);
  await page.getByRole("button", { name: "I agree, let's begin" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "The microphone is blocked" }),
  ).toBeVisible();
  await expect(
    page.getByRole("textbox", { name: "Your answer" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Try voice again" }),
  ).toBeVisible();
});

test("a reply that fails can be retried without leaving voice", async ({
  page,
}) => {
  await fakeSpeech(page);
  await startInEnglish(page);
  // Each spoken turn starts listening again, so the whole intake can be queued.
  for (const words of ["34", "female", "skip", "__fail__"]) {
    await say(page, words);
  }
  await page.getByRole("button", { name: "I agree, let's begin" }).click();
  const voice = page.getByRole("region", { name: "Voice conversation" });
  await expect(
    voice.getByText("Couldn't get a reply. Your answer is saved."),
  ).toBeVisible();
  await expect(voice.getByRole("button", { name: "Try again" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Type instead" }),
  ).toBeVisible();
});

test("the orb is the magic rings where WebGL2 works", async ({ page }) => {
  await fakeSpeech(page);
  await startInEnglish(page);
  const webgl2 = await page.evaluate(() =>
    Boolean(document.createElement("canvas").getContext("webgl2")),
  );
  test.skip(!webgl2, "This test browser has no WebGL2");
  await expect(page.locator('[data-rings="true"] canvas')).toHaveCount(1);
});

test("without WebGL2 the plain orb is used, with no motion when reduced", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // A phone without WebGL2.
  await page.addInitScript(() => {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (type === "webgl2") return null;
      return (getContext as (...args: unknown[]) => unknown).call(
        this,
        type,
        ...rest,
      );
    } as typeof getContext;
  });
  await fakeSpeech(page);
  await startInEnglish(page);
  await expect(page.locator('[data-rings="true"]')).toHaveCount(0);
  const ring = page.locator("[data-phase] i").first();
  await expect(ring).toHaveCSS("animation-name", "none");
});
