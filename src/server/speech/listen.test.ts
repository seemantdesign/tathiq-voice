import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const transcribeWithWispr = vi.fn<() => Promise<string>>();
const transcribeWithSarvam = vi.fn<() => Promise<string>>();
const transcribeWithAzure = vi.fn<() => Promise<string>>();
vi.mock("./wispr", () => ({ transcribeWithWispr }));
vi.mock("./sarvam", () => ({ transcribeWithSarvam }));
vi.mock("./azure", () => ({ transcribeWithAzure }));
vi.mock("@/server/log", () => ({ logServerError: () => undefined }));

// Fresh each test: the module remembers when Sarvam last failed.
const load = async () => {
  vi.resetModules();
  const { transcribeTurn } = await import("./listen");
  return () => transcribeTurn("audio", "en", ["Male"]);
};

describe("listening", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("WISPR_API_KEY", "wispr-test");
    vi.stubEnv("SARVAM_API_KEY", "sarvam-test");
    vi.stubEnv("AZURE_SPEECH_KEY", "azure-test");
    vi.stubEnv("AZURE_SPEECH_REGION", "centralindia");
    transcribeWithWispr.mockReset().mockResolvedValue("from Wispr");
    transcribeWithSarvam.mockReset().mockResolvedValue("from Sarvam");
    transcribeWithAzure.mockReset().mockResolvedValue("from Azure");
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("goes to Wispr first", async () => {
    const listen = await load();
    expect(await listen()).toBe("from Wispr");
    expect(transcribeWithSarvam).not.toHaveBeenCalled();
  });

  it("goes down the line when one fails: Sarvam, then Azure", async () => {
    const listen = await load();
    transcribeWithWispr.mockRejectedValue(new Error("Wispr down"));
    transcribeWithSarvam.mockRejectedValueOnce(new Error("402"));
    expect(await listen()).toBe("from Azure");
  });

  it("skips Sarvam for a while after it fails", async () => {
    vi.stubEnv("WISPR_API_KEY", "");
    const listen = await load();
    transcribeWithSarvam.mockRejectedValueOnce(new Error("402"));
    expect(await listen()).toBe("from Azure");
    expect(await listen()).toBe("from Azure");
    expect(transcribeWithSarvam).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(10 * 60 * 1000);
    expect(await listen()).toBe("from Sarvam");
  });

  it("uses Azure alone when it's the only key", async () => {
    vi.stubEnv("WISPR_API_KEY", "");
    vi.stubEnv("SARVAM_API_KEY", "");
    const listen = await load();
    expect(await listen()).toBe("from Azure");
  });

  it("reports the last failure when every service fails", async () => {
    vi.stubEnv("AZURE_SPEECH_KEY", "");
    const listen = await load();
    transcribeWithWispr.mockRejectedValue(new Error("Wispr down"));
    transcribeWithSarvam.mockRejectedValue(new Error("402"));
    await expect(listen()).rejects.toThrow("402");
  });
});
