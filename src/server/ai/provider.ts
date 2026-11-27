import type { TurnContext } from "@/flow/context";
import type { AiTurn } from "@/flow/types";

export type Usage = { inputTokens: number; outputTokens: number };
export type ProviderCall = { raw: string; usage: Usage };
export type AiCallResult = { turn: AiTurn; raw: string; usage: Usage };

// The one interface every AI provider implements, so they can be swapped and compared.
export type AiProvider = {
  name: string;
  model: string;
  turn(context: TurnContext): Promise<AiCallResult>;
};
