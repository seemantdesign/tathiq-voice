import { copy } from "@/copy/en";
import {
  genderFromRelationship,
  parseAge,
  parseGender,
  parseRelationship,
  parseYesNo,
  saysDontAdd,
} from "./intake";
import { parseBody } from "./body";
import { checkQuestions, checkReply, isRecorded } from "./checks";
import { restoreNames } from "./labels";
import { periodKeyForWhen, periodsForAge } from "./periods";
import { RELATIONSHIP_NOT_SAID } from "./types";
import type {
  AiTurn,
  Answer,
  Chip,
  Finding,
  FlowState,
  Gender,
  Message,
  Person,
  Relationship,
} from "./types";

const { chat } = copy;

// Tathiq's own probing questions per period, so it never drags. A new disclosure always
// earns one more "anything else?", so nobody gets cut off mid-memory.
export const MAX_FOLLOW_UPS = 2;
const ADULT_AGE = 18;

type NewMessage = Message extends infer M
  ? M extends Message
    ? Omit<M, "id">
    : never
  : never;

const answerChips = (labels: string[]): Chip[] =>
  labels.map((label) => ({ label, action: "answer" }));
const endPeriodChip = (label: string): Chip[] => [
  { label, action: "end-period" },
];

function push(state: FlowState, ...messages: NewMessage[]): FlowState {
  let { nextId } = state;
  const added = messages.map((message) => ({
    ...message,
    id: `m${nextId++}`,
  })) as Message[];
  return { ...state, nextId, messages: [...state.messages, ...added] };
}

function say(state: FlowState, text: string): FlowState {
  return push(state, { kind: "tathiq", text });
}

export function createInitialState(): FlowState {
  return push(
    {
      phase: "consent",
      people: [],
      findings: [],
      messages: [],
      draft: {},
      currentPerson: 0,
      periodIndex: 0,
      followUps: 0,
      aiAsking: false,
      nextId: 1,
      linkSentTo: null,
      freshFindingIds: [],
      consentVersion: null,
      beforeConsent: null,
      groupBy: "period",
      periodStyle: "ages",
      declaredOn: null,
      check: null,
      checkAnswers: [],
      chips: answerChips([chat.consent.agree]),
    },
    { kind: "consent" },
  );
}

// Nothing is typed until they agree, and an under-18 can only re-enter their age.
export function composerLocked(state: FlowState) {
  return state.phase === "consent" || state.phase === "minor";
}

export function currentPerson(state: FlowState): Person | undefined {
  return state.people[state.currentPerson];
}

// For titles such as dividers and panel tabs. Without a name, the relationship is used,
// with the age added if two unnamed people share one, such as "Son, 8" and "Son, 5".
export function displayName(person: Person, people: Person[] = []): string {
  if (person.name) return person.name;
  if (person.relationship === null) return chat.you;
  const shared = people.some(
    (other) =>
      other.id !== person.id &&
      !other.name &&
      other.relationship === person.relationship,
  );
  return shared
    ? `${person.relationship}, ${chat.shortAge(person.ageYears)}`
    : person.relationship;
}

// "Move on to 6–11": the period after the current one, or plain "Move on" at the end.
function moveOnLabel(state: FlowState) {
  const person = state.people[state.currentPerson];
  return chat.moveOnTo(person?.periods[state.periodIndex + 1]);
}

// `opener` is the AI's own wording for this question, when it closed the last period.
function askCurrentPeriod(state: FlowState, opener?: string): FlowState {
  const person = state.people[state.currentPerson];
  const period = person.periods[state.periodIndex];
  const withDivider = push(state, {
    kind: "divider",
    text: chat.dividerLabel(
      displayName(person, state.people),
      chat.periodLabel(period),
    ),
    personId: person.id,
    periodKey: period.key,
  });
  // Things already said about this period, out of order, are acknowledged.
  // For "right now", that's also any medicine or ongoing condition told about any
  // earlier time, so Tathiq asks what else rather than asking again.
  const mentioned = state.findings
    .filter(
      (finding) =>
        finding.personId === person.id &&
        (finding.periodKey === period.key ||
          (period.kind === "right-now" &&
            (Boolean(finding.medication) || finding.status === "ongoing"))),
    )
    .map((finding) =>
      period.kind === "right-now"
        ? chat.ongoingItem(finding)
        : finding.condition,
    );
  return {
    ...say(
      withDivider,
      opener ?? chat.periodQuestion(person, period, mentioned),
    ),
    phase: "period",
    followUps: 0,
    // With things already told for this period, "Nothing else" goes to the AI, so it
    // can ask for a missing detail (such as medicines) before moving on.
    chips: mentioned.length
      ? answerChips([chat.nothingElse])
      : endPeriodChip(chat.nothingComesToMind),
  };
}

function finishPeriod(state: FlowState, opener?: string): FlowState {
  const person = state.people[state.currentPerson];
  const periodIndex = state.periodIndex + 1;
  if (periodIndex < person.periods.length) {
    return askCurrentPeriod({ ...state, periodIndex }, opener);
  }
  const questions = checkQuestions(person, state.findings);
  if (!questions.length) return askBody({ ...state, periodIndex });
  return askCheckQuestion({
    ...state,
    periodIndex,
    check: { personId: person.id, questions, index: 0 },
  });
}

const checkChips = () => answerChips([chat.no, chat.yes, chat.check.notSure]);

function askCheckQuestion(state: FlowState): FlowState {
  const { check } = state;
  if (!check) throw new Error("Check asked before it started");
  const person = state.people.find(({ id }) => id === check.personId);
  if (!person) throw new Error("Check for someone not in the family");
  return {
    ...say(
      state,
      chat.check.question(
        person,
        check.questions[check.index],
        check.index === 0,
      ),
    ),
    phase: "check",
    followUps: 0,
    chips: checkChips(),
  };
}

// A "no" or "not sure" covers everything in the question. Ending it any other way (after
// the AI recorded a "yes") keeps nothing, so the declaration only lists real answers.
function nextCheckQuestion(
  state: FlowState,
  answer?: "no" | "unsure",
): FlowState {
  const { check } = state;
  if (!check) throw new Error("Check answered before it started");
  const asked = check.questions[check.index].items;
  const answered: FlowState = answer
    ? {
        ...state,
        checkAnswers: [
          ...state.checkAnswers.filter(
            (entry) =>
              entry.personId !== check.personId || !asked.includes(entry.item),
          ),
          ...asked.map((item) => ({ personId: check.personId, item, answer })),
        ],
      }
    : state;
  const index = check.index + 1;
  if (index < check.questions.length) {
    return askCheckQuestion({
      ...answered,
      check: { ...check, index, aiAsking: false },
    });
  }
  return askBody({ ...answered, check: null });
}

// Height and weight, the last question of each history. Code reads the answer.
function askBody(state: FlowState): FlowState {
  const person = state.people[state.currentPerson];
  return {
    ...say(state, chat.body.ask(person)),
    phase: "body",
    chips: [],
  };
}

// Both are needed, as every proposal form asks for them, so this can't be skipped. Keeps
// what was understood and asks for whatever is still missing; a rough guess is fine.
function answerBody(state: FlowState, text: string): FlowState {
  const index = state.currentPerson;
  const person = state.people[index];
  const missing =
    person.heightCm !== undefined && person.weightKg === undefined
      ? "weight"
      : person.weightKg !== undefined && person.heightCm === undefined
        ? "height"
        : undefined;
  const updated: Person = { ...person, ...parseBody(text, missing) };
  const next: FlowState = {
    ...state,
    people: state.people.map((other, at) => (at === index ? updated : other)),
  };
  if (updated.heightCm !== undefined && updated.weightKg !== undefined) {
    return closeHistory(next);
  }
  const triedToSkip =
    text.toLowerCase() === chat.skip.toLowerCase() ||
    parseYesNo(text) === "no" ||
    checkReply(text) !== null;
  const again = triedToSkip
    ? chat.body.needed
    : updated.heightCm !== undefined
      ? chat.body.askWeight(person)
      : updated.weightKg !== undefined
        ? chat.body.askHeight(person)
        : chat.body.invalid;
  return say(next, again);
}

function closeHistory(state: FlowState): FlowState {
  const person = state.people[state.currentPerson];
  const closed = push(
    state,
    { kind: "tathiq", text: chat.historyCovered(person) },
    { kind: "email-card", sentTo: state.linkSentTo },
    { kind: "tathiq", text: chat.askSomeoneElse },
  );
  return {
    ...closed,
    phase: "someone-else",
    chips: answerChips([chat.no, chat.yes]),
  };
}

function addPerson(
  state: FlowState,
  fields: Omit<Person, "id" | "periods">,
): FlowState {
  const person: Person = {
    ...fields,
    id: `p${state.people.length + 1}`,
    periods: periodsForAge(fields.ageYears, state.periodStyle),
  };
  return {
    ...state,
    people: [...state.people, person],
    currentPerson: state.people.length,
    periodIndex: 0,
    draft: {},
  };
}

function addOtherPerson(state: FlowState, gender: Gender): FlowState {
  const { relationship, name, ageYears, awareConfirmed } = state.draft;
  if (!relationship || name === undefined || ageYears === undefined) {
    throw new Error("Tried to add a person before intake finished");
  }
  const added = addPerson(state, {
    relationship,
    name,
    ageYears,
    gender,
    ...(awareConfirmed ? { awareConfirmed } : {}),
  });
  return askCurrentPeriod(say(added, chat.letsGoThrough(name, relationship)));
}

// After an added person's age, and their awareness if they're an adult.
function continueAddingPerson(state: FlowState): FlowState {
  const { relationship, name } = state.draft;
  if (!relationship || name === undefined) {
    throw new Error("Person added before their name was asked");
  }
  const gender = genderFromRelationship(relationship);
  if (gender) return addOtherPerson(state, gender);
  return {
    ...say(state, chat.askOtherGender(name, relationship)),
    phase: "other-gender",
    chips: withDontAdd(chat.genders),
  };
}

// Removes everything said about them, from "Who are they to you?" up to the skip, so
// nothing about a person who didn't know is kept. After "Don't add them" it goes on to
// the review, as a "No" to someone else would; after skipping one person, it asks about
// anyone else.
function skipPerson(
  state: FlowState,
  then: "someone-else" | "review" = "someone-else",
): FlowState {
  const byId = state.messages.findIndex(
    ({ id }) => id === state.draft.startedAtMessageId,
  );
  const start =
    byId !== -1
      ? byId
      : state.messages.findLastIndex(
          (message) =>
            message.kind === "tathiq" && message.text === chat.askRelationship,
        );
  // Never keep their details by mistake: without a starting point, nothing is skipped.
  if (start === -1)
    throw new Error("Couldn't find where adding this person began");
  const kept = state.messages.slice(0, start);
  const cleared = push(
    { ...state, messages: kept, draft: {} },
    { kind: "divider", text: chat.aware.skipped },
  );
  if (then === "review") return toReview(cleared);
  return {
    ...say(cleared, chat.askSomeoneElse),
    phase: "someone-else",
    chips: answerChips([chat.no, chat.yes]),
  };
}

function toReview(state: FlowState): FlowState {
  return {
    ...push(
      state,
      { kind: "tathiq", text: chat.readyToReview },
      { kind: "review" },
    ),
    phase: "done",
    chips: [],
  };
}

// Every step of adding someone offers a way out.
const withDontAdd = (labels: string[]) =>
  answerChips([...labels, chat.dontAdd]);

// Asks the last question again, after Welcome back or a renewed agreement.
function askLastQuestion(
  state: FlowState,
  history: Message[] = state.messages,
): FlowState {
  if (state.phase === "done" && !state.aiAsking) {
    return askAgainAfterHistory(state);
  }
  const lastQuestion = history.findLast((message) => message.kind === "tathiq");
  return lastQuestion?.kind === "tathiq"
    ? say(state, lastQuestion.text)
    : state;
}

// Only checked when the step's answer couldn't be read, so "No, she's 34" is still an age.
const startsWithNo = (text: string) =>
  /^(no|nope|nah|stop)\b/i.test(text.trim());

function reask(state: FlowState, text: string): FlowState {
  return say(state, text);
}

function isAfterHistory(state: FlowState) {
  return state.phase === "someone-else" || state.phase === "done";
}

// The chat keeps listening after a history ends, so a detail remembered late is never lost.
export function needsAi(state: FlowState, answer: Answer): boolean {
  if (answer.action === "add-person") return false;
  if (state.phase === "check") {
    if (answer.action === "end-period") return false;
    return Boolean(state.check?.aiAsking) || checkReply(answer.text) === null;
  }
  // "Nothing comes to mind" goes to the AI only when something was said about this
  // period, so it can lead into the next question from what was said. With nothing said,
  // the app asks its own next question at once: the most common answer, made quick.
  if (state.phase === "period") {
    if (answer.action !== "end-period") return true;
    const person = state.people[state.currentPerson];
    const period = person?.periods[state.periodIndex];
    if (!person || !period || !person.periods[state.periodIndex + 1]) {
      return false;
    }
    return state.findings.some(
      (finding) =>
        finding.personId === person.id && finding.periodKey === period.key,
    );
  }
  if (state.phase === "done") return true;
  return (
    state.phase === "someone-else" &&
    (state.aiAsking || parseYesNo(answer.text) === null)
  );
}

// Returns to the question the person was on before they added something.
function askAgainAfterHistory(state: FlowState): FlowState {
  if (state.phase === "someone-else") {
    return {
      ...say(state, chat.askSomeoneElse),
      chips: answerChips([chat.no, chat.yes]),
    };
  }
  const withoutOldButton = {
    ...state,
    messages: state.messages.filter(({ kind }) => kind !== "review"),
    chips: [],
  };
  return push(
    withoutOldButton,
    { kind: "tathiq", text: chat.readyToReview },
    { kind: "review" },
  );
}

// Asks who the next person is, or, when that's already known (such as "add my wife"),
// goes straight to their name. The Review button is set aside until their history ends.
function startAddingPerson(
  state: FlowState,
  relationship?: Relationship,
): FlowState {
  const base: FlowState = {
    ...state,
    messages: state.messages.filter(({ kind }) => kind !== "review"),
    aiAsking: false,
  };
  const asked = say(
    base,
    relationship ? chat.askOtherName(relationship) : chat.askRelationship,
  );
  const startedAtMessageId = asked.messages.at(-1)?.id;
  return relationship
    ? {
        ...asked,
        phase: "other-name",
        draft: { startedAtMessageId, relationship },
        chips: withDontAdd([chat.skipName]),
      }
    : {
        ...asked,
        phase: "relationship",
        draft: { startedAtMessageId },
        chips: withDontAdd(chat.relationships),
      };
}

// Every step code can answer on its own: intake, ending a period, and who's next.
export function answerStep(state: FlowState, answer: Answer): FlowState {
  const text = answer.text.trim();
  const next: FlowState = {
    ...push(state, { kind: "user", text }),
    freshFindingIds: [],
  };

  switch (state.phase) {
    case "consent": {
      // Only the agree chip counts. Anything typed here isn't kept.
      if (text !== chat.consent.agree) return state;
      const agreed = { ...next, consentVersion: chat.consent.version };
      if (state.beforeConsent) {
        const { phase, chips } = state.beforeConsent;
        // The question comes from before the notice, so "Thank you." isn't mistaken for it.
        return askLastQuestion(
          {
            ...say(agreed, chat.consent.thanks),
            phase,
            chips,
            beforeConsent: null,
          },
          state.messages,
        );
      }
      return {
        ...say(agreed, chat.consent.thanksAskAge),
        phase: "age",
        chips: [],
      };
    }
    case "minor":
      return {
        ...say(next, chat.minor.askAgain),
        phase: "age",
        chips: [],
      };
    case "age": {
      const ageYears = parseAge(text);
      if (ageYears === null) return reask(next, chat.ageInvalid);
      // A child's age isn't kept: their answer stays out of the saved conversation.
      if (ageYears < ADULT_AGE) {
        return {
          ...say(state, chat.minor.text),
          phase: "minor",
          chips: answerChips([chat.minor.typedWrong]),
        };
      }
      return {
        ...say(next, chat.askGender),
        phase: "gender",
        draft: { ageYears },
        chips: answerChips(chat.genders),
      };
    }
    case "gender": {
      const gender = parseGender(text);
      if (!gender) return reask(next, chat.genderInvalid);
      return {
        ...say(next, chat.askName),
        phase: "name",
        draft: { ...state.draft, gender },
        chips: answerChips([chat.skip]),
      };
    }
    case "name": {
      const skipped = text.toLowerCase() === chat.skip.toLowerCase();
      const { ageYears, gender } = state.draft;
      if (ageYears === undefined || !gender) {
        throw new Error("Tried to name a person before intake finished");
      }
      const added = addPerson(next, {
        relationship: null,
        name: skipped ? null : text,
        ageYears,
        gender,
      });
      return askCurrentPeriod(
        say(added, skipped ? chat.skipReply : chat.niceToMeet(text)),
      );
    }
    case "period":
      return finishPeriod(next);
    case "check":
      return nextCheckQuestion(
        next,
        answer.action === "end-period"
          ? undefined
          : (checkReply(text) ?? undefined),
      );
    case "body":
      return answerBody(next, text);
    case "someone-else": {
      if (parseYesNo(text) === "no") return toReview(next);
      return startAddingPerson(next);
    }
    case "relationship": {
      if (saysDontAdd(text) || parseYesNo(text) === "no") {
        return skipPerson(state, "review");
      }
      const relationship = parseRelationship(text);
      return {
        ...say(next, chat.askOtherName(relationship)),
        phase: "other-name",
        draft: { ...state.draft, relationship },
        chips: withDontAdd([chat.skipName]),
      };
    }
    case "other-name": {
      const relationship = state.draft.relationship;
      if (!relationship) throw new Error("Name asked before relationship");
      if (saysDontAdd(text) || parseYesNo(text) === "no") {
        return skipPerson(state, "review");
      }
      return {
        ...say(next, chat.askOtherAge(relationship)),
        phase: "other-age",
        draft: {
          ...state.draft,
          name: [chat.skip, chat.skipName].some(
            (label) => label.toLowerCase() === text.toLowerCase(),
          )
            ? null
            : text,
        },
        chips: withDontAdd([]),
      };
    }
    case "other-age": {
      const ageYears = parseAge(text);
      const { relationship, name } = state.draft;
      if (!relationship || name === undefined) {
        throw new Error("Age asked before name");
      }
      // An age always wins, so "No, she's 34" is still taken as 34.
      if (ageYears === null && (saysDontAdd(text) || startsWithNo(text))) {
        return skipPerson(state, "review");
      }
      if (ageYears === null) return reask(next, chat.otherAgeInvalid);
      const withAge = { ...next, draft: { ...state.draft, ageYears } };
      if (ageYears < ADULT_AGE) return continueAddingPerson(withAge);
      // Another adult should know their health history is being recorded.
      return {
        ...say(withAge, chat.aware.question(name, relationship)),
        phase: "aware",
        chips: answerChips([chat.aware.yes(relationship), chat.aware.notYet]),
      };
    }
    case "aware": {
      const { relationship } = state.draft;
      if (!relationship) throw new Error("Awareness asked before relationship");
      // Only a clear yes records awareness. Anything unclear is asked again.
      const said = text.toLowerCase();
      const knows =
        text === chat.aware.yes(relationship) || parseYesNo(text) === "yes";
      const notYet =
        said === chat.aware.notYet.toLowerCase() ||
        said.startsWith("not") ||
        parseYesNo(text) === "no";
      if (!knows && !notYet && saysDontAdd(text)) {
        return skipPerson(state, "review");
      }
      if (!knows && !notYet) {
        return {
          ...say(
            next,
            chat.aware.question(state.draft.name ?? null, relationship),
          ),
          chips: state.chips,
        };
      }
      if (notYet) {
        return {
          ...push(
            next,
            { kind: "tathiq", text: chat.aware.checkFirst(relationship) },
            { kind: "email-card", sentTo: state.linkSentTo },
          ),
          phase: "aware-check",
          chips: answerChips([
            chat.aware.checked,
            chat.aware.skip(state.draft.name ?? null, relationship),
          ]),
        };
      }
      return continueAddingPerson({
        ...next,
        draft: { ...state.draft, awareConfirmed: true },
      });
    }
    case "aware-check": {
      if (text.toLowerCase().startsWith(chat.aware.skipWord)) {
        return skipPerson(state);
      }
      const checked = text === chat.aware.checked || parseYesNo(text) === "yes";
      if (!checked && saysDontAdd(text)) return skipPerson(state, "review");
      if (!checked)
        return { ...say(next, chat.aware.chooseOne), chips: state.chips };
      return continueAddingPerson({
        ...next,
        draft: { ...state.draft, awareConfirmed: true },
      });
    }
    case "other-gender": {
      const gender = parseGender(text);
      if (!gender && (saysDontAdd(text) || startsWithNo(text))) {
        return skipPerson(state, "review");
      }
      if (!gender) return reask(next, chat.genderInvalid);
      return addOtherPerson(next, gender);
    }
    case "done":
      if (answer.action === "add-person") return startAddingPerson(next);
      throw new Error("Answers after the review button go to the AI");
  }
}

// An AI answer about a past period or another person is kept, but anything that doesn't
// match someone real goes to the step we're on, so it can't be lost.
function placeFinding(state: FlowState, finding: Finding): Finding {
  const person =
    state.people.find(({ id }) => id === finding.personId) ??
    state.people[state.currentPerson];
  const period =
    (person.periods.find(({ key }) => key === finding.periodKey) ??
      (person.id === state.people[state.currentPerson].id &&
        person.periods[state.periodIndex])) ||
    person.periods[person.periods.length - 1];
  return { ...finding, personId: person.id, periodKey: period.key };
}

function isSameFinding(a: Finding, b: Finding) {
  const key = (finding: Finding) =>
    [finding.personId, finding.periodKey, finding.condition, finding.when]
      .join("|")
      .toLowerCase();
  return key(a) === key(b);
}

// When the AI re-records a line, what only code tracks comes with it: a date they said
// they don't know, and that the person added it themselves on the review screen.
function carryOver(finding: Finding, replaced?: Finding): Finding {
  if (!replaced) return finding;
  return {
    ...finding,
    ...(replaced.addedBy ? { addedBy: replaced.addedBy } : {}),
    ...(replaced.whenUnsure && !finding.when ? { whenUnsure: true } : {}),
  };
}

export function applyTurn(
  state: FlowState,
  answerText: string,
  aiTurn: AiTurn,
): FlowState {
  // The AI only knew labels like "Mother, 61". People see names again.
  const named = (text: string) => restoreNames(state.people, text);
  const turn = {
    ...aiTurn,
    reply: named(aiTurn.reply),
    choices: aiTurn.choices?.map((choice) =>
      choice === chat.moveOn ? moveOnLabel(state) : named(choice),
    ),
  };
  let next: FlowState = push(state, { kind: "user", text: answerText.trim() });

  const removed = next.findings.filter(({ id }) =>
    turn.removeFindingIds.includes(id),
  );
  const added: Finding[] = [];
  for (const finding of turn.newFindings) {
    const id = `f${next.nextId}`;
    next = { ...next, nextId: next.nextId + 1 };
    const placed = carryOver(
      placeFinding(next, { ...finding, id }),
      removed.find(({ condition }) => condition === finding.condition),
    );
    const kept = next.findings.filter(
      ({ id: existing }) => !turn.removeFindingIds.includes(existing),
    );
    // Saying the same thing twice shouldn't list it twice, or count as a new disclosure.
    if (![...kept, ...added].some((other) => isSameFinding(other, placed))) {
      added.push(placed);
    }
  }
  next = {
    ...next,
    findings: [
      ...next.findings.filter(({ id }) => !turn.removeFindingIds.includes(id)),
      ...added,
    ],
    freshFindingIds: added.map(({ id }) => id),
    // Something said now outranks an earlier "no" to it in the closing check, even if
    // the line is removed later.
    checkAnswers: next.checkAnswers.filter(
      ({ item, personId }) => !isRecorded(item, personId, added),
    ),
  };

  for (const finding of added) {
    // A correction replaces a line that was already confirmed as saved.
    const isUpdate = removed.some((r) => r.condition === finding.condition);
    if (!isUpdate) {
      next = push(next, {
        kind: "saved",
        text: chat.savedChip(finding.condition, finding.when),
        personId: finding.personId,
      });
    }
  }

  if (isAfterHistory(next)) {
    const reply = turn.reply.trim();
    // "I forgot to add my wife": the app takes over and asks about them.
    if (turn.addPerson) {
      return startAddingPerson(
        reply ? say(next, reply) : next,
        turn.addPerson === RELATIONSHIP_NOT_SAID ? undefined : turn.addPerson,
      );
    }
    if (!turn.stepComplete) {
      return {
        ...say(next, reply),
        aiAsking: true,
        chips: answerChips(turn.choices ?? []),
      };
    }
    return askAgainAfterHistory({
      ...(reply ? say(next, reply) : next),
      aiAsking: false,
    });
  }

  const disclosedSomething = added.length > 0;
  const overCap =
    turn.probing && next.followUps >= MAX_FOLLOW_UPS && !disclosedSomething;
  if (turn.stepComplete || overCap) {
    // The AI's words are dropped at the cap, because they'd ask one more question.
    const closing =
      !overCap && turn.reply.trim() ? say(next, turn.reply.trim()) : next;
    if (state.phase === "check") return nextCheckQuestion(closing);
    return finishPeriod(
      closing,
      overCap || !turn.nextQuestion ? undefined : named(turn.nextQuestion),
    );
  }

  return {
    ...say(next, turn.reply.trim()),
    ...(next.check ? { check: { ...next.check, aiAsking: true } } : {}),
    followUps: next.followUps + (turn.probing ? 1 : 0),
    chips: turn.choices?.length
      ? answerChips(turn.choices)
      : endPeriodChip(chat.nothingElse),
  };
}

// After Welcome back: the conversation returns, and the last question is asked again.
// If the privacy notice has changed since they agreed, they see the new one first.
export function resumeConversation(state: FlowState): FlowState {
  const self = state.people[0];
  const welcomed = push(state, {
    kind: "divider",
    text: chat.welcome.divider(self?.name ?? null),
  });
  const agreedToCurrent = state.consentVersion === chat.consent.version;
  if (!agreedToCurrent && state.phase !== "consent") {
    return {
      ...push(welcomed, { kind: "consent" }),
      phase: "consent",
      chips: answerChips([chat.consent.agree]),
      beforeConsent: { phase: state.phase, chips: state.chips },
    };
  }
  if (state.phase === "consent") return welcomed;

  // An unanswered question moves below Welcome back, with its period divider, instead
  // of appearing twice.
  const lastAnswer = state.messages.findLastIndex(
    ({ kind }) => kind === "user",
  );
  const question = state.messages.findLastIndex(
    ({ kind }) => kind === "tathiq",
  );
  if (question <= lastAnswer) return askLastQuestion(welcomed);
  const before = state.messages[question - 1];
  const divider =
    before?.kind === "divider" && before.periodKey ? before : null;
  // An earlier Welcome back just above it goes too: nothing was said since, and two in a
  // row would look like a fault.
  const aboveIndex = divider ? question - 2 : question - 1;
  const above = state.messages[aboveIndex];
  const oldWelcome =
    above?.kind === "divider" &&
    !above.personId &&
    above.text.startsWith(chat.welcome.divider(null));
  const moved = new Set([
    question,
    divider ? question - 1 : -1,
    oldWelcome ? aboveIndex : -1,
  ]);
  const remaining = {
    ...state,
    messages: state.messages.filter((_, index) => !moved.has(index)),
  };
  const rewelcomed = push(
    remaining,
    { kind: "divider", text: chat.welcome.divider(self?.name ?? null) },
    ...(divider
      ? [
          {
            kind: "divider" as const,
            text: divider.text,
            personId: divider.personId,
            periodKey: divider.periodKey,
          },
        ]
      : []),
  );
  return askLastQuestion(rewelcomed, state.messages);
}

// The current title for a period divider. Older dividers keep the text they were saved with.
export function dividerTitle(state: FlowState, message: Message): string {
  if (message.kind !== "divider") return "";
  const person = state.people.find(({ id }) => id === message.personId);
  const period = person?.periods.find(({ key }) => key === message.periodKey);
  if (!person || !period) return message.text;
  return chat.dividerLabel(
    displayName(person, state.people),
    chat.periodLabel(period),
  );
}

export function recordLinkSent(state: FlowState, email: string): FlowState {
  return {
    ...push(state, { kind: "divider", text: chat.linkSentDivider(email) }),
    linkSentTo: email,
  };
}

export type FindingEdit = Pick<Finding, "condition" | "when" | "notes">;

// Edits come from the person, not the AI, so they're final and clear any open question.
// A changed date moves the line to the period it now belongs to.
export function editFinding(
  state: FlowState,
  id: string,
  edit: FindingEdit,
  thisYear: number,
): FlowState {
  const finding = state.findings.find((item) => item.id === id);
  const person = state.people.find((p) => p.id === finding?.personId);
  if (!finding || !person) return state;
  const movedTo =
    edit.when !== finding.when
      ? periodKeyForWhen(
          edit.when,
          person.ageYears,
          thisYear,
          state.periodStyle,
        )
      : null;
  const moved = movedTo !== null && movedTo !== finding.periodKey;
  return {
    ...state,
    findings: state.findings.map((item) =>
      item.id === id
        ? {
            ...item,
            ...edit,
            needsDetail: false,
            periodKey: moved ? movedTo : item.periodKey,
          }
        : item,
    ),
    freshFindingIds: moved ? [id] : state.freshFindingIds,
  };
}

export function removeFinding(state: FlowState, id: string): FlowState {
  return {
    ...state,
    findings: state.findings.filter((finding) => finding.id !== id),
  };
}

export function restoreFinding(
  state: FlowState,
  finding: Finding,
  index: number,
): FlowState {
  // Only a line that was really removed comes back: a real person and period, and an id
  // that was already given out, so it can't clash with a later one.
  const person = state.people.find(({ id }) => id === finding.personId);
  const known =
    person?.periods.some(({ key }) => key === finding.periodKey) &&
    Number(finding.id.slice(1)) < state.nextId;
  if (!known || state.findings.some(({ id }) => id === finding.id)) {
    return state;
  }
  const findings = [...state.findings];
  findings.splice(index, 0, finding);
  return { ...state, findings };
}

export function placeholderFor(state: FlowState): string {
  switch (state.phase) {
    case "consent":
      return chat.placeholders.consent;
    case "minor":
      return chat.placeholders.minor;
    case "age":
      return chat.placeholders.age;
    case "name":
      return chat.placeholders.name;
    case "other-name":
      return chat.placeholders.otherName;
    case "other-age":
      return chat.placeholders.otherAge;
    default:
      return chat.placeholders.answer;
  }
}
