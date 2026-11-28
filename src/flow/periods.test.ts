import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { answerStep, applyTurn, createInitialState } from "./engine";
import type { Answer, FlowState, NewFinding } from "./types";
import { keyHoldingAge, periodKeyForWhen, periodsForAge } from "./periods";

const { chat } = copy;

describe("age ranges", () => {
  const keys = (age: number) =>
    periodsForAge(age, "ages", 2026).map(({ key }) => key);

  it("uses 0–5, 6–11, 12–19, 20–25, then every five years, then right now", () => {
    expect(keys(34)).toEqual([
      "ages-0-5",
      "ages-6-11",
      "ages-12-19",
      "ages-20-25",
      "ages-26-30",
      "ages-31-35",
      "right-now",
    ]);
    expect(keys(30).at(-2)).toBe("ages-26-30");
    expect(keys(61).at(-2)).toBe("ages-61-65");
  });

  it("ends the last range at today when it isn't over yet", () => {
    const [last] = periodsForAge(34, "ages", 2026).slice(-2);
    expect(last).toMatchObject({
      from: 31,
      to: 34,
      untilNow: true,
      years: { from: 2023, to: 2026 },
    });
    const done = periodsForAge(30, "ages", 2026).at(-2);
    expect(done).toMatchObject({ from: 26, to: 30, untilNow: false });
  });

  it("names the calendar years each range covers", () => {
    const range = periodsForAge(34, "ages", 2026).find(
      ({ key }) => key === "ages-26-30",
    );
    expect(range).toMatchObject({ years: { from: 2018, to: 2022 } });
  });

  it("handles a young child", () => {
    expect(keys(3)).toEqual(["ages-0-5", "right-now"]);
  });

  it("files a date under the range it falls in", () => {
    const file = (when: string) => periodKeyForWhen(when, 34, 2026, "ages");
    expect(file("2025")).toBe("ages-31-35");
    expect(file("when I was 27")).toBe("ages-26-30");
    expect(file("Around age 3")).toBe("ages-0-5");
    expect(file("in school")).toBe("ages-6-11");
    expect(file("as a teenager")).toBe("ages-12-19");
    expect(file("next year")).toBeNull();
  });

  it("finds the range holding an age from the keys alone", () => {
    const ranges = keys(45);
    expect(keyHoldingAge(ranges, 40)).toBe("ages-36-40");
    expect(keyHoldingAge(["growing-up", "20s", "30s"], 34)).toBe("30s");
  });
});

describe("questions for age ranges", () => {
  const thisYear = new Date().getFullYear();
  const lastLine = (state: ReturnType<typeof createInitialState>) =>
    state.messages.findLast((message) => message.kind === "tathiq");

  it("asks each range with its ages and calendar years", () => {
    let state = answerStep(createInitialState(), { text: chat.consent.agree });
    for (const text of ["34", "Female", "Priya"]) {
      state = answerStep(state, { text });
    }
    const born = thisYear - 34;
    expect(lastLine(state)).toMatchObject({
      text: `Let's start with your early years, up to age 5, around ${born} to ${born + 5}. Anything health-related come to mind, big or small?`,
    });
    state = answerStep(state, {
      text: chat.nothingComesToMind,
      action: "end-period",
    });
    expect(lastLine(state)).toMatchObject({
      text: `What about when you were 6 to 11, around ${born + 6} to ${born + 11}? Anything health-related come to mind, big or small?`,
    });
  });
});

describe("answers given out of order", () => {
  const thisYear = new Date().getFullYear();
  const lastLine = (state: FlowState) =>
    state.messages.findLast((message) => message.kind === "tathiq");
  const recorded = (condition: string, periodKey: string): NewFinding => ({
    personId: "p1",
    periodKey,
    condition,
    when: "",
    notes: "",
    needsDetail: false,
  });

  it("acknowledges what was already said when it reaches that period", () => {
    let state = answerStep(createInitialState(), { text: chat.consent.agree });
    for (const text of ["33", "Female", "Meera"]) {
      state = answerStep(state, { text });
    }
    // Asked about early childhood, they talk about recent years instead.
    state = applyTurn(
      state,
      "Last year a hernia surgery, 2 years ago typhoid, diabetes 4 years ago",
      {
        reply:
          "Noted, we'll come back to those. Anything from your early years?",
        newFindings: [
          recorded("Hernia surgery", "ages-31-35"),
          recorded("Typhoid", "ages-31-35"),
          recorded("Diabetes", "ages-26-30"),
        ],
        removeFindingIds: [],
        stepComplete: false,
        probing: true,
      },
    );
    const nothing = { text: chat.nothingComesToMind, action: "end-period" };
    const born = thisYear - 33;
    // Early years, 6–11, 12–19 and 20–25.
    for (let range = 0; range < 4; range++) {
      state = answerStep(state, nothing as Answer);
    }
    expect(lastLine(state)).toMatchObject({
      text: `Now, when you were 26 to 30, around ${born + 26} to ${born + 30}. You've already told me about diabetes. Anything else from then, big or small?`,
    });
    // "Nothing else" goes to the AI here, so it can ask about missing details first.
    expect(state.chips).toEqual([
      { label: chat.nothingElse, action: "answer" },
    ]);
    state = answerStep(state, nothing as Answer);
    expect(lastLine(state)).toMatchObject({
      text: `Now, from age 31 until now, since around ${born + 31}. You've already told me about hernia surgery and typhoid. Anything else from then, big or small?`,
    });
  });

  it("asks as usual when nothing was said about the period yet", () => {
    let state = answerStep(createInitialState(), { text: chat.consent.agree });
    for (const text of ["33", "Female", "Meera"]) {
      state = answerStep(state, { text });
    }
    expect(lastLine(state)?.text).not.toContain("already told me");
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
  const start = (age: string) => {
    let state = answerStep(createInitialState(), { text: chat.consent.agree });
    for (const text of [age, "Female", "Meera"]) {
      state = answerStep(state, { text });
    }
    return state;
  };
  const label = (state: FlowState) => state.chips.map((chip) => chip.label);

  it("names the next period", () => {
    expect(label(applyTurn(start("33"), "x", offer))).toEqual([
      "Move on to 6–11",
    ]);
  });

  it("names a range that isn't over yet, and right now at the end", () => {
    let state = start("33");
    const nothing = { text: chat.nothingComesToMind, action: "end-period" };
    // Early years, 6–11, 12–19, 20–25: now asking about 26–30.
    for (let range = 0; range < 4; range++) {
      state = answerStep(state, nothing as Answer);
    }
    expect(label(applyTurn(state, "x", offer))).toEqual([
      "Move on to 31 to now",
    ]);
    state = answerStep(state, nothing as Answer);
    expect(label(applyTurn(state, "x", offer))).toEqual([
      "Move on to right now",
    ]);
  });
});
