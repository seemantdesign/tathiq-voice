import { afterEach, describe, expect, it, vi } from "vitest";
import {
  defaultAiProvider,
  emailLinksAvailable,
  usesMemoryStore,
  wisprAvailable,
} from "./keyless";

afterEach(() => vi.unstubAllEnvs());

const noKeys = () => {
  for (const name of [
    "SUPABASE_URL",
    "ANTHROPIC_API_KEY",
    "RESEND_API_KEY",
    "WISPR_API_KEY",
    "EMAIL_PROVIDER",
    "VERCEL_ENV",
    "TATHIQ_KEYLESS",
  ]) {
    vi.stubEnv(name, "");
  }
};

describe("keyless boot", () => {
  it("uses stand-ins when no keys are set", () => {
    noKeys();
    expect(usesMemoryStore()).toBe(true);
    expect(defaultAiProvider()).toBe("fake");
    expect(emailLinksAvailable()).toBe(false);
    expect(wisprAvailable()).toBe(false);
  });

  it("uses the real services when their keys are set", () => {
    noKeys();
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("ANTHROPIC_API_KEY", "set");
    vi.stubEnv("RESEND_API_KEY", "set");
    vi.stubEnv("WISPR_API_KEY", "set");
    expect(usesMemoryStore()).toBe(false);
    expect(defaultAiProvider()).toBe("claude");
    expect(emailLinksAvailable()).toBe(true);
    expect(wisprAvailable()).toBe(true);
  });

  it("never runs a stand-in on the live site, even when asked", () => {
    noKeys();
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("TATHIQ_KEYLESS", "1");
    expect(() => usesMemoryStore()).toThrow(/production/);
    expect(() => defaultAiProvider()).toThrow(/production/);
  });

  it("needs TATHIQ_KEYLESS=1 on any other production server", () => {
    noKeys();
    vi.stubEnv("NODE_ENV", "production");
    expect(() => usesMemoryStore()).toThrow(/TATHIQ_KEYLESS/);
    vi.stubEnv("TATHIQ_KEYLESS", "1");
    expect(usesMemoryStore()).toBe(true);
    expect(defaultAiProvider()).toBe("fake");
  });
});
