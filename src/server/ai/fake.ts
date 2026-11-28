import "server-only";
import type { TurnContext } from "@/flow/context";
import type { AiTurn, NewFinding, Relationship } from "@/flow/types";
import { keyHoldingAge } from "@/flow/periods";
import type { AiProvider } from "./provider";

const THINKING_MS = 900;
// Typing these in a test exercises the slow and failed reply states.
const FAKE_FAIL_TEXT = "__fail__";
const FAKE_SLOW_TEXT = "__slow__";
const SLOW_MS = 21_000;

const ENDS_PERIOD = /^(no\b|nope|nothing|none)/i;

function reply(text: string, extra: Partial<AiTurn> = {}): AiTurn {
  return {
    reply: text,
    newFindings: [],
    removeFindingIds: [],
    stepComplete: false,
    probing: true,
    ...extra,
  };
}

const ADD_REQUEST =
  /^(?:please\s+)?add\s+(.+?)(?:\s+for\s+(.+?))?(?:\s+in\s+(?:my|his|her|their)\s+(\d0)s)?\.?$/i;

function findPerson(context: TurnContext, words: string) {
  const text = words.toLowerCase();
  return context.family.find(
    ({ relationship }) =>
      (relationship === "self" && /\b(me|myself|my own)\b/.test(text)) ||
      text.includes(relationship.toLowerCase()),
  );
}

function addRequest(
  context: TurnContext,
  condition: string,
  who: string | undefined,
  decade: string | undefined,
): AiTurn {
  const person = who
    ? findPerson(context, who)
    : context.family.length === 1
      ? context.family[0]
      : undefined;
  if (!person) return reply("Who is this for?");
  const afterHistory = !context.current.period;
  return reply(
    afterHistory ? "Added." : "Added. Anything else from this time?",
    {
      stepComplete: afterHistory,
      newFindings: [
        {
          personId: person.id,
          periodKey: decade
            ? (keyHoldingAge(person.periodKeys, Number(decade)) ?? "")
            : "",
          condition,
          when: decade ? `${decade}s` : "",
          notes: "",
          needsDetail: false,
        },
      ],
    },
  );
}

function record(
  context: TurnContext,
  fields: Pick<NewFinding, "condition" | "when" | "notes"> &
    Partial<NewFinding>,
): NewFinding {
  return {
    personId: context.current.personId,
    periodKey: context.current.period?.key ?? "",
    needsDetail: false,
    ...fields,
  };
}

// Replaces an earlier finding, which is how the AI corrects or adds to one.
function update(
  context: TurnContext,
  condition: string,
  fields: Partial<NewFinding>,
  text: string,
): AiTurn {
  const earlier = context.findings.findLast((f) => f.condition === condition);
  if (!earlier) return reply(text);
  const { id, ...rest } = earlier;
  return reply(text, {
    removeFindingIds: [id],
    newFindings: [{ ...rest, ...fields }],
  });
}

const FORGOT_PERSON =
  /forgot (?:to add )?my (wife|husband|mother|mum|mom|father|dad|son|daughter)/i;
const RELATIONSHIP_WORDS: Record<string, Relationship> = {
  wife: "Spouse",
  husband: "Spouse",
  mother: "Mother",
  mum: "Mother",
  mom: "Mother",
  father: "Father",
  dad: "Father",
  son: "Son",
  daughter: "Daughter",
};

// A scripted stand-in for the real AI, following the approved chat reference.
function scriptedTurn(context: TurnContext): AiTurn {
  const answer = context.answer.trim();
  const forgot = answer.match(FORGOT_PERSON);
  if (forgot && !context.current.period) {
    return reply("Of course, let's add them.", {
      stepComplete: true,
      probing: false,
      addPerson: RELATIONSHIP_WORDS[forgot[1].toLowerCase()],
    });
  }
  const lastAsked =
    context.recentMessages.findLast(({ from }) => from === "tathiq")?.text ??
    "";

  if (/who is this for/i.test(lastAsked)) {
    const earlier = context.recentMessages
      .findLast(({ from, text }) => from === "user" && ADD_REQUEST.test(text))
      ?.text.match(ADD_REQUEST);
    if (earlier) return addRequest(context, earlier[1], answer, earlier[3]);
  }
  const add = answer.match(ADD_REQUEST);
  if (add) return addRequest(context, add[1], add[2], add[3]);
  if (/still taking thyroxine/i.test(lastAsked)) {
    const stopped = /^no\b/i.test(answer);
    return update(
      context,
      "Hypothyroidism",
      {
        notes: stopped
          ? "Thyroxine · no longer taking"
          : "Thyroxine daily · ongoing",
      },
      "Noted. Anything else from this time, like a hospital stay, a surgery or a test that showed something?",
    );
  }
  if (/stay in hospital/i.test(lastAsked)) {
    const unsure = /not sure/i.test(answer);
    return update(
      context,
      "Gallbladder removed",
      {
        needsDetail: false,
        notes: "",
        procedure: "Surgery",
        ...(unsure
          ? { hospitalised: "unsure" as const }
          : { hospitalised: "yes" as const, stayLength: "2 nights" }),
      },
      unsure
        ? "That's fine, I'll note it as not sure. Anything else from this time?"
        : "Thanks, that's recorded. Anything else from this time?",
    );
  }
  if (ENDS_PERIOD.test(answer)) return reply("", { stepComplete: true });
  if (!context.current.period) {
    const condition = answer.replace(/^i forgot,?\s*(?:i had\s*)?/i, "");
    return reply("Added.", {
      newFindings: [record(context, { condition, when: "", notes: "" })],
    });
  }
  if (/just the thyroxine/i.test(answer)) {
    return reply("That's already noted.", { stepComplete: true });
  }
  if (/tonsil/i.test(answer)) {
    return reply(
      "Got it. Anything else from growing up, like a hospital stay or a medicine you took for a long time?",
      {
        newFindings: [
          record(context, {
            condition: "Tonsils removed",
            when: "Around age 8",
            notes: "Surgery",
          }),
        ],
      },
    );
  }
  if (/thyroid/i.test(answer)) {
    return reply("Thanks. Are you still taking thyroxine today?", {
      choices: ["Yes", "No"],
      newFindings: [
        record(context, {
          condition: "Hypothyroidism",
          when: "Around 2016",
          notes: "Thyroxine",
        }),
      ],
    });
  }
  if (/dengue/i.test(answer)) {
    return reply("Got it. Anything else from this time?", {
      newFindings: [
        record(context, {
          condition: "Dengue",
          when: "2019",
          notes: "Hospitalised 3 days",
        }),
      ],
    });
  }
  if (/gallbladder/i.test(answer)) {
    return reply(
      "One detail to check: did you stay in hospital for the gallbladder surgery? Even one night counts.",
      {
        choices: ["Not sure", "Yes, 2 nights"],
        newFindings: [
          record(context, {
            condition: "Gallbladder removed",
            when: "2025",
            notes: "Surgery",
            needsDetail: true,
          }),
        ],
      },
    );
  }
  // Left with one detail missing, for the review screen's question.
  if (/cataract surgery/i.test(answer)) {
    return reply("Noted. Anything else from this time?", {
      newFindings: [
        record(context, {
          condition: "Cataract surgery",
          when: "2020",
          notes: "",
          procedure: "Both eyes",
          needsDetail: true,
        }),
      ],
    });
  }
  return reply("Noted. Anything else from this time?", {
    newFindings: [record(context, { condition: answer, when: "", notes: "" })],
  });
}

export const fakeProvider: AiProvider = {
  name: "fake",
  model: "scripted",
  async turn(context) {
    const answer = context.answer.trim();
    if (answer === FAKE_FAIL_TEXT) throw new Error("Fake AI failure");
    const wait = answer === FAKE_SLOW_TEXT ? SLOW_MS : THINKING_MS;
    await new Promise((resolve) => setTimeout(resolve, wait));
    const scripted = scriptedTurn(context);
    // After a history ends there's no period to probe, so anything recorded just closes.
    const turn =
      !context.current.period &&
      scripted.newFindings.length &&
      !scripted.choices
        ? { ...scripted, reply: "Added.", stepComplete: true }
        : scripted;
    return {
      turn,
      raw: JSON.stringify(turn),
      usage: { inputTokens: 0, outputTokens: 0 },
    };
  },
};
