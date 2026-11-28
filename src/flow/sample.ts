import { sampleCopy } from "@/copy/sample";
import { buildDocument } from "./document";
import { createInitialState } from "./engine";
import { periodsForAge } from "./periods";
import type { Finding, FlowState, Person } from "./types";

// The sample family as a finished, checked declaration, built the same way as a real one.
export function sampleState(): FlowState {
  const people: Person[] = sampleCopy.people.map((sample, index) => ({
    id: `p${index + 1}`,
    relationship: sample.relationship,
    name: sample.name,
    ageYears: sample.ageYears,
    gender: sample.gender,
    // The landing page's sample is designed in decades.
    periods: periodsForAge(sample.ageYears, "decades"),
    checked: true,
  }));
  const findings: Finding[] = sampleCopy.people.flatMap((sample, index) =>
    sample.findings.map(({ period, ...line }, lineIndex) => ({
      notes: "",
      ...line,
      id: `f${index + 1}-${lineIndex + 1}`,
      personId: `p${index + 1}`,
      periodKey: period,
      needsDetail: false,
    })),
  );
  return {
    ...createInitialState(),
    phase: "done",
    people,
    findings,
    periodStyle: "decades",
    declaredOn: sampleCopy.date,
  };
}

export function sampleDocument() {
  const document = buildDocument(sampleState());
  if (!document) throw new Error("The sample has no declaration date");
  return document;
}
