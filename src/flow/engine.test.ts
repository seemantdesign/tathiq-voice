import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import { buildTurnContext } from "./context";
import { buildDeclaration } from "./declaration";
import {
  answerStep,
  applyTurn,
  createInitialState,
  editFinding,
  MAX_FOLLOW_UPS,
  needsAi,
  composerLocked,
  dividerTitle,
  resumeConversation,
  recordLinkSent,
  removeFinding,
  restoreFinding,
} from "./engine";
import {
  genderFromRelationship,
  parseAge,
  parseGender,
  parseYesNo,
} from "./intake";
import { hideNames } from "./labels";
import { periodKeyForWhen, periodsForAge } from "./periods";
import type { AiTurn, FlowState, NewFinding } from "./types";

const { chat } = copy;
// Most of these tests were written for decades, which saved conversations still use.
// The age ranges new conversations use have their own tests below.
const decadeState = (): FlowState => ({
  ...createInitialState(),
  periodStyle: "decades",
});
// Every conversation begins with agreeing to the privacy notice.
const agreed = () => answerStep(decadeState(), { text: chat.consent.agree });
const answer = (state: FlowState, ...texts: string[]) =>
  texts.reduce((s, text) => answerStep(s, { text }), state);
const endPeriod = (state: FlowState) =>
  answerStep(state, { text: chat.nothingComesToMind, action: "end-period" });
const lastTathiq = (state: FlowState) =>
  state.messages.findLast((m) => m.kind === "tathiq");
const intake = (age = "34") => answer(agreed(), age, "Female", "Priya");
// Every period, a "No" to each question of the closing check, then height and weight.
const throughPeriods = (start: FlowState) => {
  let state = start;
  while (["period", "check", "body"].includes(state.phase)) {
    state =
      state.phase === "period"
        ? endPeriod(state)
        : answerStep(state, {
            text: state.phase === "body" ? "5 feet 4, 60 kilo" : chat.no,
          });
  }
  return state;
};

const finding = (over: Partial<NewFinding> = {}): NewFinding => ({
  personId: "p1",
  periodKey: "growing-up",
  condition: "Tonsils removed",
  when: "Around age 8",
  notes: "Surgery",
  needsDetail: false,
  ...over,
});
const turn = (over: Partial<AiTurn> = {}): AiTurn => ({
  reply: "Anything else?",
  newFindings: [],
  removeFindingIds: [],
  stepComplete: false,
  probing: true,
  ...over,
});

describe("parseGender", () => {
  it.each([
    ["Male", "Male"],
    ["My gender is male.", "Male"],
    ["I'm a woman", "Female"],
    ["female hoon", "Female"],
    ["male hoon", "Male"],
    ["Other", "Other"],
    ["f", "Female"],
    ["Me.", "Male"],
    ["Mail", "Male"],
    ["my gender is meal", "Male"],
    ["Fee mail.", "Female"],
    ["महिला", "Female"],
    ["Femail", "Female"],
  ])("reads %s as %s", (text, gender) => {
    expect(parseGender(text)).toBe(gender);
  });

  it("doesn't guess from a long answer", () => {
    expect(
      parseGender("my husband is a man who had a heart attack last year"),
    ).toBeNull();
  });
});

describe("parseAge", () => {
  it.each([
    ["34", 34],
    ["34 years", 34],
    ["about 60", 60],
    ["1", 1],
    ["119", 119],
    ["8 months", 0],
    ["3 weeks", 0],
    ["18 months", 1],
    ["0", 0],
    ["25 years 3 months", 25],
    ["3 years 6 months", 3],
    ["2 yrs", 2],
    ["24 months", 2],
  ])("reads %s as %i", (text, years) => {
    expect(parseAge(text)).toBe(years);
  });

  it.each(["abc", "", "120", "1990", "2000 months", "150 years"])(
    "rejects %s",
    (text) => {
      expect(parseAge(text)).toBeNull();
    },
  );
});

describe("parseYesNo", () => {
  it.each([
    ["Yes", "yes"],
    ["yes please", "yes"],
    ["no.", "no"],
    ["No, thanks", "no"],
    ["No wait, I forgot my dengue", null],
    ["Yes, I had dengue too", null],
    ["maybe", null],
    ["Haan", "yes"],
    ["haan ji", "yes"],
    ["Theek hai", "yes"],
    ["हाँ", "yes"],
    ["Nahi nahi nahi bhai", "no"],
    ["ji nahi", "no"],
    ["नहीं", "no"],
    ["bhai", null],
    ["Haan, my mother too", null],
  ])("reads %s as %s", (text, result) => {
    expect(parseYesNo(text)).toBe(result);
  });
});

describe("periodsForAge", () => {
  const keys = (age: number) =>
    periodsForAge(age, "decades").map(({ key }) => key);

  it("gives an adult growing up, each decade lived, then right now", () => {
    expect(keys(34)).toEqual(["growing-up", "20s", "30s", "right-now"]);
    expect(keys(61)).toEqual([
      "growing-up",
      "20s",
      "30s",
      "40s",
      "50s",
      "60s",
      "right-now",
    ]);
  });

  it("counts a decade from its first year", () => {
    expect(keys(19)).toEqual(["growing-up", "right-now"]);
    expect(keys(20)).toEqual(["growing-up", "20s", "right-now"]);
  });

  it("handles a baby", () => {
    expect(keys(0)).toEqual(["growing-up", "right-now"]);
    expect(periodsForAge(0, "decades")[0]).toMatchObject({
      stillChild: true,
    });
  });
});

describe("intake", () => {
  it("starts with the privacy notice and nothing else", () => {
    const state = createInitialState();
    expect(state.phase).toBe("consent");
    expect(state.messages.map((m) => m.kind)).toEqual(["consent"]);
    expect(state.chips.map(({ label }) => label)).toEqual([chat.consent.agree]);
    expect(state.consentVersion).toBeNull();
    expect(composerLocked(state)).toBe(true);
  });

  it("keeps nothing typed before agreeing", () => {
    const state = createInitialState();
    expect(answerStep(state, { text: "I had dengue" })).toBe(state);
    expect(needsAi(state, { text: "I had dengue" })).toBe(false);
  });

  it("records the notice version on agreeing, then asks the age", () => {
    const state = agreed();
    expect(state.consentVersion).toBe(chat.consent.version);
    expect(state.phase).toBe("age");
    expect(lastTathiq(state)).toMatchObject({
      text: chat.consent.thanksAskAge,
    });
    expect(composerLocked(state)).toBe(false);
  });

  it("stops at under 18 without keeping the age", () => {
    const before = agreed();
    const state = answer(before, "15");
    expect(state.phase).toBe("minor");
    expect(composerLocked(state)).toBe(true);
    expect(state.messages).toHaveLength(before.messages.length + 1);
    expect(JSON.stringify(state)).not.toContain("15");
    expect(state.chips.map(({ label }) => label)).toEqual([
      chat.minor.typedWrong,
    ]);
    const retry = answer(state, chat.minor.typedWrong);
    expect(retry.phase).toBe("age");
    expect(answer(retry, "34").phase).toBe("gender");
  });

  it("re-asks a bad age without moving on", () => {
    const state = answer(agreed(), "not sure");
    expect(state.phase).toBe("age");
    expect(lastTathiq(state)).toMatchObject({ text: chat.ageInvalid });
  });

  it("asks age, then gender, then name, then starts the first period", () => {
    let state = answer(agreed(), "34");
    expect(state.phase).toBe("gender");
    expect(state.chips.map(({ label }) => label)).toEqual(chat.genders);
    state = answer(state, "Female");
    expect(state.phase).toBe("name");
    state = answer(state, "Priya");
    expect(state.phase).toBe("period");
    expect(state.people[0]).toMatchObject({
      name: "Priya",
      ageYears: 34,
      gender: "Female",
      relationship: null,
    });
    expect(state.periodIndex).toBe(0);
  });

  it("lets the name be skipped", () => {
    const state = answer(agreed(), "34", "Male", chat.skip);
    expect(state.people[0].name).toBeNull();
    expect(
      state.messages.some(
        (m) => m.kind === "tathiq" && m.text === chat.skipReply,
      ),
    ).toBe(true);
    expect(buildDeclaration(state).people[0].name).toBe(chat.you);
  });
});

describe("period flow", () => {
  it("sends moving on to the AI only when something was said and a period follows", () => {
    const end = { text: chat.nothingElse, action: "end-period" } as const;
    let state = intake();
    expect(needsAi(state, { text: "I had dengue" })).toBe(true);
    // Nothing said about this period: the app asks its own next question at once.
    expect(needsAi(state, end)).toBe(false);
    // Something said: the AI leads into the next question from it.
    const told = applyTurn(state, "x", turn({ newFindings: [finding()] }));
    expect(needsAi(told, end)).toBe(true);
    // At the last period, right now, there's nothing to write.
    while (state.periodIndex < state.people[0].periods.length - 1) {
      state = answerStep(state, end);
    }
    expect(needsAi(state, end)).toBe(false);
  });

  it("offers a code-owned chip that ends the period", () => {
    const state = applyTurn(intake(), "x", turn({ newFindings: [finding()] }));
    expect(state.chips).toEqual([
      { label: chat.nothingElse, action: "end-period" },
    ]);
  });

  it("never lets an AI choice chip end a period", () => {
    const state = applyTurn(
      intake(),
      "x",
      turn({ choices: ["Not sure", "Yes, 2 nights"] }),
    );
    expect(state.chips.every(({ action }) => action === "answer")).toBe(true);
    const tapped = applyTurn(state, "Not sure", turn());
    expect(tapped.periodIndex).toBe(0);
  });

  it("moves on when the AI says the step is complete, keeping its words", () => {
    const state = applyTurn(
      intake(),
      "no",
      turn({ reply: "Thanks.", stepComplete: true }),
    );
    expect(state.periodIndex).toBe(1);
    expect(state.followUps).toBe(0);
    expect(
      state.messages.some((m) => m.kind === "tathiq" && m.text === "Thanks."),
    ).toBe(true);
  });

  it("stops probing at the cap, and drops the extra question", () => {
    let state = intake();
    for (let i = 0; i < MAX_FOLLOW_UPS; i++) {
      state = applyTurn(state, "hmm", turn());
      expect(state.periodIndex).toBe(0);
    }
    state = applyTurn(state, "hmm", turn({ reply: "One more question?" }));
    expect(state.periodIndex).toBe(1);
    expect(
      state.messages.some(
        (m) => m.kind === "tathiq" && m.text === "One more question?",
      ),
    ).toBe(false);
  });

  it("always shows a reply that isn't another probing question", () => {
    let state = intake();
    for (let i = 0; i < MAX_FOLLOW_UPS; i++)
      state = applyTurn(state, "hmm", turn());
    const urgent = "Please get medical help now.";
    state = applyTurn(
      state,
      "chest pain now",
      turn({ reply: urgent, probing: false }),
    );
    expect(state.periodIndex).toBe(0);
    expect(lastTathiq(state)).toMatchObject({ text: urgent });
  });

  it("never cuts off someone who is still disclosing", () => {
    let state = intake();
    for (let i = 0; i < MAX_FOLLOW_UPS + 3; i++) {
      state = applyTurn(
        state,
        "and this",
        turn({ newFindings: [finding({ condition: `Item ${i}` })] }),
      );
    }
    expect(state.periodIndex).toBe(0);
    expect(state.findings).toHaveLength(MAX_FOLLOW_UPS + 3);
  });
});

describe("findings", () => {
  it("records a finding with a saved chip under the user's message", () => {
    const state = applyTurn(
      intake(),
      "tonsils",
      turn({ newFindings: [finding()] }),
    );
    const kinds = state.messages.slice(-3).map((m) => m.kind);
    expect(kinds).toEqual(["user", "saved", "tathiq"]);
    expect(state.freshFindingIds).toHaveLength(1);
  });

  it("treats a correction of the same condition as an update, with no new chip", () => {
    const first = applyTurn(intake(), "x", turn({ newFindings: [finding()] }));
    const id = first.findings[0].id;
    const state = applyTurn(
      first,
      "actually age 9",
      turn({
        removeFindingIds: [id],
        newFindings: [finding({ when: "Around age 9" })],
      }),
    );
    expect(state.findings).toHaveLength(1);
    expect(state.findings[0].when).toBe("Around age 9");
    expect(state.messages.filter((m) => m.kind === "saved")).toHaveLength(1);
  });

  it("doesn't list the same thing twice, or count it as new at the cap", () => {
    let state = applyTurn(intake(), "x", turn({ newFindings: [finding()] }));
    state = applyTurn(state, "x", turn({ newFindings: [finding()] }));
    expect(state.findings).toHaveLength(1);
    state = applyTurn(state, "x", turn({ newFindings: [finding()] }));
    expect(state.periodIndex).toBe(1);
  });

  it("files an out-of-order answer under the period the AI names", () => {
    const state = applyTurn(
      intake(),
      "my 30s surgery",
      turn({ newFindings: [finding({ periodKey: "30s" })] }),
    );
    expect(state.findings[0].periodKey).toBe("30s");
  });

  it("keeps a finding with an unknown person or period on the current step", () => {
    const state = applyTurn(
      intake(),
      "x",
      turn({ newFindings: [finding({ personId: "nope", periodKey: "nope" })] }),
    );
    expect(state.findings[0]).toMatchObject({
      personId: "p1",
      periodKey: "growing-up",
    });
  });

  it("edits, removes and restores from the panel without the AI", () => {
    const start = applyTurn(
      intake(),
      "x",
      turn({ newFindings: [finding({ needsDetail: true })] }),
    );
    const item = start.findings[0];
    const edited = editFinding(
      start,
      item.id,
      {
        condition: "Tonsillectomy",
        when: "2001",
        notes: "",
      },
      2026,
    );
    expect(edited.findings[0]).toMatchObject({
      condition: "Tonsillectomy",
      needsDetail: false,
    });
    const removed = removeFinding(edited, item.id);
    expect(removed.findings).toHaveLength(0);
    expect(restoreFinding(removed, item, 0).findings).toEqual([item]);
  });
});

describe("periodKeyForWhen, for a 34-year-old in 2026", () => {
  it.each([
    ["2025", "30s"],
    ["Around 2016", "20s"],
    ["2001", "growing-up"],
    ["Around age 8", "growing-up"],
    ["when I was 25", "20s"],
    ["in my 30s", "30s"],
    ["last year", "30s"],
    ["10 years ago", "20s"],
    ["in school", "growing-up"],
  ])("files %s under %s", (when, key) => {
    expect(periodKeyForWhen(when, 34, 2026, "decades")).toBe(key);
  });

  it.each([
    "",
    "not sure",
    "a while back",
    "2030",
    "1950",
    "age 50",
    "in my 40s",
  ])("doesn't guess from %s", (when) => {
    expect(periodKeyForWhen(when, 34, 2026, "decades")).toBeNull();
  });
});

describe("editing the date of a finding", () => {
  const start = () =>
    applyTurn(intake(), "x", turn({ newFindings: [finding()] }));
  const edit = (when: string) => ({
    condition: "Tonsils removed",
    when,
    notes: "Surgery",
  });

  it("moves it to the period the new date belongs to", () => {
    const state = start();
    const moved = editFinding(state, state.findings[0].id, edit("2025"), 2026);
    expect(moved.findings[0].periodKey).toBe("30s");
    expect(moved.freshFindingIds).toEqual([state.findings[0].id]);
    const periods = buildDeclaration(moved).people[0].periods;
    expect(periods[0].findings).toEqual([]);
    expect(periods[2].findings[0].when).toBe("2025");
  });

  it("stays put when the date can't be worked out", () => {
    const state = start();
    const kept = editFinding(
      state,
      state.findings[0].id,
      edit("not sure"),
      2026,
    );
    expect(kept.findings[0].periodKey).toBe("growing-up");
    expect(kept.findings[0].when).toBe("not sure");
  });

  it("stays put when only the condition or notes change", () => {
    const state = applyTurn(
      intake(),
      "x",
      turn({
        newFindings: [finding({ periodKey: "right-now", when: "2019" })],
      }),
    );
    const kept = editFinding(
      state,
      state.findings[0].id,
      { condition: "BP", when: "2019", notes: "Tablets" },
      2026,
    );
    expect(kept.findings[0].periodKey).toBe("right-now");
  });
});

describe("restoreFinding", () => {
  it("only brings back a line for a real person and period, with an id given out before", () => {
    const state = intake();
    const line = {
      id: "f1",
      personId: "p1",
      periodKey: "growing-up",
      condition: "Typhoid",
      when: "",
      notes: "",
      needsDetail: false,
    };
    expect(restoreFinding(state, { ...line, id: "f999" }, 0)).toBe(state);
    expect(restoreFinding(state, { ...line, personId: "p9" }, 0)).toBe(state);
    expect(restoreFinding(state, { ...line, periodKey: "90s" }, 0)).toBe(state);
  });

  it("puts an item back where it was", () => {
    const state = applyTurn(
      intake(),
      "x",
      turn({
        newFindings: [
          finding({ condition: "A" }),
          finding({ condition: "B" }),
          finding({ condition: "C" }),
        ],
      }),
    );
    const middle = state.findings[1];
    const restored = restoreFinding(removeFinding(state, middle.id), middle, 1);
    expect(restored.findings.map((f) => f.condition)).toEqual(["A", "B", "C"]);
    expect(restoreFinding(state, middle, 1)).toBe(state);
  });
});

describe("someone else", () => {
  it("ends a person with the email card, then the question", () => {
    const state = throughPeriods(intake("20"));
    expect(state.phase).toBe("someone-else");
    const kinds = state.messages.slice(-3).map((m) => m.kind);
    expect(kinds).toEqual(["tathiq", "email-card", "tathiq"]);
  });

  it("shows the sent state on later cards", () => {
    const sent = recordLinkSent(intake("20"), "a@b.co");
    const state = throughPeriods(sent);
    expect(
      state.messages.findLast((m) => m.kind === "email-card"),
    ).toMatchObject({
      sentTo: "a@b.co",
    });
  });

  it("finishes at the review button on No", () => {
    const state = answer(throughPeriods(intake("20")), chat.no);
    expect(state.phase).toBe("done");
    expect(state.messages.at(-1)?.kind).toBe("review");
    expect(state.chips).toEqual([]);
  });

  it("sends anything but a clear yes or no to the AI", () => {
    const state = throughPeriods(intake("20"));
    expect(needsAi(state, { text: "I forgot, I had diabetes" })).toBe(true);
    expect(needsAi(state, { text: chat.yes })).toBe(false);
    expect(needsAi(state, { text: chat.no })).toBe(false);
  });

  it("records a late detail, then asks the same question again", () => {
    const state = applyTurn(
      throughPeriods(intake("34")),
      "add diabetes in my 30s",
      turn({
        reply: "Added.",
        stepComplete: true,
        newFindings: [finding({ condition: "Diabetes", periodKey: "30s" })],
      }),
    );
    expect(state.phase).toBe("someone-else");
    expect(state.findings[0].periodKey).toBe("30s");
    expect(lastTathiq(state)).toMatchObject({ text: chat.askSomeoneElse });
    expect(state.chips.map(({ label }) => label)).toEqual([chat.no, chat.yes]);
    expect(state.periodIndex).toBe(state.people[0].periods.length);
  });

  it("files a late detail with no period under right now", () => {
    const state = applyTurn(
      throughPeriods(intake("20")),
      "x",
      turn({
        stepComplete: true,
        newFindings: [finding({ periodKey: "" })],
      }),
    );
    expect(state.findings[0].periodKey).toBe("right-now");
  });

  it("doesn't mistake a yes to the AI's question for adding someone", () => {
    const asked = applyTurn(
      throughPeriods(intake("20")),
      "add diabetes",
      turn({ reply: "Still on medicine?", choices: [chat.yes, chat.no] }),
    );
    expect(asked.aiAsking).toBe(true);
    expect(needsAi(asked, { text: chat.yes })).toBe(true);
    const answered = applyTurn(
      asked,
      chat.yes,
      turn({ reply: "Added.", stepComplete: true }),
    );
    expect(answered.aiAsking).toBe(false);
    expect(answered.phase).toBe("someone-else");
    expect(needsAi(answered, { text: chat.yes })).toBe(false);
  });

  it("adds after the review button, and keeps only one button", () => {
    const done = answer(throughPeriods(intake("20")), chat.no);
    expect(needsAi(done, { text: "no" })).toBe(true);
    const state = applyTurn(
      done,
      "add diabetes",
      turn({
        reply: "Added.",
        stepComplete: true,
        newFindings: [finding({ condition: "Diabetes", periodKey: "20s" })],
      }),
    );
    expect(state.phase).toBe("done");
    expect(state.findings).toHaveLength(1);
    expect(state.messages.at(-1)?.kind).toBe("review");
    expect(state.messages.filter((m) => m.kind === "review")).toHaveLength(1);
  });

  it("adds someone after No, from the Add someone else button", () => {
    const done = answer(throughPeriods(intake("34")), chat.no);
    const addAnswer = {
      text: chat.review.addSomeone,
      action: "add-person" as const,
    };
    expect(needsAi(done, addAnswer)).toBe(false);
    const asked = answerStep(done, addAnswer);
    expect(asked.phase).toBe("relationship");
    expect(lastTathiq(asked)).toMatchObject({ text: chat.askRelationship });
    // The Review button waits until their history is done.
    expect(asked.messages.some((m) => m.kind === "review")).toBe(false);

    const wife = answer(
      asked,
      "Spouse",
      "Asha",
      "33",
      chat.aware.yes("Spouse"),
      "Female",
    );
    expect(wife.people.map(({ relationship }) => relationship)).toEqual([
      null,
      "Spouse",
    ]);
    expect(wife.phase).toBe("period");
    const finished = answer(throughPeriods(wife), chat.no);
    expect(finished.phase).toBe("done");
    expect(finished.messages.filter((m) => m.kind === "review")).toHaveLength(
      1,
    );
  });

  it("starts adding someone when they type it, skipping a question already answered", () => {
    const done = answer(throughPeriods(intake("34")), chat.no);
    const asked = applyTurn(
      done,
      "I forgot to add my wife",
      turn({
        reply: "Of course, let's add her.",
        stepComplete: true,
        addPerson: "Spouse",
      }),
    );
    expect(asked.phase).toBe("other-name");
    expect(asked.draft.relationship).toBe("Spouse");
    expect(lastTathiq(asked)).toMatchObject({
      text: chat.askOtherName("Spouse"),
    });
    expect(asked.messages.at(-2)).toMatchObject({
      text: "Of course, let's add her.",
    });
    expect(asked.messages.some((m) => m.kind === "review")).toBe(false);

    const unsaid = applyTurn(
      done,
      "I need to add someone",
      turn({ reply: "Sure.", stepComplete: true, addPerson: "Not said" }),
    );
    expect(unsaid.phase).toBe("relationship");
    expect(lastTathiq(unsaid)).toMatchObject({ text: chat.askRelationship });
  });

  it("works from the someone-else question too, and ignores it mid-history", () => {
    const asking = throughPeriods(intake("34"));
    const added = applyTurn(
      asking,
      "my husband too",
      turn({
        reply: "Let's add him.",
        stepComplete: true,
        addPerson: "Spouse",
      }),
    );
    expect(added.phase).toBe("other-name");

    const midHistory = applyTurn(
      intake("34"),
      "also my wife",
      turn({ reply: "We'll get to her after this.", addPerson: "Spouse" }),
    );
    expect(midHistory.phase).toBe("period");
  });

  it("can record for an earlier person from a later one", () => {
    const second = answer(
      throughPeriods(intake("34")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
      "Yes, she knows",
    );
    const state = applyTurn(
      second,
      "I forgot, I had dengue in my 20s",
      turn({
        newFindings: [
          finding({ personId: "p1", periodKey: "20s", condition: "Dengue" }),
        ],
      }),
    );
    expect(state.findings[0]).toMatchObject({
      personId: "p1",
      periodKey: "20s",
    });
    expect(state.currentPerson).toBe(1);
  });

  it("doesn't ask gender for a mother, and goes through her periods next", () => {
    const state = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
      chat.aware.yes("Mother"),
    );
    expect(state.phase).toBe("period");
    expect(state.currentPerson).toBe(1);
    expect(state.periodIndex).toBe(0);
    expect(state.people[1]).toMatchObject({
      name: "Sunita",
      gender: "Female",
      relationship: "Mother",
    });
    expect(genderFromRelationship("Son")).toBe("Male");
  });

  it("asks gender for a spouse or someone else", () => {
    const state = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Spouse",
      "Asha",
      "33",
      chat.aware.yes("Spouse"),
    );
    expect(state.phase).toBe("other-gender");
    expect(answer(state, "Other").people[1].gender).toBe("Other");
  });

  it("asks whether another adult knows, and records only a yes", () => {
    const asked = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
    );
    expect(asked.phase).toBe("aware");
    expect(lastTathiq(asked)).toMatchObject({
      text: chat.aware.question("Sunita", "Mother"),
    });
    expect(asked.chips.map(({ label }) => label)).toEqual([
      "Yes, she knows",
      chat.aware.notYet,
    ]);
    const added = answer(asked, "Yes, she knows");
    expect(added.people[1].awareConfirmed).toBe(true);
  });

  it.each(["not yet", "she doesn't know", "not sure", "No"])(
    "doesn't record awareness from %s",
    (reply) => {
      const asked = answer(
        throughPeriods(intake("20")),
        chat.yes,
        "Mother",
        "Sunita",
        "61",
      );
      const state = answer(asked, reply);
      expect(state.people).toHaveLength(1);
      expect(JSON.stringify(state.draft)).not.toContain("awareConfirmed");
    },
  );

  it("asks again when the awareness answer is unclear", () => {
    const asked = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
    );
    const state = answer(asked, "hmm");
    expect(state.phase).toBe("aware");
    expect(state.chips).toEqual(asked.chips);
    const notYet = answer(asked, chat.aware.notYet);
    const unclear = answer(notYet, "no");
    expect(unclear.phase).toBe("aware-check");
    expect(unclear.people).toHaveLength(1);
  });

  it("asks a spouse's awareness with 'they'", () => {
    const asked = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Spouse",
      "Asha",
      "33",
    );
    expect(asked.chips[0].label).toBe("Yes, they know");
  });

  it("after Not yet, offers the link card, then I've checked records awareness", () => {
    const notYet = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
      chat.aware.notYet,
    );
    expect(notYet.phase).toBe("aware-check");
    expect(notYet.messages.at(-1)?.kind).toBe("email-card");
    expect(notYet.people).toHaveLength(1);
    expect(JSON.stringify(notYet.people)).not.toContain("awareConfirmed");
    const checked = answer(notYet, chat.aware.checked);
    expect(checked.people[1]).toMatchObject({
      name: "Sunita",
      awareConfirmed: true,
    });
  });

  it("skipping removes every trace of that person, then asks about someone else", () => {
    const before = throughPeriods(intake("20"));
    const askedRelationship = answer(before, chat.yes);
    const skipped = answer(
      askedRelationship,
      "Mother",
      "Sunita",
      "61",
      chat.aware.notYet,
      chat.aware.skip("Sunita", "Mother"),
    );
    const text = JSON.stringify(skipped);
    expect(text).not.toContain("Sunita");
    expect(text).not.toContain("61");
    expect(text).not.toContain(chat.askRelationship);
    expect(skipped.people).toHaveLength(1);
    expect(skipped.phase).toBe("someone-else");
    expect(skipped.messages.slice(-2)).toMatchObject([
      { kind: "divider", text: chat.aware.skipped },
      { kind: "tathiq", text: chat.askSomeoneElse },
    ]);
    expect(
      skipped.messages.slice(0, askedRelationship.messages.length - 1),
    ).toEqual(askedRelationship.messages.slice(0, -1));
  });

  it("lets them change their mind mid-way, as typed in a real chat", () => {
    const done = answer(throughPeriods(intake("34")), chat.no);
    const asked = applyTurn(
      done,
      "add my wife",
      turn({
        reply: "Of course, let's add your wife.",
        stepComplete: true,
        addPerson: "Spouse",
      }),
    );
    const atAge = answer(asked, chat.skipName);
    expect(atAge.phase).toBe("other-age");
    expect(atAge.chips.map(({ label }) => label)).toEqual([chat.dontAdd]);

    const stopped = answer(atAge, "no need we are done");
    expect(stopped.phase).toBe("done");
    expect(stopped.people).toHaveLength(1);
    expect(stopped.draft).toEqual({});
    expect(stopped.messages.slice(-3)).toMatchObject([
      { kind: "divider", text: chat.aware.skipped },
      { kind: "tathiq", text: chat.readyToReview },
      { kind: "review" },
    ]);
    const text = JSON.stringify(stopped.messages);
    expect(text).not.toContain(chat.askOtherAge("Spouse"));
    expect(text).not.toContain("no need we are done");
    expect(stopped.messages.filter((m) => m.kind === "review")).toHaveLength(1);
    // The request itself stays, so the chat still reads naturally.
    expect(text).toContain("add my wife");

    expect(
      answer(atAge, "nono i dont want to do this for anyone elseas of now")
        .phase,
    ).toBe("done");
  });

  it("offers Don't add them at every step, and it goes to the review", () => {
    const asked = answer(throughPeriods(intake("20")), chat.yes);
    expect(asked.chips.at(-1)?.label).toBe(chat.dontAdd);
    expect(answer(asked, chat.dontAdd).phase).toBe("done");

    const atName = answer(asked, "Spouse");
    expect(atName.chips.map(({ label }) => label)).toEqual([
      chat.skipName,
      chat.dontAdd,
    ]);
    expect(answer(atName, chat.dontAdd).phase).toBe("done");
    expect(answer(atName, "no").phase).toBe("done");

    const atGender = answer(atName, "Asha", "33", chat.aware.yes("Spouse"));
    expect(atGender.phase).toBe("other-gender");
    expect(atGender.chips.at(-1)?.label).toBe(chat.dontAdd);
    const stopped = answer(atGender, chat.dontAdd);
    expect(stopped.phase).toBe("done");
    expect(JSON.stringify(stopped)).not.toContain("Asha");
  });

  it("understands a typed change of mind at the awareness questions too", () => {
    const aware = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
    );
    expect(aware.phase).toBe("aware");
    const stopped = answer(aware, "I don't want to add her");
    expect(stopped.phase).toBe("done");
    expect(JSON.stringify(stopped)).not.toContain("Sunita");
    // "Not now" still means "Not yet" here, which offers its own skip.
    expect(answer(aware, "not now").phase).toBe("aware-check");

    const checking = answer(aware, chat.aware.notYet);
    expect(answer(checking, "never mind, cancel").phase).toBe("done");
  });

  it("still reads real answers that begin like a no", () => {
    const atName = answer(throughPeriods(intake("20")), chat.yes, "Mother");
    expect(answer(atName, "Nora").draft.name).toBe("Nora");
    const atAge = answer(atName, "Sunita");
    const aged = answer(atAge, "No, she's 61");
    expect(aged.phase).toBe("aware");
    expect(aged.draft.ageYears).toBe(61);
    // Anything else unclear is asked again, not taken as a change of mind.
    expect(lastTathiq(answer(atAge, "hmm"))).toMatchObject({
      text: chat.otherAgeInvalid,
    });
  });

  it("lets another person's name be skipped, and says 'your mother' instead", () => {
    const asked = answer(throughPeriods(intake("20")), chat.yes, "Mother");
    expect(lastTathiq(asked)).toMatchObject({
      text: "What's her name? You can skip this.",
    });
    expect(asked.chips.map(({ label }) => label)).toEqual([
      chat.skipName,
      chat.dontAdd,
    ]);
    const aware = answer(asked, chat.skip, "61");
    expect(lastTathiq(aware)).toMatchObject({
      text: "Does your mother know you're recording her health history, and is she okay with it?",
    });
    const notYet = answer(aware, chat.aware.notYet);
    expect(notYet.chips[1].label).toBe("Skip your mother for now");
    const added = answer(notYet, chat.aware.checked);
    expect(added.people[1]).toMatchObject({
      name: null,
      relationship: "Mother",
    });
    const texts = added.messages.flatMap((m) =>
      m.kind === "tathiq" || m.kind === "divider" ? [m.text] : [],
    );
    expect(texts).toContain(
      "Thanks. Let's go through your mother's history now.",
    );
    expect(texts).toContain("Mother · Growing up (0–19)");
    expect(texts).toContain(
      "Let's start with when your mother was growing up. Anything health-related, big or small?",
    );
  });

  it("says 'this person' for someone else, and asks their gender that way", () => {
    const state = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Someone else",
      chat.skip,
      "40",
      "Yes, they know",
    );
    expect(lastTathiq(state)).toMatchObject({
      text: "And this person's gender?",
    });
  });

  it("tells two unnamed people apart by age", () => {
    let state = throughPeriods(intake("34"));
    state = answer(state, chat.yes, "Son", chat.skip, "8");
    state = throughPeriods(state);
    state = answer(state, chat.yes, "Son", chat.skip, "5");
    expect(buildDeclaration(state).people.map(({ name }) => name)).toEqual([
      "Priya",
      "Son, 8yr",
      "Son, 5yr",
    ]);
    // Earlier dividers update too, so the first son is "Son, 8yr" everywhere.
    const titles = state.messages
      .filter((m) => m.kind === "divider" && m.personId)
      .map((m) => dividerTitle(state, m));
    expect(titles).toContain("Son, 8yr · Childhood so far");
    expect(titles).toContain("Son, 5yr · Childhood so far");
    expect(titles).not.toContain("Son · Childhood so far");
  });

  it("doesn't ask about a child's awareness", () => {
    const state = answer(
      throughPeriods(intake("34")),
      chat.yes,
      "Son",
      "Rohan",
      "8",
    );
    expect(state.phase).toBe("period");
    expect(state.people[1].awareConfirmed).toBeUndefined();
  });

  it("asks the question again after each person", () => {
    const second = answer(
      throughPeriods(intake("20")),
      chat.yes,
      "Son",
      "Rohan",
      "8 months",
    );
    expect(second.people[1].ageYears).toBe(0);
    expect(throughPeriods(second).phase).toBe("someone-else");
  });
});

describe("declaration", () => {
  it("shows each period's state and counts from recorded findings", () => {
    const state = applyTurn(
      endPeriod(intake()),
      "x",
      turn({
        newFindings: [
          finding({ periodKey: "20s", needsDetail: true, condition: "Dengue" }),
        ],
      }),
    );
    const declaration = buildDeclaration(state);
    expect(declaration.people[0].periods.map((p) => p.state)).toEqual([
      "done",
      "now",
      "upcoming",
      "upcoming",
    ]);
    expect(declaration).toMatchObject({
      periodsDone: 1,
      periodsTotal: 4,
      itemsRecorded: 1,
      needsDetail: 1,
    });
    expect(declaration.people[0].periods[1].findings[0].condition).toBe(
      "Dengue",
    );
  });
});

describe("resumeConversation", () => {
  it("shows a changed notice before continuing, then returns to the same place", () => {
    const state = { ...intake(), consentVersion: "older" };
    const resumed = resumeConversation(state);
    expect(resumed.phase).toBe("consent");
    expect(resumed.messages.at(-1)?.kind).toBe("consent");
    expect(needsAi(resumed, { text: "I had dengue" })).toBe(false);
    const back = answerStep(resumed, { text: chat.consent.agree });
    expect(back.consentVersion).toBe(chat.consent.version);
    expect(back.phase).toBe("period");
    expect(back.chips).toEqual(state.chips);
    expect(lastTathiq(back)).toMatchObject({
      text: chat.periodQuestion(state.people[0], state.people[0].periods[0]),
    });
  });

  it("welcomes them by name and asks the last question again, with its chips", () => {
    const state = recordLinkSent(intake(), "a@tathiq.test");
    const resumed = resumeConversation(state);
    const questionText = chat.periodQuestion(
      state.people[0],
      state.people[0].periods[0],
    );
    expect(resumed.messages.slice(-4)).toMatchObject([
      { kind: "divider", text: chat.linkSentDivider("a@tathiq.test") },
      { kind: "divider", text: "Welcome back, Priya" },
      { kind: "divider", personId: "p1", periodKey: "growing-up" },
      { kind: "tathiq", text: questionText },
    ]);
    // Asked once, below Welcome back, not twice.
    const asked = resumed.messages.filter(
      (m) => m.kind === "tathiq" && m.text === questionText,
    );
    expect(asked).toHaveLength(1);
    expect(resumed.chips).toEqual(state.chips);
    expect(resumed.phase).toBe(state.phase);
  });

  it("keeps everything answered, and moves only the unanswered question", () => {
    const state = applyTurn(
      intake(),
      "tonsils",
      turn({ newFindings: [finding()] }),
    );
    const resumed = resumeConversation(state);
    const kept = resumed.messages.slice(0, state.messages.length - 1);
    expect(kept).toEqual(state.messages.slice(0, -1));
    expect(resumed.messages.filter((m) => m.kind === "saved")).toHaveLength(1);
    expect(resumed.messages.at(-1)).toMatchObject({ text: "Anything else?" });
    expect(
      resumed.messages.filter(
        (m) => m.kind === "tathiq" && m.text === "Anything else?",
      ),
    ).toHaveLength(1);
  });

  it("shows Welcome back once when they leave again without answering", () => {
    const state = answer(throughPeriods(intake("34")), chat.yes, "Spouse");
    const twice = resumeConversation(resumeConversation(state));
    const welcomes = twice.messages.filter(
      (m) => m.kind === "divider" && m.text.startsWith("Welcome back"),
    );
    expect(welcomes).toHaveLength(1);
    expect(twice.messages.slice(-2)).toMatchObject([
      { kind: "divider", text: "Welcome back, Priya" },
      { kind: "tathiq", text: chat.askOtherName("Spouse") },
    ]);

    // Once they answer, the next visit adds its own Welcome back below it.
    const answered = answer(twice, chat.skip);
    const again = resumeConversation(answered);
    expect(
      again.messages.filter(
        (m) => m.kind === "divider" && m.text.startsWith("Welcome back"),
      ),
    ).toHaveLength(2);

    // With a period divider in between, the old Welcome back still goes.
    const inPeriod = resumeConversation(resumeConversation(intake()));
    expect(
      inPeriod.messages.filter(
        (m) => m.kind === "divider" && m.text.startsWith("Welcome back"),
      ),
    ).toHaveLength(1);
  });

  it("doesn't use a name they skipped", () => {
    const state = answer(agreed(), "34", "Male", chat.skip);
    expect(
      resumeConversation(state).messages.find(
        (m) => m.kind === "divider" && m.text.startsWith("Welcome back"),
      ),
    ).toMatchObject({ text: "Welcome back" });
  });

  it("shows the Review button again when they had finished", () => {
    let state = intake("19");
    state = throughPeriods(state);
    state = answer(state, chat.no);
    const resumed = resumeConversation(state);
    expect(resumed.messages.at(-1)?.kind).toBe("review");
    expect(resumed.messages.filter((m) => m.kind === "review")).toHaveLength(1);
  });
});

describe("buildTurnContext", () => {
  it("never sends a name, only labels like Mother, 61", () => {
    const state = answer(
      throughPeriods(intake("34")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
      "Yes, she knows",
    );
    const context = buildTurnContext(state, "she had cataract surgery");
    const sent = JSON.stringify(context);
    expect(sent).not.toContain("Sunita");
    expect(sent).not.toContain("Priya");
    expect(context.family.map(({ label }) => label)).toEqual([
      "You",
      "Mother, 61",
    ]);
  });

  it("hides names however they're written, in any script", () => {
    const people = [
      { ...intake().people[0] },
      {
        id: "p2",
        relationship: "Mother" as const,
        name: "सुनीता Devi",
        ageYears: 61,
        gender: "Female" as const,
        periods: [],
      },
    ];
    expect(hideNames(people, "priya and PRIYA met सुनीता Devi.")).toBe(
      "You and You met Mother, 61.",
    );
    expect(hideNames(people, "Priyanka")).toBe("Priyanka");
  });

  it("hides a name in a tapped chip, but not in what was typed", () => {
    const state = answer(
      throughPeriods(intake("34")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
      "Yes, she knows",
    );
    const asked = applyTurn(state, "add migraine", {
      ...turn(),
      reply: "Who is this for?",
      choices: ["Mother, 61", "You"],
    });
    expect(buildTurnContext(asked, "Sunita").answer).toBe("Mother, 61");
    expect(buildTurnContext(asked, "for Sunita's knee").answer).toBe(
      "for Sunita's knee",
    );
  });

  it("sends what the person typed as they typed it", () => {
    const state = intake("34");
    expect(buildTurnContext(state, "Ask Priya's doctor").answer).toBe(
      "Ask Priya's doctor",
    );
  });

  it("puts names back into the AI's reply and choices", () => {
    const state = answer(
      throughPeriods(intake("34")),
      chat.yes,
      "Mother",
      "Sunita",
      "61",
      "Yes, she knows",
    );
    const next = applyTurn(state, "x", {
      ...turn(),
      reply: "When did Mother, 61 have it?",
      choices: ["Mother, 61", "You"],
    });
    expect(lastTathiq(next)).toMatchObject({
      text: "When did Sunita have it?",
    });
    expect(next.chips.map(({ label }) => label)).toEqual(["Sunita", "You"]);
  });

  it("sends the family, findings, step and messages on every turn", () => {
    let state = applyTurn(
      intake(),
      "tonsils",
      turn({ newFindings: [finding()] }),
    );
    state = endPeriod(state);
    const context = buildTurnContext(state, "dengue");
    expect(context.family).toEqual([
      {
        id: "p1",
        label: "You",
        relationship: "self",
        ageYears: 34,
        gender: "Female",
        periodKeys: ["growing-up", "20s", "30s", "right-now"],
      },
    ]);
    expect(context.findings).toHaveLength(1);
    expect(context.current.period?.key).toBe("20s");
    expect(context.next).toMatchObject({ period: { key: "30s" } });
    expect(context.recentMessages.at(-1)?.from).toBe("tathiq");
    expect(context.answer).toBe("dengue");
  });

  it("has no current period once the history has ended", () => {
    let state = intake("19");
    state = throughPeriods(state);
    const context = buildTurnContext(state, "add diabetes");
    expect(context.current.period).toBeNull();
    expect(context.next).toBe("ask-about-someone-else");
    const done = answer(state, chat.no);
    expect(buildTurnContext(done, "x").next).toBe("ready-to-review");
  });

  it("says when the next step is the someone-else question", () => {
    let state = intake("19");
    state = endPeriod(state);
    expect(buildTurnContext(state, "x").next).toBe("ask-about-someone-else");
  });
});
