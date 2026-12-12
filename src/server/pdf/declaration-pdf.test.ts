import { describe, expect, it, vi } from "vitest";
import type { DeclarationDocument } from "@/flow/document";

vi.mock("server-only", () => ({}));
const { renderDeclarationPdf } = await import("./declaration-pdf");

const declaration = (name: string, condition: string): DeclarationDocument => ({
  isoDate: "2026-11-08",
  date: "8 November 2026",
  groupBy: "period",
  people: [
    {
      id: "p1",
      heading: name,
      details: ["Mother", "60yr"],
      groups: [
        {
          title: "60s",
          items: [{ id: "f1", condition, status: "Ongoing", details: [] }],
        },
      ],
      checks: [],
    },
  ],
});

// One name and one condition in each Indian script the PDF supports.
const SCRIPTS: [string, string, string][] = [
  ["Hindi", "सुनीता", "मधुमेह"],
  ["Bangla", "সুমিতা", "ডায়াবেটিস"],
  ["Gurmukhi", "ਹਰਪ੍ਰੀਤ", "ਸ਼ੂਗਰ"],
  ["Gujarati", "ઉર્વશી", "થાઇરોઇડ"],
  ["Odia", "ସୁଭଶ୍ରୀ", "ମଧୁମେହ"],
  ["Tamil", "கார்த்திக்", "ஆஸ்துமா"],
  ["Telugu", "శ్రీనివాస్", "రక్తపోటు"],
  ["Kannada", "ಪ್ರಕ್ಷಿತಾ", "ಕ್ಷಯ ರೋಗ"],
  ["Malayalam", "ശ്രീക്കുട്ടി", "പ്രമേഹം"],
];

describe("the declaration PDF", () => {
  it.each(SCRIPTS)(
    "prints %s names and conditions",
    async (_, name, condition) => {
      const pdf = await renderDeclarationPdf(declaration(name, condition));
      expect(new TextDecoder().decode(pdf.subarray(0, 5))).toBe("%PDF-");
    },
  );

  it("adds a script's font only when the declaration uses it", async () => {
    const english = await renderDeclarationPdf(
      declaration("Sunita", "Diabetes"),
    );
    const tamil = await renderDeclarationPdf(
      declaration("கார்த்திக்", "Asthma"),
    );
    expect(tamil.length).toBeGreaterThan(english.length);
    expect(english.length).toBeLessThan(500_000);
  });
});
