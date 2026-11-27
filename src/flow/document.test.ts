import { describe, expect, it } from "vitest";
import {
  buildDocument,
  documentText,
  findingDetails,
  groupLines,
} from "./document";
import { finding, person, reviewState } from "./fixtures.test-support";

const you = person({ id: "p1" });
const sunita = person({
  id: "p2",
  name: "Sunita",
  relationship: "Mother",
  ageYears: 61,
});
const son = person({
  id: "p3",
  relationship: "Son",
  ageYears: 6,
  gender: "Male",
});

const lines = {
  tonsils: finding({
    id: "f1",
    condition: "Tonsils removed",
    when: "Around age 8",
    procedure: "Tonsillectomy",
    hospitalised: "yes",
    stayLength: "1 night",
    status: "recovered",
  }),
  thyroid: finding({
    id: "f2",
    periodKey: "right-now",
    condition: "Hypothyroidism",
    when: "Since 2019",
    medication: "Thyroxine, daily",
    status: "ongoing",
  }),
  cataract: finding({
    id: "f3",
    personId: "p2",
    periodKey: "60s",
    condition: "Cataract surgery",
    when: "2020",
    procedure: "Both eyes",
    hospitalised: "unsure",
    status: "recovered",
  }),
  test: finding({
    id: "f4",
    personId: "p2",
    periodKey: "right-now",
    condition: "Thyroid test",
    when: "October 2026",
    status: "awaited",
  }),
  typhoid: finding({ id: "f5", periodKey: "20s", status: "recovered" }),
  inhaler: finding({
    id: "f6",
    personId: "p2",
    periodKey: "50s",
    condition: "Asthma",
    when: "",
    whenUnsure: true,
    medication: "Inhaler",
  }),
};

describe("grouping by type", () => {
  const typesOf = (id: string) =>
    groupLines(sunita, Object.values(lines), "type")
      .concat(groupLines(you, Object.values(lines), "type"))
      .filter((group) => group.findings.some((f) => f.id === id))
      .map(({ title }) => title);

  it("puts ongoing conditions, and medicines not marked recovered, first", () => {
    expect(typesOf("f2")).toEqual(["Ongoing conditions and medicines"]);
    expect(typesOf("f6")).toEqual(["Ongoing conditions and medicines"]);
  });

  it("lists a line under every heading that fits", () => {
    expect(typesOf("f1")).toEqual([
      "Operations and procedures",
      "Hospital stays",
    ]);
    expect(typesOf("f3")).toEqual([
      "Operations and procedures",
      "Hospital stays",
    ]);
  });

  it("puts tests awaited on their own, and everything else under past illnesses", () => {
    expect(typesOf("f4")).toEqual(["Tests and results awaited"]);
    expect(typesOf("f5")).toEqual(["Past illnesses"]);
  });

  it("keeps the headings in the spec's order and leaves out empty ones", () => {
    expect(
      groupLines(you, Object.values(lines), "type").map((g) => g.title),
    ).toEqual([
      "Ongoing conditions and medicines",
      "Operations and procedures",
      "Hospital stays",
      "Past illnesses",
    ]);
    expect(groupLines(son, Object.values(lines), "type")).toEqual([]);
  });
});

describe("grouping by period of life", () => {
  it("leaves out periods with nothing in them", () => {
    expect(
      groupLines(you, Object.values(lines), "period").map((g) => g.title),
    ).toEqual(["Growing up", "20s", "Right now"]);
  });
});

describe("the details line", () => {
  it("is when · operation · hospital stay · medicines · notes", () => {
    expect(
      findingDetails({ ...lines.tonsils, notes: "Both sides" }, "document").map(
        ({ text }) => text,
      ),
    ).toEqual([
      "Around age 8",
      "Tonsillectomy",
      "1 night in hospital",
      "Both sides",
    ]);
  });

  it("flags anything not sure as a warning in the declaration only", () => {
    expect(findingDetails(lines.cataract, "document")[2]).toEqual({
      text: "Hospital stay not sure, check before submitting",
      warning: true,
    });
    expect(findingDetails(lines.cataract, "review")[2]).toEqual({
      text: "Hospital stay: not sure",
    });
    expect(findingDetails(lines.inhaler, "document")[0]).toMatchObject({
      text: "Date not sure, check before submitting",
      warning: true,
    });
  });
});

describe("the declaration", () => {
  const declared = (groupBy: "period" | "type") => ({
    ...reviewState([you, sunita, son], Object.values(lines)),
    declaredOn: "2026-11-07",
    groupBy,
  });

  it("isn't built before it's created", () => {
    expect(buildDocument(reviewState([you], []))).toBeNull();
    expect(documentText(reviewState([you], []))).toBe("");
  });

  it("is dated and names everyone", () => {
    const document = buildDocument(declared("period"));
    expect(document?.date).toBe("7 November 2026");
    expect(document?.people.map((p) => [p.heading, p.details])).toEqual([
      ["Self", ["34yr", "Female"]],
      ["Sunita", ["Mother", "61yr"]],
      ["Son", ["6yr"]],
    ]);
    expect(document?.people[2].groups).toEqual([]);
  });

  it("copies as plain text, one line per item, following the grouping", () => {
    expect(documentText(declared("period"))).toBe(
      [
        "HEALTH DECLARATION",
        "Prepared on 7 November 2026 with Tathiq",
        "",
        "Self (34yr, Female)",
        "  Growing up",
        "- Tonsils removed: Around age 8; Tonsillectomy; 1 night in hospital; now: Recovered",
        "  20s",
        "- Typhoid: 2015; now: Recovered",
        "  Right now",
        "- Hypothyroidism: Since 2019; Thyroxine, daily; now: Ongoing",
        "",
        "Sunita (Mother, 61yr)",
        "  50s",
        "- Asthma: Date not sure. Check before submitting; Inhaler",
        "  60s",
        "- Cataract surgery: 2020; Both eyes; Hospital stay not sure. Check before submitting; now: Recovered",
        "  Right now",
        "- Thyroid test: October 2026; now: Result awaited",
        "",
        "Son (6yr)",
        "- No health conditions, treatments or hospital stays shared.",
        "",
        "Prepared from what was shared with Tathiq. Check it against medical records before you submit a form.",
      ].join("\n"),
    );
    expect(documentText(declared("type"))).toContain(
      "  Hospital stays\n- Tonsils removed",
    );
  });
});
