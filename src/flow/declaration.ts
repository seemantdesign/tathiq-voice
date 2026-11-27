import { displayName } from "./engine";
import type { Finding, FlowState, Period } from "./types";

export type PeriodState = "done" | "now" | "upcoming";

export type DeclarationPerson = {
  id: string;
  name: string;
  colourIndex: number;
  periods: {
    period: Period;
    state: PeriodState;
    findings: Finding[];
  }[];
};

export type Declaration = {
  people: DeclarationPerson[];
  periodsDone: number;
  periodsTotal: number;
  itemsRecorded: number;
  needsDetail: number;
};

function periodState(
  state: FlowState,
  personIndex: number,
  periodIndex: number,
): PeriodState {
  if (personIndex < state.currentPerson) return "done";
  if (personIndex > state.currentPerson) return "upcoming";
  if (periodIndex < state.periodIndex) return "done";
  return periodIndex === state.periodIndex ? "now" : "upcoming";
}

// Built by code from recorded findings, never written by the AI.
export function buildDeclaration(state: FlowState): Declaration {
  const people = state.people.map((person, personIndex) => ({
    id: person.id,
    name: displayName(person, state.people),
    colourIndex: personIndex,
    periods: person.periods.map((period, periodIndex) => ({
      period,
      state: periodState(state, personIndex, periodIndex),
      findings: state.findings.filter(
        ({ personId, periodKey }) =>
          personId === person.id && periodKey === period.key,
      ),
    })),
  }));
  const periods = people.flatMap(({ periods: list }) => list);
  return {
    people,
    periodsDone: periods.filter(({ state: s }) => s === "done").length,
    periodsTotal: periods.length,
    itemsRecorded: state.findings.length,
    needsDetail: state.findings.filter(({ needsDetail }) => needsDetail).length,
  };
}
