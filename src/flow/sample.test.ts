import { describe, expect, it } from "vitest";
import { sampleCopy } from "@/copy/sample";
import { sampleDocument, sampleState } from "./sample";

describe("the sample declaration", () => {
  it("puts every sample line in a real period of its person", () => {
    const state = sampleState();
    for (const finding of state.findings) {
      const person = state.people.find(({ id }) => id === finding.personId);
      expect(
        person?.periods.map(({ key }) => key),
        `${finding.condition} (${finding.periodKey})`,
      ).toContain(finding.periodKey);
    }
  });

  it("builds a document with everyone and every line", () => {
    const document = sampleDocument();
    expect(document.people.map(({ heading }) => heading)).toEqual([
      "Ananya",
      "Rohan",
      "Mother",
      "Kabir",
    ]);
    const lines = document.people.flatMap(({ groups }) =>
      groups.flatMap(({ items }) => items),
    );
    const sampleLines = sampleCopy.people.reduce(
      (count, { findings }) => count + findings.length,
      0,
    );
    expect(lines).toHaveLength(sampleLines);
  });
});
