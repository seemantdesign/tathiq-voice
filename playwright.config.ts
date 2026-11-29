import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  // Each answer now makes real database calls.
  expect: { timeout: 15_000 },
  // Timers run late when many browsers share one machine, which caused false failures.
  workers: 1,
  timeout: 60_000,
  use: {
    baseURL: "http://localhost:3000",
    // Tathiq asks for the microphone on the language tap. Tests get a fake one that's
    // allowed, and fake speech recognition where they need words.
    permissions: ["microphone"],
    launchOptions: {
      args: [
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
      ],
    },
  },
  projects: [
    {
      name: "phone",
      use: {
        ...devices["Pixel 5"],
        viewport: { width: 360, height: 800 },
      },
    },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    // Tests use the scripted AI: no cost, and replies that never change.
    env: {
      AI_PROVIDER: "fake",
      EMAIL_PROVIDER: "fake",
      FAKE_EMAIL_OUTBOX: "test-results/outbox.jsonl",
      CRON_SECRET: "test-cron-secret",
      // Without .env.local the tests run on the in-memory store.
      TATHIQ_KEYLESS: "1",
      // Speech is faked in the browser, so no paid speech service is ever called,
      // even when a key is in .env.
      SARVAM_API_KEY: "",
      WISPR_API_KEY: "",
      AZURE_SPEECH_KEY: "",
      AZURE_SPEECH_REGION: "",
    },
    command: "npm run build && npm run start",
    url: "http://localhost:3000",
    // Never reuse a server, as one started by hand could be using the real, paid AI.
    reuseExistingServer: false,
  },
});
