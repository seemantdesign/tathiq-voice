import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { answerStep, applyTurn, createInitialState } from "@/flow/engine";
import type { FlowState } from "@/flow/types";
import { rowsToState, stateToRows } from "./mapping";

const { chat } = copy;
const answer = (state: FlowState, ...texts: string[]) =>
  texts.reduce((s, text) => answerStep(s, { text }), state);
// Written for decades; saving works the same for either style.
const start = () =>
  answer(
    { ...createInitialState(), periodStyle: "decades" },
    chat.consent.agree,
  );
const endPeriod = (state: FlowState) =>
  answerStep(state, { text: "x", action: "end-period" });
// Every period, a "No" to each question of the closing check, then height and weight.
const finishHistory = (start: FlowState) => {
  let state = start;
  while (["period", "check", "body"].includes(state.phase)) {
    state =
      state.phase === "period"
        ? endPeriod(state)
        : answerStep(state, {
            text: state.phase === "body" ? "5 feet 8, 70 kilo" : chat.no,
          });
  }
  return state;
};

// Loads what was saved, the way the database hands it back.
function reload(state: FlowState) {
  const rows = stateToRows(state, { ...state, messages: [] });
  const people = rows.people.map(({ aware_confirmed, checked, ...person }) => ({
    ...person,
    aware_confirmed_at: aware_confirmed ? "2026-11-03T00:00:00Z" : null,
    checked_at: checked ? "2026-11-07T00:00:00Z" : null,
  }));
  return rowsToState(rows.flow, people, rows.findings, rows.messages);
}

const conversation = () =>
  applyTurn(answer(start(), "34", "Female", "Priya"), "tonsils", {
    reply: "Anything else?",
    probing: true,
    stepComplete: false,
    removeFindingIds: [],
    newFindings: [
      {
        personId: "p1",
        periodKey: "growing-up",
        condition: "Tonsils removed",
        when: "Around age 8",
        notes: "Surgery",
        needsDetail: true,
        hospitalised: "yes",
        stayLength: "1 night",
        status: "recovered",
        whenUnsure: true,
      },
    ],
  });

describe("saving and loading", () => {
  it("gets back exactly the state it saved, including consent", () => {
    const state = conversation();
    expect(reload(state)).toEqual(state);
    expect(stateToRows(state, start()).flow.consentVersion).toBe(
      chat.consent.version,
    );
  });

  it("only sends messages the database doesn't have yet", () => {
    const before = conversation();
    const after = answer(before, "x");
    expect(stateToRows(after, before).messages.map(({ id }) => id)).toEqual(
      after.messages.slice(before.messages.length).map(({ id }) => id),
    );
    expect(stateToRows(after, before).removedMessageIds).toEqual([]);
  });

  it("keeps height and weight, which live in the saved flow", () => {
    const state = finishHistory(answer(start(), "34", "Male", chat.skip));
    expect(state.people[0]).toMatchObject({ heightCm: 173, weightKg: 70 });
    expect(reload(state)).toEqual(state);
  });

  it("removes every message about a skipped person from the database", () => {
    let state = answer(start(), "19", "Female", chat.skip);
    state = finishHistory(state);
    const asking = answer(
      state,
      chat.yes,
      "Mother",
      "Sunita",
      "45",
      chat.aware.notYet,
    );
    const skipped = answer(asking, chat.aware.skip("Sunita", "Mother"));
    const { removedMessageIds, messages, people } = stateToRows(
      skipped,
      asking,
    );
    const removed = asking.messages.filter(({ id }) =>
      removedMessageIds.includes(id),
    );
    expect(JSON.stringify(removed)).toContain("Sunita");
    expect(JSON.stringify(skipped.messages)).not.toContain("Sunita");
    expect(JSON.stringify({ messages, people })).not.toContain("Sunita");
  });

  it("saves awareness only when it was confirmed", () => {
    let state = answer(start(), "19", "Female", chat.skip);
    state = finishHistory(state);
    const confirmed = answer(
      state,
      chat.yes,
      "Mother",
      "Sunita",
      "45",
      "Yes, she knows",
    );
    expect(stateToRows(confirmed, state).people[1].aware_confirmed).toBe(true);
    expect(reload(confirmed).people[1].awareConfirmed).toBe(true);
    const child = answer(state, chat.yes, "Son", "Rohan", "3");
    expect(stateToRows(child, state).people[1].aware_confirmed).toBe(false);
  });

  it("removes an old Review button when a new one is shown", () => {
    let state = answer(start(), "19", "Female", chat.skip);
    state = finishHistory(state);
    const first = answer(state, chat.no);
    const again = applyTurn(first, "add", {
      reply: "Added.",
      probing: false,
      stepComplete: true,
      removeFindingIds: [],
      newFindings: [],
    });
    const { removedMessageIds } = stateToRows(again, first);
    expect(removedMessageIds).toHaveLength(1);
    expect(
      reload(again).messages.filter(({ kind }) => kind === "review"),
    ).toHaveLength(1);
  });
});
