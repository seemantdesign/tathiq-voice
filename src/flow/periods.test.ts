import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { answerStep, createInitialState } from "./engine";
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
