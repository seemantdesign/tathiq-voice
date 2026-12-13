import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { checkQuestions, checkReply, checkSummary } from "./checks";
import { buildTurnContext } from "./context";
import { documentText } from "./document";
import { answerStep, applyTurn, createInitialState, needsAi } from "./engine";
import { finding, person } from "./fixtures.test-support";
import type { AiTurn, FlowState } from "./types";

const { chat } = copy;

const items = (questions: ReturnType<typeof checkQuestions>) =>
  questions.map(({ items }) => items);

describe("checkQuestions", () => {
  it("asks a woman of 34 about common conditions, habits and pregnancy", () => {
    const questions = checkQuestions(
      person({ id: "p1", ageYears: 34, gender: "Female" }),
      [],
    );
    expect(items(questions)).toEqual([
      ["bp", "diabetes", "cholesterol", "thyroid"],
      ["breathing", "heart", "kidney", "liver"],
      ["cancer", "stroke", "pcos"],
      ["mental"],
      ["tobacco", "alcohol"],
      ["pregnancy"],
    ]);
    expect(questions.at(-2)?.kind).toBe("habits");
    expect(questions.at(-1)?.kind).toBe("pregnancy");
  });

  it("adds joints, cataract and prostate for a man of 65, and no pregnancy", () => {
    const flat = items(
      checkQuestions(person({ id: "p1", ageYears: 65, gender: "Male" }), []),
    ).flat();
    expect(flat).toEqual(
      expect.arrayContaining(["joints", "eyes", "prostate"]),
    );
    expect(flat).not.toContain("pregnancy");
    expect(flat).not.toContain("pcos");
  });

  it("asks a child about childhood conditions only", () => {
    const flat = items(
      checkQuestions(person({ id: "p2", ageYears: 8, gender: "Male" }), []),
    ).flat();
    expect(flat).toEqual([
      "diabetes",
      "breathing",
      "allergies",
      "seizures",
      "heart",
      "kidney",
    ]);
  });

  it("never asks about something already recorded, in their words or by medicine", () => {
    const flat = items(
      checkQuestions(person({ id: "p1", ageYears: 50, gender: "Male" }), [
        finding({ id: "f1", condition: "Sugar", medication: "Metformin" }),
        finding({ id: "f2", condition: "BP", notes: "Tablets" }),
        finding({ id: "f3", condition: "Smoking", notes: "5 a day" }),
        // Someone else's line doesn't count for this person.
        finding({ id: "f4", personId: "p2", condition: "Asthma" }),
      ]),
    ).flat();
    expect(flat).not.toContain("diabetes");
    expect(flat).not.toContain("bp");
    expect(flat).not.toContain("tobacco");
    expect(flat).toContain("breathing");
  });

  // Each of these once matched by accident, and the question was never asked.
  it.each([
    ["liver", { condition: "C-section delivery" }],
    ["mental", { condition: "Knee injury", procedure: "Physiotherapy" }],
    ["heart", { condition: "Heartburn" }],
    ["joints", { condition: "Fever", notes: "Came back after a week" }],
    [
      "alcohol",
      { condition: "Kidney stone", notes: "Advised to drink more water" },
    ],
    ["stroke", { condition: "Heat stroke" }],
    ["kidney", { condition: "Adrenal fatigue" }],
    ["pregnancy", { condition: "Pregnancy", status: "recovered" as const }],
    ["liver", { condition: "Jaundice", periodKey: "ages-0-12" }],
  ])("still asks about %s after a line like %o", (item, over) => {
    const flat = items(
      checkQuestions(person({ id: "p1", ageYears: 45, gender: "Female" }), [
        finding({ id: "f1", periodKey: "ages-20-29", ...over }),
      ]),
    ).flat();
    expect(flat).toContain(item);
  });
});

describe("checkReply", () => {
  it.each([
    ["No", "no"],
    ["nahi", "no"],
    ["None of them", "no"],
    ["no.", "no"],
    ["No, nahi, nothing.", "no"],
    ["Nahi, nothing", "no"],
    ["No. Nahi.", "no"],
    ["None of these.", "no"],
    ["Nope, nothing like that", "no"],
    ["kuch bhi nahi", "no"],
    ["Nahi nahi nahi bhai.", "no"],
    ["नहीं नहीं", "no"],
    ["कुछ भी नहीं।", "no"],
    ["पता नहीं", "unsure"],
    ["Not sure", "unsure"],
    ["Pata nahi.", "unsure"],
    ["pata nahi", "unsure"],
    ["I don't know", "unsure"],
  ])("reads %s as %s", (text, expected) => {
    expect(checkReply(text)).toBe(expected);
  });

  it.each([
    "Yes",
    "BP since 2019",
    "no, but sugar",
    "haan",
    "Nahi, but BP hai",
  ])("leaves %s to the AI", (text) => expect(checkReply(text)).toBeNull());
});

// A 19-year-old has two periods, so the check comes quickly.
const answer = (state: FlowState, ...texts: string[]) =>
  texts.reduce((s, text) => answerStep(s, { text }), state);
const endPeriod = (state: FlowState) =>
  answerStep(state, { text: chat.nothingComesToMind, action: "end-period" });
const atCheck = (gender = "Male") => {
  let state = answer(
    createInitialState(),
    chat.consent.agree,
    "19",
    gender,
    chat.skip,
  );
  while (state.phase === "period") state = endPeriod(state);
  return state;
};
const lastTathiq = (state: FlowState) =>
  state.messages.findLast((m) => m.kind === "tathiq");
const turn = (over: Partial<AiTurn> = {}): AiTurn => ({
  reply: "Noted.",
  newFindings: [],
  removeFindingIds: [],
  stepComplete: true,
  probing: false,
  ...over,
});

describe("the closing check in the conversation", () => {
  it("comes after the last period, with No, Yes and Not sure", () => {
    const state = atCheck();
    expect(state.phase).toBe("check");
    expect(lastTathiq(state)).toMatchObject({
      text: "Before we finish, a few common ones that are easy to forget. Has a doctor ever told you about any of these: high blood pressure, sugar or diabetes, high cholesterol, a thyroid problem?",
    });
    expect(state.chips.map(({ label }) => label)).toEqual([
      "No",
      "Yes",
      "Not sure",
    ]);
  });

  it("handles No and Not sure itself, and records each answer", () => {
    const state = atCheck();
    expect(needsAi(state, { text: "No" })).toBe(false);
    const next = answer(state, "No", "Not sure");
    expect(lastTathiq(next)).toMatchObject({
      text: "What about any of these: cancer or a tumour, a stroke or paralysis?",
    });
    expect(checkSummary(next, "p1")).toEqual({
      none: ["bp", "diabetes", "cholesterol", "thyroid"],
      unsure: ["breathing", "heart", "kidney", "liver"],
    });
  });

  it("asks the habits in their own words, then height and weight", () => {
    let state = answer(atCheck(), "No", "No", "No", "No");
    expect(lastTathiq(state)).toMatchObject({
      text: "Do you smoke or use tobacco in any form, or drink alcohol?",
    });
    state = answer(state, "No");
    expect(state.phase).toBe("body");
    expect(state.check).toBeNull();
    expect(lastTathiq(state)?.text).toMatch(/how tall are you/);
  });

  describe("height and weight", () => {
    const atBody = () => answer(atCheck(), "No", "No", "No", "No", "No");
    const self = (state: FlowState) => state.people[0];

    it("keeps both from one answer and closes the history", () => {
      const state = answer(atBody(), "5 feet 8, 70 kilo");
      expect(self(state)).toMatchObject({ heightCm: 173, weightKg: 70 });
      expect(state.phase).toBe("someone-else");
    });

    it("asks for the one that's missing", () => {
      let state = answer(atBody(), "172 cm");
      expect(state.phase).toBe("body");
      expect(lastTathiq(state)?.text).toBe(
        "And roughly how much do you weigh?",
      );
      state = answer(state, "68");
      expect(self(state)).toMatchObject({ heightCm: 172, weightKg: 68 });
      expect(state.phase).toBe("someone-else");
    });

    it("keeps asking until both are given, as forms need them", () => {
      let state = answer(atBody(), "hmm, average");
      expect(lastTathiq(state)?.text).toBe(chat.body.invalid);
      state = answer(state, "still not sure what to say");
      expect(state.phase).toBe("body");
      state = answer(state, "5 feet 2 inch 54 kg");
      expect(state.phase).toBe("someone-else");
    });

    it.each(["Skip", "nahi", "pata nahi", "No"])(
      "%s can't skip it, and asks for a rough guess",
      (text) => {
        const state = answer(atBody(), text);
        expect(state.phase).toBe("body");
        expect(lastTathiq(state)?.text).toBe(chat.body.needed);
      },
    );

    it("offers no Skip chip", () => {
      expect(atBody().chips).toEqual([]);
    });

    it("never goes to the AI", () => {
      expect(needsAi(atBody(), { text: "I also had asthma" })).toBe(false);
    });

    it("shows them in the declaration", () => {
      const state = answer(atBody(), "5 feet 8, 70 kilo");
      expect(documentText({ ...state, declaredOn: "2026-12-13" })).toContain(
        "173 cm (5 ft 8 in), 70 kg, BMI 23.4",
      );
    });
  });

  it("sends a yes to the AI with what was asked, and moves on once it's recorded", () => {
    const state = atCheck();
    const said = "BP, since 2024";
    expect(needsAi(state, { text: said })).toBe(true);
    expect(buildTurnContext(state, said).check).toEqual({
      asked: [
        "high blood pressure",
        "sugar or diabetes",
        "high cholesterol",
        "a thyroid problem",
      ],
    });
    const next = applyTurn(
      state,
      said,
      turn({
        newFindings: [
          {
            personId: "p1",
            periodKey: "ages-13-19",
            condition: "High blood pressure",
            when: "Around 2024",
            notes: "",
            needsDetail: false,
            status: "ongoing",
          },
        ],
      }),
    );
    expect(next.findings.map(({ condition }) => condition)).toEqual([
      "High blood pressure",
    ]);
    expect(next.phase).toBe("check");
    expect(next.check?.index).toBe(1);
    // A yes leaves no "no" behind.
    expect(next.checkAnswers).toEqual([]);
  });

  it("never lists a no for something declared later", () => {
    let state = answer(atCheck(), "No");
    state = {
      ...state,
      findings: [finding({ id: "f9", personId: "p1", condition: "Diabetes" })],
    };
    expect(checkSummary(state, "p1").none).toEqual([
      "bp",
      "cholesterol",
      "thyroid",
    ]);
  });

  it("asks a woman whether she's pregnant, last", () => {
    const state = answer(atCheck("Female"), "No", "No", "No", "No", "No");
    expect(lastTathiq(state)).toMatchObject({
      text: "Are you pregnant at the moment?",
    });
  });
});

describe("after a yes", () => {
  const recordBp = (state: FlowState) =>
    applyTurn(
      state,
      "BP",
      turn({
        reply: "Roughly when did the BP start?",
        stepComplete: false,
        probing: true,
        newFindings: [
          {
            personId: "p1",
            periodKey: "right-now",
            condition: "High blood pressure",
            when: "",
            notes: "",
            needsDetail: true,
          },
        ],
      }),
    );

  it("sends a not sure to the AI's own question, not to the whole check", () => {
    const state = recordBp(atCheck());
    expect(needsAi(state, { text: "Not sure" })).toBe(true);
    expect(needsAi(state, { text: "No" })).toBe(true);
    // "Nothing else" still moves on, keeping no answers.
    const next = answerStep(state, {
      text: chat.nothingElse,
      action: "end-period",
    });
    expect(next.check?.index).toBe(1);
    expect(next.check?.aiAsking).toBe(false);
    expect(next.checkAnswers).toEqual([]);
    expect(needsAi(next, { text: "No" })).toBe(false);
  });

  it("forgets an earlier no once it's declared, even if the line is removed later", () => {
    let state = answer(atCheck(), "No");
    expect(state.checkAnswers.map(({ item }) => item)).toContain("bp");
    state = applyTurn(
      state,
      "Actually I do have BP",
      turn({
        newFindings: [
          {
            personId: "p1",
            periodKey: "right-now",
            condition: "BP",
            when: "Around 2024",
            notes: "",
            needsDetail: false,
          },
        ],
      }),
    );
    const withoutLine = { ...state, findings: [] };
    expect(checkSummary(withoutLine, "p1").none).not.toContain("bp");
    expect(checkSummary(withoutLine, "p1").none).toContain("diabetes");
  });
});

describe("the declaration", () => {
  it("lists the noes and the not-sures after the lines", () => {
    const state: FlowState = {
      ...createInitialState(),
      phase: "done",
      people: [person({ id: "p1", ageYears: 34, gender: "Male" })],
      findings: [finding({ id: "f1", condition: "Typhoid" })],
      declaredOn: "2026-12-12",
      checkAnswers: [
        { personId: "p1", item: "bp", answer: "no" },
        { personId: "p1", item: "diabetes", answer: "no" },
        { personId: "p1", item: "alcohol", answer: "unsure" },
      ],
    };
    const text = documentText(state);
    expect(text).toContain(
      "  Also asked\n- Answered no: High blood pressure, Diabetes\n- Not sure, check before submitting: Alcohol",
    );
  });
});
