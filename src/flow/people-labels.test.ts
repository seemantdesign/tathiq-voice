import { describe, expect, it } from "vitest";
import { person } from "./fixtures.test-support";
import {
  addingFor,
  documentDetails,
  documentHeading,
  pillLabel,
  possessive,
  reviewDetails,
  reviewHeading,
  reviewPeriodLabel,
  textHeading,
} from "./people-labels";

const priya = person({ id: "p1", name: "Priya" });
const self = person({ id: "p1" });
const sunita = person({
  id: "p2",
  name: "Sunita",
  relationship: "Mother",
  ageYears: 61,
});
const mother = person({ id: "p2", relationship: "Mother", ageYears: 61 });
const spouse = person({
  id: "p3",
  relationship: "Spouse",
  ageYears: 36,
  gender: "Male",
});
const son6 = person({
  id: "p4",
  relationship: "Son",
  ageYears: 6,
  gender: "Male",
});
const son9 = person({
  id: "p5",
  relationship: "Son",
  ageYears: 9,
  gender: "Male",
});
const someone = person({
  id: "p6",
  relationship: "Someone else",
  ageYears: 40,
});

// The table in spec section 3.
describe("names on the review screen and the declaration", () => {
  it.each([
    [
      priya,
      "You",
      ["Priya", "34yr", "Female"],
      "Priya",
      ["Self", "34yr", "Female"],
    ],
    [self, "You", ["34yr", "Female"], "Self", ["34yr", "Female"]],
    [sunita, "Sunita", ["Mother", "61yr"], "Sunita", ["Mother", "61yr"]],
    [mother, "Mother", ["61yr"], "Mother", ["61yr"]],
    [spouse, "Spouse", ["36yr", "Male"], "Spouse", ["36yr", "Male"]],
    [son6, "Son", ["6yr"], "Son", ["6yr"]],
  ])(
    "%#: heading and the line below",
    (who, heading, details, docHeading, docDetails) => {
      expect(reviewHeading(who)).toBe(heading);
      expect(reviewDetails(who)).toEqual(details);
      expect(documentHeading(who)).toBe(docHeading);
      expect(documentDetails(who)).toEqual(docDetails);
    },
  );

  it("never repeats the relationship or leaves a lone separator", () => {
    expect(reviewDetails(mother)).not.toContain("Mother");
    expect(textHeading(mother)).toBe("Mother (61yr)");
  });

  it("writes copied text headings with brackets", () => {
    expect(textHeading(self)).toBe("Self (34yr, Female)");
    expect(textHeading(sunita)).toBe("Sunita (Mother, 61yr)");
    expect(textHeading(son6)).toBe("Son (6yr)");
  });

  it("shows ages on pills only for unnamed people who share a relationship", () => {
    const family = [self, son6, son9];
    expect(pillLabel(son6, family)).toEqual({ name: "Son", age: "6yr" });
    expect(pillLabel(son9, family)).toEqual({ name: "Son", age: "9yr" });
    expect(pillLabel(self, family)).toEqual({ name: "You", age: null });
    const named = { ...son9, name: "Arjun" };
    expect(pillLabel(son6, [self, son6, named])).toEqual({
      name: "Son",
      age: null,
    });
  });

  it("writes possessives in Tathiq's voice and the person's", () => {
    const family = [self, sunita, mother, son6, son9, someone];
    expect(possessive(self, family, "yours")).toBe("your");
    expect(possessive(sunita, family, "yours")).toBe("Sunita's");
    expect(possessive(mother, [self, mother], "yours")).toBe("your mother's");
    expect(possessive(son6, family, "yours")).toBe("your 6-year-old son's");
    expect(possessive(son6, [self, son6], "yours")).toBe("your son's");
    expect(possessive(someone, family, "yours")).toBe("this person's");

    expect(possessive(self, family, "mine")).toBe("my");
    expect(possessive(sunita, family, "mine")).toBe("Sunita's");
    expect(possessive(mother, [self, mother], "mine")).toBe("my mother's");
    expect(possessive(son6, family, "mine")).toBe("my 6-year-old son's");
    expect(possessive(someone, family, "mine")).toBe("this person's");
  });

  it("names who something is being added for", () => {
    expect(addingFor(self)).toBe("yourself");
    expect(addingFor(sunita)).toBe("Sunita");
    expect(addingFor(mother)).toBe("your mother");
    expect(addingFor(someone)).toBe("this person");
  });

  it("labels periods with the right pronoun", () => {
    const [growingUp, twenties] = self.periods;
    expect(reviewPeriodLabel(self, growingUp)).toBe("Growing up");
    expect(reviewPeriodLabel(self, twenties)).toBe("Your 20s");
    expect(reviewPeriodLabel(mother, mother.periods[5])).toBe("Her 60s");
    expect(reviewPeriodLabel(spouse, spouse.periods[2])).toBe("Their 30s");
    expect(reviewPeriodLabel(son6, son6.periods.at(-1)!)).toBe("Right now");
  });
});
