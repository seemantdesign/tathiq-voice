import { describe, expect, it } from "vitest";
import { bmiOf, feetAndInches, parseBody } from "./body";

describe("parseBody", () => {
  it.each([
    ["5 feet 8, 70 kilo", { heightCm: 173, weightKg: 70 }],
    ["5'8\" 72kg", { heightCm: 173, weightKg: 72 }],
    ["172 cm", { heightCm: 172 }],
    ["I am 5.8 feet and 68 kgs", { heightCm: 173, weightKg: 68 }],
    ["1.65 m, 60 kg", { heightCm: 165, weightKg: 60 }],
    ["6 feet 1 inch 90.5 kg", { heightCm: 185, weightKg: 90.5 }],
    ["paanch foot aath inch, sattar kilo", { heightCm: 173, weightKg: 70 }],
    ["5 fit 4 inch 55 kilo", { heightCm: 163, weightKg: 55 }],
    ["पांच फीट आठ इंच, 70 किलो", { heightCm: 173, weightKg: 70 }],
    ["Height 5 foot 10 weight 82 kilograms", { heightCm: 178, weightKg: 82 }],
    ["I do not know", {}],
    ["70", {}],
    ["900 kg", {}],
  ])("reads %s", (text, body) => {
    expect(parseBody(text)).toEqual(body);
  });

  it("reads a bare number for the one being asked", () => {
    expect(parseBody("70", "weight")).toEqual({ weightKg: 70 });
    expect(parseBody("170", "height")).toEqual({ heightCm: 170 });
    expect(parseBody("5 8", "height")).toEqual({ heightCm: 173 });
  });

  it("works out BMI to one decimal place", () => {
    expect(bmiOf(173, 70)).toBe(23.4);
    expect(bmiOf(175, 70)).toBe(22.9);
  });

  it("shows centimetres as feet and inches", () => {
    expect(feetAndInches(173)).toEqual({ feet: 5, inches: 8 });
  });
});
