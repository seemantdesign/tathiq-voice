import { periodKeyForWhen } from "./periods";
import type {
  Finding,
  FindingStatus,
  FlowState,
  GroupBy,
  HospitalStay,
  Person,
} from "./types";

// Everything on the review screen. The person's own edits are final, so each one clears
// the line's open question. settleReview() then un-checks anyone whose lines changed.

export type FindingDetails = {
  condition: string;
  when: string;
  status?: FindingStatus;
  hospitalised?: HospitalStay;
  stayLength?: string;
  procedure?: string;
  medication?: string;
  notes: string;
};

// A line the AI flagged as missing one detail. Code picks the question from what's empty,
// because the AI only says that something is missing, not what.
export type DetailQuestion = "when" | "hospital" | "other";

export function detailQuestion(finding: Finding): DetailQuestion | null {
  if (!finding.needsDetail) return null;
  if (!finding.when && !finding.whenUnsure) return "when";
  if (!finding.hospitalised) return "hospital";
  return "other";
}

export function openQuestions(state: FlowState, personId: string) {
  return state.findings.filter(
    (finding) => finding.personId === personId && finding.needsDetail,
  );
}

export const allChecked = (state: FlowState) =>
  state.people.length > 0 && state.people.every(({ checked }) => checked);

// Every field in a fixed order, so the comparison never depends on how a line was built.
const LINE_FIELDS: (keyof Finding)[] = [
  "id",
  "periodKey",
  "condition",
  "when",
  "notes",
  "needsDetail",
  "hospitalised",
  "stayLength",
  "procedure",
  "medication",
  "status",
  "whenUnsure",
  "addedBy",
];
const linesOf = (state: FlowState, personId: string) =>
  JSON.stringify(
    state.findings
      .filter((f) => f.personId === personId)
      .map((f) => LINE_FIELDS.map((field) => f[field] ?? null)),
  );
const namesOf = (state: FlowState) =>
  JSON.stringify(state.people.map(({ id, name }) => [id, name]));

// Run on every save. Anyone whose lines changed, from the review screen or the chat, has
// to check them again, and any change at all means the declaration is created again.
export function settleReview(before: FlowState, after: FlowState): FlowState {
  const changed = new Set(
    after.people
      .filter(({ id }) => linesOf(before, id) !== linesOf(after, id))
      .map(({ id }) => id),
  );
  const differs = changed.size > 0 || namesOf(before) !== namesOf(after);
  return {
    ...after,
    people: after.people.map((person) => {
      if (!person.checked || !changed.has(person.id)) return person;
      const unchecked = { ...person };
      delete unchecked.checked;
      return unchecked;
    }),
    declaredOn: differs ? null : after.declaredOn,
  };
}

const updateFinding = (
  state: FlowState,
  id: string,
  update: (finding: Finding) => Finding,
): FlowState => ({
  ...state,
  findings: state.findings.map((finding) =>
    finding.id === id ? update(finding) : finding,
  ),
});

// Empty fields are left out rather than saved as "", so they read as "not said".
function cleaned(details: FindingDetails) {
  const text = (value?: string) => value?.trim() || undefined;
  const stayed = details.hospitalised === "yes";
  const fields = {
    condition: details.condition.trim(),
    when: details.when.trim(),
    notes: details.notes.trim(),
    status: details.status,
    hospitalised: details.hospitalised,
    stayLength: stayed ? text(details.stayLength) : undefined,
    procedure: text(details.procedure),
    medication: text(details.medication),
  };
  return fields;
}

function withoutEmpty(finding: Finding): Finding {
  return Object.fromEntries(
    Object.entries(finding).filter(([, value]) => value !== undefined),
  ) as Finding;
}

// A changed date moves the line to the period it now belongs to, as in the chat's panel.
export function reviseFinding(
  state: FlowState,
  id: string,
  details: FindingDetails,
  thisYear: number,
): FlowState {
  const finding = state.findings.find((item) => item.id === id);
  const person = state.people.find((p) => p.id === finding?.personId);
  const fields = cleaned(details);
  if (!finding || !person || !fields.condition) return state;
  const movedTo =
    fields.when !== finding.when
      ? periodKeyForWhen(
          fields.when,
          person.ageYears,
          thisYear,
          state.periodStyle,
        )
      : null;
  return updateFinding(state, id, (item) =>
    withoutEmpty({
      ...item,
      ...fields,
      needsDetail: false,
      whenUnsure: fields.when ? undefined : item.whenUnsure,
      periodKey: movedTo ?? item.periodKey,
    }),
  );
}

export function addFinding(
  state: FlowState,
  personId: string,
  periodKey: string,
  details: FindingDetails,
): FlowState {
  const person = state.people.find(({ id }) => id === personId);
  const fields = cleaned(details);
  const knownPeriod = person?.periods.some(({ key }) => key === periodKey);
  if (!person || !knownPeriod || !fields.condition) return state;
  const finding = withoutEmpty({
    ...fields,
    id: `f${state.nextId}`,
    personId,
    periodKey,
    needsDetail: false,
    addedBy: "person",
  });
  return {
    ...state,
    findings: [...state.findings, finding],
    nextId: state.nextId + 1,
  };
}

// "Yes" to a hospital stay opens the edit form instead, to ask how long.
export type DetailAnswer = "no" | "unsure" | "complete";

export function answerDetail(
  state: FlowState,
  id: string,
  answer: DetailAnswer,
): FlowState {
  const finding = state.findings.find((item) => item.id === id);
  const question = finding ? detailQuestion(finding) : null;
  if (!question) return state;
  return updateFinding(state, id, (item) => {
    const answered = { ...item, needsDetail: false };
    if (question === "hospital" && answer !== "complete") {
      return { ...answered, hospitalised: answer };
    }
    if (question === "when" && answer === "unsure") {
      return { ...answered, whenUnsure: true };
    }
    return question === "other" && answer === "complete" ? answered : item;
  });
}

const updatePerson = (
  state: FlowState,
  personId: string,
  update: (person: Person) => Person,
): FlowState => ({
  ...state,
  people: state.people.map((person) =>
    person.id === personId ? update(person) : person,
  ),
});

// Blocked until the person's open questions are answered ("Not sure" counts).
export function checkPerson(state: FlowState, personId: string): FlowState {
  if (openQuestions(state, personId).length) return state;
  return updatePerson(state, personId, (person) => ({
    ...person,
    checked: true,
  }));
}

// Names stay optional, so an empty one changes nothing.
export function setName(
  state: FlowState,
  personId: string,
  name: string,
): FlowState {
  const trimmed = name.trim();
  if (!trimmed) return state;
  return updatePerson(state, personId, (person) => ({
    ...person,
    name: trimmed,
  }));
}

export const setGroupBy = (state: FlowState, groupBy: GroupBy): FlowState => ({
  ...state,
  groupBy,
});

// The date is the real date in India when it's pressed, set by code.
export function createDeclaration(state: FlowState, now: Date): FlowState {
  if (!allChecked(state)) return state;
  return { ...state, declaredOn: dateInIndia(now) };
}

// As YYYY-MM-DD.
export function dateInIndia(now: Date) {
  return now.toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}
