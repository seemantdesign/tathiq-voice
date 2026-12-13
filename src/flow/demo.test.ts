import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { DEMO_LINES, nextDemoStep } from "./demo";
import { answerStep, createInitialState } from "./engine";
import type { FlowState } from "./types";

const { chat } = copy;
const say = (state: FlowState, ...texts: string[]) =>
  texts.reduce((current, text) => answerStep(current, { text }), state);
const atChildhood = () =>
  say(createInitialState(), chat.consent.agree, "34", "Male", chat.skip);

describe("nextDemoStep", () => {
  it("agrees, then gives age, gender and skips the name", () => {
    let state = createInitialState();
    expect(nextDemoStep(state, "chat")).toEqual({
      kind: "chip",
      label: chat.consent.agree,
    });
    state = say(state, chat.consent.agree);
    expect(nextDemoStep(state, "chat")).toEqual({ kind: "send", text: "34" });
    state = say(state, "34");
    expect(nextDemoStep(state, "chat")).toEqual({ kind: "send", text: "Male" });
    state = say(state, "Male");
    expect(nextDemoStep(state, "chat")).toEqual({
      kind: "chip",
      label: chat.skip,
    });
  });

  it("tells the childhood story in Hinglish, then says there's nothing more", () => {
    const state = atChildhood();
    expect(nextDemoStep(state, "chat")).toEqual({
      kind: "send",
      text: DEMO_LINES.childhood,
    });
    const told: FlowState = {
      ...state,
      messages: [
        ...state.messages,
        { id: "u1", kind: "user", text: DEMO_LINES.childhood },
      ],
    };
    expect(nextDemoStep(told, "chat")).toEqual({
      kind: "send",
      text: DEMO_LINES.nothingMore,
    });
    const more: FlowState = {
      ...told,
      messages: [
        ...told.messages,
        { id: "u2", kind: "user", text: DEMO_LINES.nothingMore },
      ],
    };
    // If the AI still asks something, the demo moves on rather than talk more.
    expect(nextDemoStep(more, "chat")).toEqual({ kind: "end-period" });
  });

  it("moves on through the middle periods", () => {
    const state = answerStep(atChildhood(), {
      text: chat.nothingComesToMind,
      action: "end-period",
    });
    expect(nextDemoStep(state, "chat")).toEqual({ kind: "end-period" });
  });

  it("remembers something from the teens late, in the 30s", () => {
    let state = atChildhood();
    while (state.people[0].periods[state.periodIndex].key !== "ages-30-39") {
      state = answerStep(state, {
        text: chat.nothingComesToMind,
        action: "end-period",
      });
    }
    expect(nextDemoStep(state, "chat")).toEqual({
      kind: "send",
      text: DEMO_LINES.lateMemory,
    });
  });

  it("answers the check with No, then gives height and weight", () => {
    let state: FlowState = { ...atChildhood(), phase: "check", check: null };
    expect(nextDemoStep(state, "chat")).toEqual({
      kind: "chip",
      label: chat.no,
    });
    state = { ...state, phase: "body" };
    expect(nextDemoStep(state, "chat")).toEqual({
      kind: "send",
      text: DEMO_LINES.body,
    });
  });

  it("checks, creates the declaration, then finishes", () => {
    const state: FlowState = { ...atChildhood(), phase: "done" };
    expect(nextDemoStep(state, "chat")).toEqual({ kind: "open-review" });
    expect(nextDemoStep(state, "review")).toEqual({
      kind: "check",
      personId: "p1",
    });
    const checked: FlowState = {
      ...state,
      people: state.people.map((person) => ({ ...person, checked: true })),
    };
    expect(nextDemoStep(checked, "review")).toEqual({ kind: "create" });
    expect(
      nextDemoStep({ ...checked, declaredOn: "2026-12-13" }, "review"),
    ).toEqual({ kind: "finished" });
    expect(nextDemoStep(checked, "declaration")).toEqual({ kind: "finished" });
  });

  it("stops anywhere the script doesn't go", () => {
    const state: FlowState = { ...atChildhood(), phase: "relationship" };
    expect(nextDemoStep(state, "chat")).toEqual({ kind: "finished" });
  });
});
