import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import type { Chip } from "@/flow/types";
import { intentsOf, matchChip } from "./answers";

const { chat } = copy;
const answer = (label: string): Chip => ({ label, action: "answer" });
const moveOn = (label: string): Chip => ({ label, action: "end-period" });
const said = (spoken: string, chips: Chip[]) => matchChip(spoken, chips)?.label;

// Every set of chips Tathiq shows after "I agree", and things people really say.
describe("every chip can be answered by voice", () => {
  it("moving on from a period, in many ways", () => {
    const chips = [moveOn(chat.nothingComesToMind)];
    for (const spoken of [
      "Nothing comes to mind",
      "nothing comes to my mind",
      "No no, move on",
      "no",
      "nope",
      "let's go",
      "move ahead",
      "Next.",
      "nothing",
      "that's all",
      "skip",
      "aage chalo",
      "kuch nahi",
      "Um, no, let's move on please",
    ]) {
      expect(said(spoken, chips), spoken).toBe(chat.nothingComesToMind);
    }
  });

  it("moving on after sharing something, or with the AI's Move on chip", () => {
    expect(said("that's it", [moveOn(chat.nothingElse)])).toBe(
      chat.nothingElse,
    );
    expect(said("nothing else", [answer(chat.nothingElse)])).toBe(
      chat.nothingElse,
    );
    expect(said("no, let's move on", [answer("Move on to 20s")])).toBe(
      "Move on to 20s",
    );
  });

  it("keeps anything with real content for the AI", () => {
    const chips = [moveOn(chat.nothingComesToMind)];
    expect(
      said("Nothing else, but I had asthma as a child", chips),
    ).toBeUndefined();
    expect(
      said("I forgot, I had jaundice in childhood", chips),
    ).toBeUndefined();
    expect(said("no wait, I had typhoid in 2019", chips)).toBeUndefined();
  });

  it("gender", () => {
    const chips = chat.genders.map(answer);
    expect(said("male", chips)).toBe("Male");
    expect(said("I'm a man", chips)).toBe("Male");
    expect(said("female", chips)).toBe("Female");
    expect(said("I am a woman", chips)).toBe("Female");
    expect(said("mahila", chips)).toBe("Female");
    expect(said("other", chips)).toBe("Other");
  });

  it("yes and no", () => {
    const chips = [answer(chat.no), answer(chat.yes)];
    expect(said("yeah", chips)).toBe(chat.yes);
    expect(said("haan", chips)).toBe(chat.yes);
    expect(said("no no", chips)).toBe(chat.no);
    expect(said("nahi", chips)).toBe(chat.no);
    // Moving on isn't offered here, so "no, move on" is a no.
    expect(said("no, let's move on", chips)).toBe(chat.no);
    // Asked about someone else: being done means no.
    for (const spoken of [
      "No, that's everyone",
      "that's all",
      "nothing else",
      "nobody else",
      "no one",
      "just me",
      "only me",
    ]) {
      expect(said(spoken, chips), spoken).toBe(chat.no);
    }
    expect(said("Yes, my mom", chips)).toBe(chat.yes);
  });

  it("skipping a name, or not adding someone", () => {
    expect(said("skip it", [answer(chat.skip)])).toBe(chat.skip);
    const other = [answer(chat.skipName), answer(chat.dontAdd)];
    expect(said("I'd rather not say", other)).toBe(chat.skipName);
    expect(said("don't add her", other)).toBe(chat.dontAdd);
    expect(said("never mind", other)).toBe(chat.dontAdd);
  });

  it("moving on from the name question means skipping it, never a name", () => {
    for (const spoken of ["No, no, move on", "no", "next", "let's go"]) {
      expect(said(spoken, [answer(chat.skip)]), spoken).toBe(chat.skip);
      expect(
        said(spoken, [answer(chat.skipName), answer(chat.dontAdd)]),
        spoken,
      ).toBe(chat.skipName);
    }
  });

  it("a no about whether they know stays a no, not skipping them", () => {
    const chips = [
      answer(chat.aware.yes("Mother")),
      answer(chat.aware.notYet),
      answer(chat.aware.skip(null, "Mother")),
    ];
    expect(said("no", chips)).toBe(chat.aware.notYet);
    expect(said("skip her for now", chips)).toBe(
      chat.aware.skip(null, "Mother"),
    );
  });

  it("who someone is", () => {
    const chips = [...chat.relationships.map(answer), answer(chat.dontAdd)];
    expect(said("my mom", chips)).toBe("Mother");
    expect(said("papa", chips)).toBe("Father");
    expect(said("my wife", chips)).toBe("Spouse");
    expect(said("beti", chips)).toBe("Daughter");
    expect(said("someone else", chips)).toBe("Someone else");
  });

  it("whether they know", () => {
    const chips = [
      answer(chat.aware.yes("Mother")),
      answer(chat.aware.notYet),
      answer(chat.dontAdd),
    ];
    expect(said("yes she knows", chips)).toBe(chat.aware.yes("Mother"));
    expect(said("haan", chips)).toBe(chat.aware.yes("Mother"));
    expect(said("not yet", chips)).toBe(chat.aware.notYet);
    expect(said("no", chips)).toBe(chat.aware.notYet);
    const check = [
      answer(chat.aware.checked),
      answer(chat.aware.skip(null, "Mother")),
    ];
    expect(said("I've checked, she knows now", check)).toBe(chat.aware.checked);
    expect(said("skip her for now", check)).toBe(
      chat.aware.skip(null, "Mother"),
    );
  });

  it("an age typed wrong, and the AI's own choices", () => {
    expect(said("I typed it wrong", [answer(chat.minor.typedWrong)])).toBe(
      chat.minor.typedWrong,
    );
    const choices = [answer("Not sure"), answer("Yes, 2 nights")];
    expect(said("I don't remember", choices)).toBe("Not sure");
    expect(said("yes", choices)).toBe("Yes, 2 nights");
  });

  it("the Review and Add someone buttons", () => {
    const buttons = [
      answer(chat.review.button),
      answer(chat.review.addSomeone),
    ];
    expect(said("let's review", buttons)).toBe(chat.review.button);
    expect(said("show my declaration", buttons)).toBe(chat.review.button);
    expect(said("add someone else", buttons)).toBe(chat.review.addSomeone);
  });
});

describe("what a spoken answer means", () => {
  it("only when it's nothing more than the answer", () => {
    expect(intentsOf("no no move on")).toEqual(new Set(["no", "move-on"]));
    expect(intentsOf("I had dengue")).toBeNull();
    expect(intentsOf("")).toBeNull();
  });
});

describe("Hinglish and Devanagari answers", () => {
  const yesNo = [answer("Yes"), answer("No")];
  it.each([
    ["Haan", "Yes"],
    ["haan ji", "Yes"],
    ["हाँ", "Yes"],
    ["हां जी", "Yes"],
    ["Nahi nahi nahi bhai", "No"],
    ["नहीं नहीं नहीं भाई", "No"],
    ["ji nahi", "No"],
  ])("reads %s as %s", (spoken, label) => {
    expect(said(spoken, yesNo)).toBe(label);
  });

  it("moves on from a period with नहीं or कुछ नहीं", () => {
    const chips = [moveOn(chat.nothingComesToMind)];
    expect(said("नहीं", chips)).toBe(chat.nothingComesToMind);
    expect(said("कुछ नहीं", chips)).toBe(chat.nothingComesToMind);
  });
});
