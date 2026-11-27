import { describe, expect, it } from "vitest";
import { applyTurn } from "./engine";
import { finding, person, reviewState } from "./fixtures.test-support";
import {
  addFinding,
  allChecked,
  answerDetail,
  checkPerson,
  createDeclaration,
  dateInIndia,
  detailQuestion,
  reviseFinding,
  setName,
  settleReview,
} from "./review";

const you = person({ id: "p1" });
const mother = person({ id: "p2", relationship: "Mother", ageYears: 61 });
const flagged = finding({
  id: "f1",
  condition: "Gallbladder removed",
  periodKey: "30s",
  when: "Around 2022",
  procedure: "Surgery",
  needsDetail: true,
});
const typhoid = finding({ id: "f2", periodKey: "20s" });
const state = () => reviewState([you, mother], [flagged, typhoid]);
const details = {
  condition: "Typhoid",
  when: "2015",
  notes: "",
  hospitalised: "yes" as const,
  stayLength: "4 days",
};

describe("the question for a line that needs one detail", () => {
  it("asks for the date first, then the hospital stay, then anything else", () => {
    expect(
      detailQuestion(finding({ id: "a", when: "", needsDetail: true })),
    ).toBe("when");
    expect(detailQuestion(flagged)).toBe("hospital");
    expect(detailQuestion({ ...flagged, hospitalised: "no" })).toBe("other");
    expect(detailQuestion(typhoid)).toBeNull();
  });

  it("takes No or Not sure for a hospital stay", () => {
    const answered = answerDetail(state(), "f1", "unsure").findings[0];
    expect(answered).toMatchObject({
      hospitalised: "unsure",
      needsDetail: false,
    });
    expect(answerDetail(state(), "f1", "no").findings[0].hospitalised).toBe(
      "no",
    );
  });

  it("takes Not sure for a date, and ignores an answer that doesn't fit", () => {
    const noDate = reviewState(
      [you],
      [finding({ id: "f1", when: "", needsDetail: true })],
    );
    expect(answerDetail(noDate, "f1", "unsure").findings[0]).toMatchObject({
      whenUnsure: true,
      needsDetail: false,
    });
    expect(answerDetail(noDate, "f1", "no")).toEqual(noDate);
  });
});

describe("checking a person's history", () => {
  it("stays blocked until their questions are answered", () => {
    expect(checkPerson(state(), "p1").people[0].checked).toBeUndefined();
    const answered = answerDetail(state(), "f1", "unsure");
    expect(checkPerson(answered, "p1").people[0].checked).toBe(true);
  });

  it("isn't blocked by someone else's questions", () => {
    expect(checkPerson(state(), "p2").people[1].checked).toBe(true);
  });

  it("is cleared when one of their lines is edited, removed or added", () => {
    const checked = checkPerson(
      checkPerson(answerDetail(state(), "f1", "no"), "p1"),
      "p2",
    );
    expect(allChecked(checked)).toBe(true);
    const edited = settleReview(
      checked,
      reviseFinding(checked, "f2", details, 2026),
    );
    expect(edited.people.map((p) => p.checked)).toEqual([undefined, true]);
    const added = settleReview(
      checked,
      addFinding(checked, "p2", "60s", { ...details, condition: "Cataract" }),
    );
    expect(added.people.map((p) => p.checked)).toEqual([true, undefined]);
  });

  it("is cleared when the chat adds a line for them later", () => {
    const checked = checkPerson(state(), "p2");
    const afterChat = applyTurn(checked, "mum had dengue", {
      reply: "Added.",
      probing: false,
      stepComplete: true,
      removeFindingIds: [],
      newFindings: [
        {
          personId: "p2",
          periodKey: "50s",
          condition: "Dengue",
          when: "2016",
          notes: "",
          needsDetail: false,
        },
      ],
    });
    expect(settleReview(checked, afterChat).people[1].checked).toBeUndefined();
  });

  it("stays when only a name or the grouping changes", () => {
    const checked = checkPerson(state(), "p2");
    const named = settleReview(checked, setName(checked, "p2", " Sunita "));
    expect(named.people[1]).toMatchObject({ name: "Sunita", checked: true });
  });
});

describe("creating the declaration", () => {
  const ready = () =>
    checkPerson(checkPerson(answerDetail(state(), "f1", "no"), "p1"), "p2");
  const now = new Date("2026-11-07T20:00:00Z");

  it("needs everyone checked, and uses the date in India", () => {
    expect(createDeclaration(state(), now).declaredOn).toBeNull();
    // 1:30 am on the 8th in India.
    expect(createDeclaration(ready(), now).declaredOn).toBe("2026-11-08");
    expect(dateInIndia(new Date("2026-11-07T10:00:00Z"))).toBe("2026-11-07");
  });

  it("must be created again after any change, including a name", () => {
    const created = createDeclaration(ready(), now);
    const named = settleReview(created, setName(created, "p1", "Priya"));
    expect(named.declaredOn).toBeNull();
    const edited = settleReview(
      created,
      reviseFinding(created, "f2", details, 2026),
    );
    expect(edited.declaredOn).toBeNull();
    expect(settleReview(created, created).declaredOn).toBe("2026-11-08");
  });

  it("must be created again when someone new is added, after they're checked", () => {
    const created = createDeclaration(ready(), now);
    const withWife = settleReview(created, {
      ...created,
      people: [
        ...created.people,
        person({ id: "p3", relationship: "Spouse", ageYears: 33 }),
      ],
    });
    expect(withWife.declaredOn).toBeNull();
    expect(allChecked(withWife)).toBe(false);
  });
});

describe("editing and adding lines", () => {
  it("saves every field, clears the open question, and moves a changed date", () => {
    const revised = reviseFinding(
      state(),
      "f1",
      {
        condition: "Gallbladder removed",
        when: "2003",
        status: "recovered",
        hospitalised: "yes",
        stayLength: " 2 nights ",
        procedure: "Surgery",
        medication: "",
        notes: "",
      },
      2026,
    ).findings[0];
    expect(revised).toEqual({
      id: "f1",
      personId: "p1",
      periodKey: "growing-up",
      condition: "Gallbladder removed",
      when: "2003",
      notes: "",
      needsDetail: false,
      status: "recovered",
      hospitalised: "yes",
      stayLength: "2 nights",
      procedure: "Surgery",
    });
  });

  it("drops how long when the stay isn't a Yes", () => {
    const revised = reviseFinding(
      state(),
      "f2",
      { ...details, hospitalised: "no" },
      2026,
    ).findings[1];
    expect(revised.stayLength).toBeUndefined();
  });

  it("marks added lines as added by the person, under the chosen period", () => {
    const added = addFinding(state(), "p2", "60s", {
      ...details,
      condition: "Cataract",
    });
    expect(added.findings.at(-1)).toMatchObject({
      id: "f100",
      personId: "p2",
      periodKey: "60s",
      addedBy: "person",
    });
    expect(addFinding(state(), "p2", "70s", details)).toEqual(state());
    expect(
      addFinding(state(), "p1", "20s", { ...details, condition: " " }),
    ).toEqual(state());
  });

  it("ignores an empty name", () => {
    expect(setName(state(), "p1", "  ")).toEqual(state());
  });
});

describe("what code tracks survives the AI re-recording a line", () => {
  it("keeps a date marked not sure, and who added the line", () => {
    const own = finding({
      id: "f1",
      condition: "Asthma",
      when: "",
      whenUnsure: true,
      addedBy: "person",
    });
    const after = applyTurn(reviewState([you], [own]), "she uses an inhaler", {
      reply: "Noted.",
      probing: false,
      stepComplete: true,
      removeFindingIds: ["f1"],
      newFindings: [
        {
          personId: "p1",
          periodKey: "growing-up",
          condition: "Asthma",
          when: "",
          notes: "",
          medication: "Inhaler",
          needsDetail: false,
        },
      ],
    });
    expect(after.findings).toEqual([
      expect.objectContaining({
        condition: "Asthma",
        medication: "Inhaler",
        whenUnsure: true,
        addedBy: "person",
      }),
    ]);
  });
});
