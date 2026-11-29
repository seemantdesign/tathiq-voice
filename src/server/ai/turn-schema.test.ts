import { describe, expect, it } from "vitest";
import { aiTurnJsonSchema, parseAiTurn } from "./turn-schema";

const reply = (over: object = {}) =>
  JSON.stringify({
    reply: "Anything else?",
    new_findings: [],
    remove_finding_ids: [],
    step_complete: false,
    probing: true,
    choices: [],
    add_person: null,
    ...over,
  });
const finding = {
  member_id: "p1",
  period_key: "20s",
  condition: "Dengue",
  approx_when: "2019",
  notes: "",
  hospitalised: "yes",
  hospital_stay_length: "3 nights",
  procedure: null,
  medication: null,
  status: null,
  needs_detail: false,
};

describe("parseAiTurn", () => {
  it("passes on a request to add someone, without a question", () => {
    const turn = parseAiTurn(
      reply({
        reply: "Of course, let's add her.",
        step_complete: true,
        add_person: "Spouse",
      }),
    );
    expect(turn.addPerson).toBe("Spouse");
    expect(parseAiTurn(reply()).addPerson).toBeUndefined();
    expect(() =>
      parseAiTurn(reply({ reply: "Who is she?", add_person: "Not said" })),
    ).toThrow();
  });

  it("maps a good reply and leaves out unsaid details", () => {
    const turn = parseAiTurn(reply({ new_findings: [finding] }));
    expect(turn.newFindings[0]).toEqual({
      personId: "p1",
      periodKey: "20s",
      condition: "Dengue",
      when: "2019",
      notes: "",
      needsDetail: false,
      hospitalised: "yes",
      stayLength: "3 nights",
    });
    expect(turn.choices).toBeUndefined();
  });

  it.each([
    ["not JSON", "not json"],
    ["a missing field", JSON.stringify({ reply: "Hi" })],
    ["an empty reply on an open step", reply({ reply: "  " })],
    ["a question before the app's question", reply({ step_complete: true })],
    [
      "a blank condition",
      reply({ new_findings: [{ ...finding, condition: "  " }] }),
    ],
  ])("rejects %s", (_label, raw) => {
    expect(() => parseAiTurn(raw)).toThrow();
  });

  it("allows an empty reply when the step is complete", () => {
    expect(parseAiTurn(reply({ reply: "", step_complete: true })).reply).toBe(
      "",
    );
  });
});

describe("the AI's question for the next period", () => {
  const closing = (next_question: string) =>
    parseAiTurn(reply({ reply: "", step_complete: true, next_question }));

  it("is used when it closes a period with one short question", () => {
    expect(
      closing("Thanks. Now, your 20s: anything from then?").nextQuestion,
    ).toBe("Thanks. Now, your 20s: anything from then?");
  });

  it("is ignored when empty, not a question, more than one, or too long", () => {
    expect(closing("").nextQuestion).toBeUndefined();
    expect(closing("Moving on to your 20s.").nextQuestion).toBeUndefined();
    expect(closing("Teens? Or 20s?").nextQuestion).toBeUndefined();
    expect(closing(`${"word ".repeat(80)}?`).nextQuestion).toBeUndefined();
  });

  it("is ignored while the period is still open", () => {
    const open = parseAiTurn(reply({ next_question: "What about your 20s?" }));
    expect(open.nextQuestion).toBeUndefined();
  });
});

describe("aiTurnJsonSchema", () => {
  // Claude rejects a list of allowed words declared with a type list such as
  // ["string", "null"], which failed every call. Each list must be plain strings.
  it("only lists allowed words on plain string types", () => {
    const lists: unknown[] = [];
    const walk = (node: unknown) => {
      if (!node || typeof node !== "object") return;
      const record = node as Record<string, unknown>;
      if ("enum" in record) lists.push(record.type);
      Object.values(record).forEach(walk);
    };
    walk(aiTurnJsonSchema);
    expect(lists.length).toBeGreaterThan(0);
    expect(lists.every((type) => type === "string")).toBe(true);
  });
});
