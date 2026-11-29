import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { answerStep, applyTurn, createInitialState } from "./engine";
import { keyHoldingAge, periodKeyForWhen, periodsForAge } from "./periods";
import type { Answer, FlowState, NewFinding } from "./types";

const { chat } = copy;

const intake = (age: string) => {
  let state = answerStep(createInitialState(), { text: chat.consent.agree });
  for (const text of [age, "Female", "Meera"]) {
    state = answerStep(state, { text });
  }
  return state;
};
const lastLine = (state: FlowState) =>
  state.messages.findLast((message) => message.kind === "tathiq");
const nothing = {
  text: chat.nothingComesToMind,
  action: "end-period",
} as Answer;

describe("age ranges", () => {
  const keys = (age: number) =>
    periodsForAge(age, "ages").map(({ key }) => key);

  it("uses childhood, the teens, then each decade, then right now", () => {
    expect(keys(34)).toEqual([
      "ages-0-12",
      "ages-13-19",
      "ages-20-29",
      "ages-30-39",
      "right-now",
    ]);
    expect(keys(61).at(-2)).toBe("ages-60-69");
    expect(keys(20).at(-2)).toBe("ages-20-29");
  });

  it("ends the last range at today when it isn't over yet", () => {
    const [last] = periodsForAge(34, "ages").slice(-2);
    expect(last).toMatchObject({ from: 30, to: 34, untilNow: true });
    const done = periodsForAge(39, "ages").at(-2);
    expect(done).toMatchObject({ from: 30, to: 39, untilNow: false });
  });

  it("handles a child", () => {
    expect(keys(8)).toEqual(["ages-0-12", "right-now"]);
    expect(keys(15)).toEqual(["ages-0-12", "ages-13-19", "right-now"]);
  });

  it("files a date under the range it falls in", () => {
    const file = (when: string) => periodKeyForWhen(when, 34, 2026, "ages");
    expect(file("2025")).toBe("ages-30-39");
    expect(file("when I was 27")).toBe("ages-20-29");
    expect(file("Around age 3")).toBe("ages-0-12");
    expect(file("in school")).toBe("ages-0-12");
    expect(file("as a teenager")).toBe("ages-13-19");
    expect(file("next year")).toBeNull();
  });

  it("finds the range holding an age from the keys alone", () => {
    expect(keyHoldingAge(keys(45), 40)).toBe("ages-40-49");
    expect(keyHoldingAge(["growing-up", "20s", "30s"], 34)).toBe("30s");
  });
});

describe("questions for age ranges", () => {
  it("names each stage, without years", () => {
    let state = intake("34");
    expect(lastLine(state)).toMatchObject({
      text: "Let's start with your childhood, up to age 12. Anything health-related come to mind, big or small?",
    });
    state = answerStep(state, nothing);
    expect(lastLine(state)).toMatchObject({
      text: "What about your teens, 13 to 19? Anything health-related come to mind, big or small?",
    });
    state = answerStep(state, nothing);
    expect(lastLine(state)).toMatchObject({
      text: "What about your 20s? Anything health-related come to mind, big or small?",
    });
  });

  it("labels them for dividers and review", () => {
    const [childhood, teens, twenties] = periodsForAge(34, "ages");
    expect(chat.periodLabel(childhood)).toBe("Childhood (0–12)");
    expect(chat.periodLabel(teens)).toBe("Teens (13–19)");
    expect(chat.periodLabel(twenties)).toBe("20s");
  });
});

describe("answers given out of order", () => {
  const recorded = (condition: string, periodKey: string): NewFinding => ({
    personId: "p1",
    periodKey,
    condition,
    when: "",
    notes: "",
    needsDetail: false,
  });

  it("acknowledges what was already said when it reaches that period", () => {
    // Asked about childhood, they talk about recent years instead.
    let state = applyTurn(
      intake("33"),
      "Last year a hernia surgery, 2 years ago typhoid, diabetes 4 years ago",
      {
        reply: "Noted, we'll come back to those. Anything from childhood?",
        newFindings: [
          recorded("Hernia surgery", "ages-30-39"),
          recorded("Typhoid", "ages-30-39"),
          recorded("Diabetes", "ages-20-29"),
        ],
        removeFindingIds: [],
        stepComplete: false,
        probing: true,
      },
    );
    // Childhood and the teens.
    state = answerStep(answerStep(state, nothing), nothing);
    expect(lastLine(state)).toMatchObject({
      text: "Now, your 20s. You've already told me about diabetes. Anything else from then, big or small?",
    });
    // "Nothing else" goes to the AI here, so it can ask about missing details first.
    expect(state.chips).toEqual([
      { label: chat.nothingElse, action: "answer" },
    ]);
    state = answerStep(state, nothing);
    expect(lastLine(state)).toMatchObject({
      text: "Now, your 30s. You've already told me about hernia surgery and typhoid. Anything else from then, big or small?",
    });
  });

  it("asks as usual when nothing was said about the period yet", () => {
    expect(lastLine(intake("33"))?.text).not.toContain("already told me");
  });
});

describe("the Move on chip", () => {
  const offer = {
    reply: "Got it. Anything more from then, or shall we move on?",
    newFindings: [],
    removeFindingIds: [],
    stepComplete: false,
    probing: true,
    choices: [chat.moveOn],
  };
  const label = (state: FlowState) => state.chips.map((chip) => chip.label);

  it("names the next period", () => {
    let state = intake("33");
    expect(label(applyTurn(state, "x", offer))).toEqual(["Move on to teens"]);
    state = answerStep(state, nothing);
    expect(label(applyTurn(state, "x", offer))).toEqual(["Move on to 20s"]);
    // At the 30s, the last range: right now comes next.
    state = answerStep(answerStep(state, nothing), nothing);
    expect(label(applyTurn(state, "x", offer))).toEqual([
      "Move on to right now",
    ]);
  });
});

describe("the conversation moving on", () => {
  const close = (nextQuestion?: string) => ({
    reply: "",
    newFindings: [],
    removeFindingIds: [],
    stepComplete: true,
    probing: false,
    ...(nextQuestion ? { nextQuestion } : {}),
  });

  it("uses the AI's own question for the next period when it gives one", () => {
    const state = applyTurn(
      intake("33"),
      "nothing really",
      close("Thanks for that. Moving on to your teens, anything from then?"),
    );
    expect(lastLine(state)).toMatchObject({
      text: "Thanks for that. Moving on to your teens, anything from then?",
    });
    // The app still decides the period, with its divider and chip.
    expect(
      state.messages.some(
        (m) => m.kind === "divider" && m.text.includes("Teens"),
      ),
    ).toBe(true);
    expect(state.chips.map((chip) => chip.label)).toEqual([
      chat.nothingComesToMind,
    ]);
  });

  it("asks its own question when the AI gives none", () => {
    const state = applyTurn(intake("33"), "nothing really", close());
    expect(lastLine(state)?.text).toContain("What about your teens");
  });
});

describe("right now, after medicines were mentioned", () => {
  it("names them and asks what else", () => {
    let state = applyTurn(intake("33"), "I take metformin for diabetes", {
      reply: "Noted.",
      newFindings: [
        {
          personId: "p1",
          periodKey: "ages-20-29",
          condition: "Diabetes",
          when: "2022",
          notes: "",
          needsDetail: false,
          medication: "Metformin, daily",
          status: "ongoing",
        },
      ],
      removeFindingIds: [],
      stepComplete: false,
      probing: false,
    });
    // Childhood, teens, 20s (diabetes told) and 30s, to right now.
    for (let period = 0; period < 4; period++) {
      state = answerStep(state, nothing);
    }
    expect(lastLine(state)?.text).toBe(
      "Last one for you: right now. You've told me about metformin for diabetes. Apart from that, are you taking any other medicines, having any ongoing treatment, or waiting on any test results?",
    );
  });
});
