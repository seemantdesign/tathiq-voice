import { periodsForAge } from "@/flow/periods";
import type {
  Answer,
  Finding,
  FindingStatus,
  FlowState,
  Gender,
  HospitalStay,
  Message,
  Person,
  Relationship,
} from "@/flow/types";

export type StoredFlow = Pick<
  FlowState,
  | "phase"
  | "chips"
  | "draft"
  | "currentPerson"
  | "periodIndex"
  | "followUps"
  | "aiAsking"
  | "nextId"
  | "linkSentTo"
  | "freshFindingIds"
  | "consentVersion"
  | "beforeConsent"
  | "groupBy"
  | "periodStyle"
  | "declaredOn"
  | "check"
  | "checkAnswers"
> & {
  // Height and weight, kept here so the people table needs no new columns.
  bodies?: { personId: string; heightCm?: number; weightKg?: number }[];
};

export type PersonRow = {
  id: string;
  position: number;
  relationship: string | null;
  name: string | null;
  age_years: number;
  gender: string;
  aware_confirmed: boolean;
  checked: boolean;
};

export type FindingRow = {
  id: string;
  position: number;
  person_id: string;
  period_key: string;
  condition: string;
  when_text: string;
  notes: string;
  needs_detail: boolean;
  hospital_stay: HospitalStay | null;
  stay_length: string | null;
  procedure: string | null;
  medication: string | null;
  status: FindingStatus | null;
  when_unsure: boolean;
  added_by: "ai" | "person";
};

export type MessageRow = {
  id: string;
  position: number;
  body: Omit<Message, "id">;
};

export type SessionRow = {
  id: string;
  flow: StoredFlow;
  pending_answer: Answer | null;
  version: number;
  updated_at: string;
  expires_at: string;
};

// Message ids count up and never repeat, so they keep the order after others are removed.
const messagePosition = (id: string) => Number(id.slice(1));

export function stateToRows(state: FlowState, previous: FlowState) {
  const known = new Set(previous.messages.map(({ id }) => id));
  const current = new Set(state.messages.map(({ id }) => id));
  // Messages that left the conversation, such as everything about a skipped person.
  const removedMessageIds = previous.messages
    .map(({ id }) => id)
    .filter((id) => !current.has(id));
  const flow: StoredFlow = {
    phase: state.phase,
    chips: state.chips,
    draft: state.draft,
    currentPerson: state.currentPerson,
    periodIndex: state.periodIndex,
    followUps: state.followUps,
    aiAsking: state.aiAsking,
    nextId: state.nextId,
    linkSentTo: state.linkSentTo,
    freshFindingIds: state.freshFindingIds,
    consentVersion: state.consentVersion,
    beforeConsent: state.beforeConsent,
    groupBy: state.groupBy,
    periodStyle: state.periodStyle,
    declaredOn: state.declaredOn,
    check: state.check,
    checkAnswers: state.checkAnswers,
    bodies: state.people
      .filter(
        (person) =>
          person.heightCm !== undefined || person.weightKg !== undefined,
      )
      .map(({ id, heightCm, weightKg }) => ({
        personId: id,
        ...(heightCm === undefined ? {} : { heightCm }),
        ...(weightKg === undefined ? {} : { weightKg }),
      })),
  };
  const people: PersonRow[] = state.people.map((person, position) => ({
    id: person.id,
    position,
    relationship: person.relationship,
    name: person.name,
    age_years: person.ageYears,
    gender: person.gender,
    aware_confirmed: Boolean(person.awareConfirmed),
    checked: Boolean(person.checked),
  }));
  const findings: FindingRow[] = state.findings.map((finding, position) => ({
    id: finding.id,
    position,
    person_id: finding.personId,
    period_key: finding.periodKey,
    condition: finding.condition,
    when_text: finding.when,
    notes: finding.notes,
    needs_detail: finding.needsDetail,
    hospital_stay: finding.hospitalised ?? null,
    stay_length: finding.stayLength ?? null,
    procedure: finding.procedure ?? null,
    medication: finding.medication ?? null,
    status: finding.status ?? null,
    when_unsure: Boolean(finding.whenUnsure),
    added_by: finding.addedBy ?? "ai",
  }));
  const messages: MessageRow[] = state.messages
    .filter(({ id }) => !known.has(id))
    .map(({ id, ...body }) => ({
      id,
      position: messagePosition(id),
      body,
    }));
  return { flow, people, findings, messages, removedMessageIds };
}

export function rowsToState(
  flow: StoredFlow,
  peopleRows: (Omit<PersonRow, "aware_confirmed" | "checked"> & {
    aware_confirmed_at: string | null;
    checked_at: string | null;
  })[],
  findingRows: FindingRow[],
  messageRows: MessageRow[],
): FlowState {
  const { bodies: storedBodies = [], ...stored } = flow;
  const bodies = new Map(
    storedBodies.map(({ personId, ...body }) => [personId, body]),
  );
  const people: Person[] = peopleRows.map((row) => ({
    ...bodies.get(row.id),
    id: row.id,
    relationship: row.relationship as Relationship | null,
    name: row.name,
    ageYears: row.age_years,
    gender: row.gender as Gender,
    periods: periodsForAge(row.age_years, flow.periodStyle ?? "decades"),
    ...(row.aware_confirmed_at ? { awareConfirmed: true } : {}),
    ...(row.checked_at ? { checked: true } : {}),
  }));
  const findings: Finding[] = findingRows.map((row) => ({
    id: row.id,
    personId: row.person_id,
    periodKey: row.period_key,
    condition: row.condition,
    when: row.when_text,
    notes: row.notes,
    needsDetail: row.needs_detail,
    ...(row.hospital_stay === null ? {} : { hospitalised: row.hospital_stay }),
    ...(row.stay_length === null ? {} : { stayLength: row.stay_length }),
    ...(row.procedure === null ? {} : { procedure: row.procedure }),
    ...(row.medication === null ? {} : { medication: row.medication }),
    ...(row.status === null ? {} : { status: row.status }),
    ...(row.when_unsure ? { whenUnsure: true } : {}),
    ...(row.added_by === "person" ? { addedBy: "person" as const } : {}),
  }));
  const all = messageRows.map(({ id, body }) => ({ id, ...body }) as Message);
  // The log keeps every Review button shown, but only the latest belongs on screen.
  const lastReview = all.findLast(({ kind }) => kind === "review")?.id;
  const messages = all.filter(
    ({ id, kind }) => kind !== "review" || id === lastReview,
  );
  // Sessions saved before the review screen existed have neither of these.
  return {
    ...stored,
    groupBy: flow.groupBy ?? "period",
    // Saved before 5-year periods: its lines are filed under decades.
    periodStyle: flow.periodStyle ?? "decades",
    declaredOn: flow.declaredOn ?? null,
    // Saved before the closing check existed.
    check: flow.check ?? null,
    checkAnswers: flow.checkAnswers ?? [],
    people,
    findings,
    messages,
  };
}
