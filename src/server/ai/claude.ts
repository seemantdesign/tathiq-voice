import "server-only";
import { buildUserMessage, SYSTEM_PROMPT } from "./prompt";
import type { AiProvider, ProviderCall, Usage } from "./provider";
import { aiTurnJsonSchema } from "./turn-schema";
import {
  CALL_TIMEOUT_MS,
  callWithRetry,
  ProviderError,
} from "./call-with-retry";

const MODEL = "claude-opus-5-5";
const MAX_TOKENS = 4000;

type ClaudeResponse = {
  stop_reason: string;
  content: { type: string; text?: string }[];
  usage: { input_tokens: number; output_tokens: number };
};

async function call(userMessage: string, model: string): Promise<ProviderCall> {
  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    signal: AbortSignal.timeout(CALL_TIMEOUT_MS),
    headers: {
      "content-type": "application/json",
      "x-api-key": process.env.ANTHROPIC_API_KEY ?? "",
      "anthropic-version": "2023-06-01",
      // If a safety check declines health wording, another model takes the turn.
      "anthropic-beta": "server-side-fallback-2026-07-01",
    },
    body: JSON.stringify({
      model,
      max_tokens: MAX_TOKENS,
      fallbacks: "default",
      // A short chat turn doesn't need deep reasoning, and people are waiting on it.
      output_config: {
        effort: "low",
        format: { type: "json_schema", schema: aiTurnJsonSchema },
      },
      system: [
        {
          type: "text",
          text: SYSTEM_PROMPT,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [{ role: "user", content: userMessage }],
    }),
  });
  if (!response.ok) throw new ProviderError("Claude", response.status);
  const data = (await response.json()) as ClaudeResponse;
  if (data.stop_reason === "refusal" || data.stop_reason === "max_tokens") {
    throw new Error(`Claude stopped early: ${data.stop_reason}`);
  }
  const usage: Usage = {
    inputTokens: data.usage.input_tokens,
    outputTokens: data.usage.output_tokens,
  };
  const raw = data.content.find(({ type }) => type === "text")?.text ?? "";
  return { raw, usage };
}

export const claudeProvider: AiProvider = {
  name: "claude",
  model: process.env.AI_MODEL ?? MODEL,
  turn(context) {
    const message = buildUserMessage(context, new Date().getFullYear());
    return callWithRetry(() => call(message, this.model));
  },
};
