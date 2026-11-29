import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { encodeWav } from "@/voice/wav";

const clip = () => Buffer.from(encodeWav(new Float32Array(160).fill(0.5)));
const speakWithSarvam = vi.fn<(text: string) => Promise<Buffer>>();
const speakWithAzure = vi.fn<(text: string) => Promise<Buffer>>();
vi.mock("./sarvam", () => ({ speakWithSarvam }));
vi.mock("./azure", () => ({ speakWithAzure }));
vi.mock("@/server/log", () => ({ logServerError: () => undefined }));

// Fresh each test: the module remembers when Sarvam last failed.
const load = async () => {
  vi.resetModules();
  return (await import("./voice")).speakAloud;
};

describe("Tathiq's voice", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("SARVAM_API_KEY", "sarvam-test");
    vi.stubEnv("AZURE_SPEECH_KEY", "azure-test");
    vi.stubEnv("AZURE_SPEECH_REGION", "centralindia");
    speakWithSarvam.mockReset().mockImplementation(async () => clip());
    speakWithAzure.mockReset().mockImplementation(async () => clip());
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it("is Sarvam's when it works", async () => {
    const speakAloud = await load();
    await speakAloud("How old are you?");
    expect(speakWithSarvam).toHaveBeenCalledWith("How old are you?");
    expect(speakWithAzure).not.toHaveBeenCalled();
  });

  it("is Azure's when Sarvam fails, for a while, so a reply never mixes voices", async () => {
    const speakAloud = await load();
    speakWithSarvam.mockRejectedValueOnce(new Error("402 out of credit"));
    await speakAloud("First part of a reply.");
    expect(speakWithAzure).toHaveBeenCalledWith("First part of a reply.");

    await speakAloud("Second part of it.");
    expect(speakWithSarvam).toHaveBeenCalledTimes(1);
    expect(speakWithAzure).toHaveBeenCalledTimes(2);

    // After the rest, Sarvam is tried again.
    vi.advanceTimersByTime(10 * 60 * 1000);
    await speakAloud("A later reply.");
    expect(speakWithSarvam).toHaveBeenCalledTimes(2);
  });

  it("is Azure's alone when only Azure is set", async () => {
    vi.stubEnv("SARVAM_API_KEY", "");
    const speakAloud = await load();
    await speakAloud("Thanks. And your gender?");
    expect(speakWithSarvam).not.toHaveBeenCalled();
    expect(speakWithAzure).toHaveBeenCalled();
  });

  it("fails clearly when Sarvam fails and there's no backup", async () => {
    vi.stubEnv("AZURE_SPEECH_KEY", "");
    const speakAloud = await load();
    speakWithSarvam.mockRejectedValueOnce(new Error("402 out of credit"));
    await expect(speakAloud("How old are you?")).rejects.toThrow("402");
    expect(speakWithAzure).not.toHaveBeenCalled();
  });

  it("reuses a line already voiced", async () => {
    const speakAloud = await load();
    await speakAloud("How old are you?");
    await speakAloud("How old are you?");
    expect(speakWithSarvam).toHaveBeenCalledTimes(1);
  });
});
