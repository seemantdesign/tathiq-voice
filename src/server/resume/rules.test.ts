import { describe, expect, it } from "vitest";
import { formatDate, maskEmail } from "./rules";

describe("maskEmail", () => {
  it("shows enough to recognise the address", () => {
    expect(maskEmail("priya@gmail.com")).toBe("pr••••@gmail.com");
    expect(maskEmail("a@b.co")).toBe("a••••@b.co");
  });
});

describe("formatDate", () => {
  it("writes an Indian date", () => {
    expect(formatDate(new Date("2026-12-07T10:00:00Z"))).toBe(
      "7 December 2026",
    );
  });
});
