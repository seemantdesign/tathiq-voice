export type Gender = "Female" | "Male" | "Other";

export const RELATIONSHIPS = [
  "Mother",
  "Father",
  "Spouse",
  "Son",
  "Daughter",
  "Someone else",
] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];
// The AI's way of saying "add someone" when it wasn't said who they are.
export const RELATIONSHIP_NOT_SAID = "Not said";

export type Period =
  // Childhood (0–12), the teens (13–19), then each decade. `to` is the person's age
  // when the range isn't over yet (untilNow).
  | {
      key: string;
      kind: "ages";
      from: number;
      to: number;
      untilNow: boolean;
    }
  // Conversations started before 28 November 2026 keep these.
  | { key: "growing-up"; kind: "growing-up"; stillChild: boolean }
  | { key: string; kind: "decade"; decade: number }
  | { key: "right-now"; kind: "right-now" };

// How a conversation splits a life into periods. Saved conversations keep the style
// they started with, because their lines are filed under its periods.
export type PeriodStyle = "ages" | "decades";

export type Person = {
  id: string;
  relationship: Relationship | null; // null is the person filling this in
  name: string | null;
  ageYears: number;
  gender: Gender;
  // Asked at the end of each history. Missing if skipped or not yet asked.
  heightCm?: number;
  weightKg?: number;
  periods: Period[];
  // Another adult whose awareness was confirmed. A "Not yet" is never recorded.
  awareConfirmed?: boolean;
  // "I've checked their history" on the review screen. Any change to their lines clears it.
  checked?: boolean;
};

// Stored as codes, so the words on screen can change or be translated.
export const FINDING_STATUSES = [
  "recovered",
  "ongoing",
  "awaited",
  "unsure",
] as const;
export type FindingStatus = (typeof FINDING_STATUSES)[number];
export const HOSPITAL_STAYS = ["no", "yes", "unsure"] as const;
export type HospitalStay = (typeof HOSPITAL_STAYS)[number];

export type Finding = {
  id: string;
  personId: string;
  periodKey: string;
  condition: string;
  when: string;
  notes: string;
  needsDetail: boolean;
  hospitalised?: HospitalStay;
  // Roughly how long, such as "2 nights", when they stayed in hospital.
  stayLength?: string;
  procedure?: string;
  medication?: string;
  status?: FindingStatus;
  // They said they don't know roughly when it was.
  whenUnsure?: boolean;
  // Added on the review screen rather than recorded from the conversation.
  addedBy?: "person";
};

export type NewFinding = Omit<Finding, "id">;

// The closing check's common conditions and habits (see checks.ts).
export const CHECK_ITEMS = [
  "bp",
  "diabetes",
  "cholesterol",
  "thyroid",
  "heart",
  "breathing",
  "kidney",
  "liver",
  "cancer",
  "stroke",
  "joints",
  "eyes",
  "prostate",
  "pcos",
  "mental",
  "allergies",
  "seizures",
  "tobacco",
  "alcohol",
  "pregnancy",
] as const;
export type CheckItem = (typeof CHECK_ITEMS)[number];

// One question of the check. Each kind is worded differently.
export type CheckQuestion = {
  kind: "conditions" | "habits" | "pregnancy";
  items: CheckItem[];
};

// Only a "no" or "not sure" is kept here. A "yes" becomes a line like any other.
export type CheckAnswer = {
  personId: string;
  item: CheckItem;
  answer: "no" | "unsure";
};

export type CheckStep = {
  personId: string;
  questions: CheckQuestion[];
  index: number;
  // True while the AI asks its own follow-up, such as when the BP began. Then a "no" or
  // "not sure" answers the AI, not the whole check question.
  aiAsking?: boolean;
};

// What the AI returns for one turn. Everything else about the flow belongs to code.
export type AiTurn = {
  reply: string;
  newFindings: NewFinding[];
  removeFindingIds: string[];
  stepComplete: boolean;
  // False when the reply isn't another question about this period, like answering an
  // off-topic question or telling someone to get urgent help. Those are always shown.
  probing: boolean;
  choices?: string[];
  // They asked to add someone new to the declaration. Code then asks about them.
  addPerson?: Relationship | typeof RELATIONSHIP_NOT_SAID;
  // When the AI closes a period, its own wording for the next period's question, so
  // the conversation follows what was said. Code still decides which period is next.
  nextQuestion?: string;
};

export type Chip = {
  label: string;
  // "end-period" and "add-person" are only ever set by code, so a tapped answer to a
  // follow-up can't finish a period or start a new person by accident.
  action: "answer" | "end-period" | "add-person";
};

export const MAX_ANSWER_LENGTH = 4000;
// One field of a line, such as its condition or medicines.
export const MAX_DETAIL_LENGTH = 500;

// The id lets a retry be recognised when a save worked but its response was lost.
export type Answer = { text: string; action?: Chip["action"]; id?: string };

export type Message = { id: string } & (
  | { kind: "consent" }
  | { kind: "tathiq"; text: string }
  | { kind: "user"; text: string }
  // A period divider names its person and period, so its title can update later, such
  // as when a second unnamed son means both need their ages shown.
  | { kind: "divider"; text: string; personId?: string; periodKey?: string }
  | { kind: "saved"; text: string; personId: string }
  | { kind: "email-card"; sentTo: string | null }
  | { kind: "review" }
);

export type Phase =
  | "consent"
  | "age"
  | "minor"
  | "gender"
  | "name"
  | "period"
  | "check"
  | "body"
  | "someone-else"
  | "relationship"
  | "other-name"
  | "other-age"
  | "aware"
  | "aware-check"
  | "other-gender"
  | "done";

export type Draft = {
  ageYears?: number;
  gender?: Gender;
  relationship?: Relationship;
  // Null when they chose to skip it.
  name?: string | null;
  awareConfirmed?: boolean;
  // Where adding this person began, so skipping them can remove every trace.
  startedAtMessageId?: string;
};

export type GroupBy = "period" | "type";

export type FlowState = {
  phase: Phase;
  people: Person[];
  findings: Finding[];
  messages: Message[];
  chips: Chip[];
  draft: Draft;
  currentPerson: number;
  periodIndex: number;
  followUps: number;
  // After someone's history ends, true while the AI waits on an answer to its own question,
  // so a "Yes" to that isn't mistaken for a "Yes" to adding another person.
  aiAsking: boolean;
  nextId: number;
  linkSentTo: string | null;
  freshFindingIds: string[];
  // The version of the privacy notice they agreed to. Null until they agree.
  consentVersion: string | null;
  // Where to return once a newer notice is agreed to on resume.
  beforeConsent: { phase: Phase; chips: Chip[] } | null;
  groupBy: GroupBy;
  periodStyle: PeriodStyle;
  // The date "Create declaration" was pressed, as YYYY-MM-DD in India. Any change to a
  // line or a name clears it, so the declaration is created again with a new date.
  declaredOn: string | null;
  // The closing check while it's being asked, and every "no" or "not sure" given to it.
  check: CheckStep | null;
  checkAnswers: CheckAnswer[];
};
