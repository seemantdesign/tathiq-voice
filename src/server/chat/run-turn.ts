import "server-only";
import { buildTurnContext } from "@/flow/context";
import { answerStep, applyTurn, needsAi } from "@/flow/engine";
import type { Answer, FlowState } from "@/flow/types";
import { UnusableReplyError } from "@/server/ai/call-with-retry";
import type { AiProvider } from "@/server/ai/provider";
import { logAiCall } from "@/server/db/sessions";

export async function runTurn(
  sessionId: string,
  state: FlowState,
  answer: Answer,
  provider: AiProvider,
): Promise<FlowState> {
  if (!needsAi(state, answer)) return answerStep(state, answer);
  const context = buildTurnContext(state, answer.text);
  const started = Date.now();
  const log = { provider: provider.name, model: provider.model, context };
  try {
    const { turn, raw, usage } = await provider.turn(context);
    await logAiCall(sessionId, {
      ...log,
      raw,
      usage,
      durationMs: Date.now() - started,
    });
    return applyTurn(state, answer.text, turn);
  } catch (error) {
    await logAiCall(sessionId, {
      ...log,
      raw: error instanceof UnusableReplyError ? error.raw : undefined,
      durationMs: Date.now() - started,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    throw error;
  }
}
