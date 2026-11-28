import { createInitialState } from "./engine";
import { periodsForAge } from "./periods";
import type { Finding, FlowState, Person } from "./types";

// Small builders for tests of the review screen and the declaration. They use decades,
// which older saved conversations still have; the new age ranges have their own tests.

export function person(over: Partial<Person> & { id: string }): Person {
  const ageYears = over.ageYears ?? 34;
  return {
    relationship: null,
    name: null,
    ageYears,
    gender: "Female",
    periods: periodsForAge(ageYears, "decades"),
    ...over,
  };
}

export function finding(over: Partial<Finding> & { id: string }): Finding {
  return {
    personId: "p1",
    periodKey: "growing-up",
    condition: "Typhoid",
    when: "2015",
    notes: "",
    needsDetail: false,
    ...over,
  };
}

export function reviewState(people: Person[], findings: Finding[]): FlowState {
  return {
    ...createInitialState(),
    phase: "done",
    people,
    findings,
    periodStyle: "decades",
    nextId: 100,
  };
}
