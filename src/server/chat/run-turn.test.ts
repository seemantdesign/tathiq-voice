import { afterEach, describe, expect, it, vi } from "vitest";
import { copy } from "@/copy/en";
import { answerStep, createInitialState } from "@/flow/engine";
import type { AiTurn, FlowState } from "@/flow/types";
import type { AiProvider } from "@/server/ai/provider";
import { runTurn } from "./run-turn";

const { chat } = copy;
const moveOn = { text: chat.nothingComesToMind, action: "end-period" } as const;

afterEach(() => vi.unstubAllEnvs());

function intake(): FlowState {
  // No database in tests: the in-memory store takes the AI call log.
  vi.stubEnv("SUPABASE_URL", "");
  let state = answerStep(createInitialState(), { text: chat.consent.agree });
  for (const text of ["33", "Female", "Meera"]) {
    state = answerStep(state, { text });
  }
  return state;
}

const provider = (turn: () => AiTurn): AiProvider =>
  ({
    name: "stub",
    model: "stub",
    turn: async () => ({
      turn: turn(),
      raw: "",
      usage: { inputTokens: 0, outputTokens: 0 },
    }),
  }) as unknown as AiProvider;

// Something said about childhood, so moving on goes to the AI.
function withChildhoodLine(): FlowState {
  const state = intake();
  const person = state.people[0];
  return {
    ...state,
    findings: [
      {
        id: "f90",
        personId: person.id,
        periodKey: person.periods[0].key,
        condition: "Chickenpox",
        when: "Around age 6",
        notes: "",
        needsDetail: false,
      },
    ],
  };
}

const lastLine = (state: FlowState) =>
  state.messages.findLast((message) => message.kind === "tathiq")?.text;

describe("moving on from a period", () => {
  it("uses the AI's question for the next period", async () => {
    const next = await runTurn(
      "session",
      withChildhoodLine(),
      moveOn,
      provider(() => ({
        reply: "",
        newFindings: [],
        removeFindingIds: [],
        stepComplete: true,
        probing: false,
        nextQuestion: "Thanks. Now your teens, anything from then?",
      })),
    );
    expect(lastLine(next)).toBe("Thanks. Now your teens, anything from then?");
    expect(next.periodIndex).toBe(1);
  });

  it("always moves on, even if the AI asks about the same period", async () => {
    const next = await runTurn(
      "session",
      withChildhoodLine(),
      moveOn,
      provider(() => ({
        reply: "Are you sure, nothing at all as a child?",
        newFindings: [],
        removeFindingIds: [],
        stepComplete: false,
        probing: true,
      })),
    );
    expect(next.periodIndex).toBe(1);
    expect(lastLine(next)).toContain("What about your teens");
  });

  it("moves on with the app's own question when the AI fails", async () => {
    const next = await runTurn(
      "session",
      withChildhoodLine(),
      moveOn,
      provider(() => {
        throw new Error("Claude is down");
      }),
    );
    expect(next.periodIndex).toBe(1);
    expect(lastLine(next)).toContain("What about your teens");
  });
});
