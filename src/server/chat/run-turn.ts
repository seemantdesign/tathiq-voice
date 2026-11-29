import "server-only";
import { buildTurnContext } from "@/flow/context";
import { answerStep, applyTurn, needsAi } from "@/flow/engine";
import { logServerError } from "@/server/log";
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
  const moveOn = answer.action === "end-period";
  const context = buildTurnContext(state, answer.text, moveOn);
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
    // Moving on always ends the period: only the AI's next question is used.
    return applyTurn(
      state,
      answer.text,
      moveOn
        ? {
            ...turn,
            reply: "",
            stepComplete: true,
            probing: false,
            addPerson: undefined,
          }
        : turn,
    );
  } catch (error) {
    await logAiCall(sessionId, {
      ...log,
      raw: error instanceof UnusableReplyError ? error.raw : undefined,
      durationMs: Date.now() - started,
      error: error instanceof Error ? error.message : "Unknown error",
    });
    // Moving on never waits on the AI: the app asks its own question instead.
    if (moveOn) {
      logServerError("runTurn: moving on without the AI", error);
      return answerStep(state, answer);
    }
    throw error;
  }
}
