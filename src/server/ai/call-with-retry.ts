import "server-only";
import type { AiCallResult, ProviderCall } from "./provider";
import { parseAiTurn } from "./turn-schema";

const ATTEMPTS = 2;
const RETRY_DELAY_MS = 1500;
export const CALL_TIMEOUT_MS = 40_000;

export class ProviderError extends Error {
  readonly retryable: boolean;

  constructor(provider: string, status: number) {
    super(`${provider} returned ${status}`);
    this.name = "ProviderError";
    this.retryable = status === 429 || status >= 500;
  }
}

// Carries the reply that couldn't be used, so it can be logged with its session.
export class UnusableReplyError extends Error {
  readonly raw: string;

  constructor(raw: string, cause: unknown) {
    super("The AI's reply couldn't be used", { cause });
    this.name = "UnusableReplyError";
    this.raw = raw;
  }
}

// One retry covers a passing network error or a reply that isn't usable. After that the
// person sees "Couldn't get a reply", and their answer is already saved.
export async function callWithRetry(
  call: () => Promise<ProviderCall>,
): Promise<AiCallResult> {
  for (let attempt = 1; ; attempt++) {
    try {
      const { raw, usage } = await call();
      try {
        return { turn: parseAiTurn(raw), raw, usage };
      } catch (cause) {
        throw new UnusableReplyError(raw, cause);
      }
    } catch (error) {
      const permanent = error instanceof ProviderError && !error.retryable;
      if (permanent || attempt >= ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}
