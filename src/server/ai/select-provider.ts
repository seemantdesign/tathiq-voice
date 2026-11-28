import "server-only";
import { claudeProvider } from "./claude";
import { fakeProvider } from "./fake";
import type { AiProvider } from "./provider";
import { defaultAiProvider } from "@/server/keyless";

const PROVIDERS: Record<string, AiProvider> = {
  claude: claudeProvider,
  fake: fakeProvider,
};

export function selectProvider(): AiProvider {
  const provider = PROVIDERS[process.env.AI_PROVIDER || defaultAiProvider()];
  if (!provider) throw new Error("Unknown AI_PROVIDER");
  // It answers from a script and turns off rate limits, so it never serves real people.
  if (provider.name === "fake" && process.env.VERCEL_ENV === "production") {
    throw new Error("The scripted AI can't run in production");
  }
  return provider;
}
