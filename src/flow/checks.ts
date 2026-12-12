import type {
  CheckAnswer,
  CheckItem,
  CheckQuestion,
  Finding,
  FlowState,
  Person,
} from "./types";

// The closing check: before a history ends, code asks about common conditions and the
// habits every proposal form asks about, because people forget things when asked
// "anything else?" but recognise them by name. Code chooses what to ask from age and
// gender and skips anything already recorded. The AI only records a "yes".

type ItemRule = {
  item: CheckItem;
  // Words in a recorded line's condition, medicine or procedure that mean it's already
  // covered, such as "sugar" for diabetes. Notes aren't read: "advised to drink more water"
  // says nothing about alcohol.
  matches: RegExp;
  applies: (person: Person) => boolean;
  // Lines that don't count even when the words match, such as a past pregnancy.
  ignores?: (finding: Finding) => boolean;
};

const ADULT = 18;
const adult = (person: Person) => person.ageYears >= ADULT;
const child = (person: Person) => person.ageYears < ADULT;
// Newborn jaundice or a fever fit in childhood isn't an adult liver problem or stroke.
const inChildhood = ({ periodKey }: Finding) =>
  periodKey.startsWith("ages-0-") || periodKey === "growing-up";

const RULES: ItemRule[] = [
  {
    item: "bp",
    matches: /blood pressure|\bbp\b|hypertension/,
    applies: adult,
  },
  {
    item: "diabetes",
    matches: /diabet|\bsugar\b|insulin|metformin/,
    applies: () => true,
  },
  {
    item: "cholesterol",
    matches: /cholesterol|lipid|statin/,
    applies: adult,
  },
  { item: "thyroid", matches: /thyro/, applies: adult },
  {
    item: "heart",
    matches:
      /\bheart\b(?!\s*burn)|cardi(ac|o)|angina|stent|(heart|cardiac|coronary) bypass|angioplast/,
    applies: () => true,
  },
  {
    item: "breathing",
    matches: /asthma|breathing|breathless|copd|bronch|inhaler|wheez/,
    applies: () => true,
  },
  {
    item: "kidney",
    matches: /kidney|\brenal\b|dialysis/,
    applies: () => true,
  },
  {
    item: "liver",
    matches: /\bliver\b|hepat|jaundice/,
    applies: adult,
    ignores: inChildhood,
  },
  {
    item: "cancer",
    matches: /cancer|tumou?r|malignan|chemotherapy/,
    applies: adult,
  },
  {
    item: "stroke",
    matches: /(?<!heat\s)\bstroke\b|paraly/,
    applies: adult,
    ignores: inChildhood,
  },
  {
    item: "joints",
    matches: /\bjoints?\b|arthrit|back pain|spine|spinal|slip(ped)? disc|knee/,
    applies: (person) => person.ageYears >= 40,
  },
  {
    item: "eyes",
    matches: /cataract|glaucoma/,
    applies: (person) => person.ageYears >= 50,
  },
  {
    item: "prostate",
    matches: /prostat/,
    applies: (person) => person.gender === "Male" && person.ageYears >= 50,
  },
  {
    item: "pcos",
    matches: /pcos|pcod|polycystic/,
    applies: (person) =>
      person.gender === "Female" && adult(person) && person.ageYears <= 45,
  },
  {
    item: "mental",
    matches:
      /depress|anxiet|mental|bipolar|psychiat|schizo|counsell|psychotherap/,
    applies: adult,
  },
  { item: "allergies", matches: /allerg/, applies: child },
  {
    item: "seizures",
    matches: /seizure|epilep|\bfits\b|convuls/,
    applies: child,
  },
  {
    item: "tobacco",
    matches: /smok|tobacco|cigar|gutka|gutkha|\bbidis?\b|beedi|\bpaan\b/,
    applies: adult,
  },
  {
    item: "alcohol",
    matches: /alcohol|\bdrinking\b/,
    applies: adult,
  },
  {
    item: "pregnancy",
    matches: /pregnan/,
    applies: (person) =>
      person.gender === "Female" && adult(person) && person.ageYears <= 50,
    // Only a pregnancy now answers "Are you pregnant at the moment?".
    ignores: (finding) => finding.status !== "ongoing",
  },
];

// The order things are asked in. Conditions go up to four at a time, so the check stays
// short in a voice conversation; habits and pregnancy are asked in their own words.
const CONDITION_ORDER: CheckItem[] = [
  "bp",
  "diabetes",
  "cholesterol",
  "thyroid",
  "breathing",
  "allergies",
  "seizures",
  "heart",
  "kidney",
  "liver",
  "cancer",
  "stroke",
  "joints",
  "eyes",
  "prostate",
  "pcos",
];
const PER_QUESTION = 4;

const ruleFor = (item: CheckItem) =>
  RULES.find((rule) => rule.item === item) as ItemRule;

function lineText(finding: Finding) {
  return [finding.condition, finding.medication, finding.procedure]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

// True when one of this person's lines already covers the item, such as "Sugar" for
// diabetes, so it's never asked about or listed as a "no".
export function isRecorded(
  item: CheckItem,
  personId: string,
  findings: Finding[],
): boolean {
  const { matches, ignores } = ruleFor(item);
  return findings.some(
    (finding) =>
      finding.personId === personId &&
      !ignores?.(finding) &&
      matches.test(lineText(finding)),
  );
}

export function checkQuestions(
  person: Person,
  findings: Finding[],
): CheckQuestion[] {
  const askable = (item: CheckItem) =>
    ruleFor(item).applies(person) && !isRecorded(item, person.id, findings);
  const conditions = CONDITION_ORDER.filter(askable);
  const groups: CheckQuestion[] = [];
  for (let at = 0; at < conditions.length; at += PER_QUESTION) {
    groups.push({
      kind: "conditions",
      items: conditions.slice(at, at + PER_QUESTION),
    });
  }
  // Emotional wellbeing is asked on its own, gently.
  if (askable("mental")) groups.push({ kind: "conditions", items: ["mental"] });
  const habits = (["tobacco", "alcohol"] as const).filter(askable);
  if (habits.length) groups.push({ kind: "habits", items: habits });
  if (askable("pregnancy")) {
    groups.push({ kind: "pregnancy", items: ["pregnancy"] });
  }
  return groups;
}

export function checkAnswersFor(
  state: Pick<FlowState, "checkAnswers">,
  personId: string,
  answer: CheckAnswer["answer"],
): CheckItem[] {
  return state.checkAnswers
    .filter((entry) => entry.personId === personId && entry.answer === answer)
    .map(({ item }) => item);
}

// What the declaration says was asked and answered "no" or "not sure". A line recorded
// later about the same thing wins, so it never says "no" to something declared.
export function checkSummary(
  state: Pick<FlowState, "checkAnswers" | "findings">,
  personId: string,
): { none: CheckItem[]; unsure: CheckItem[] } {
  const stillTrue = (item: CheckItem) =>
    !isRecorded(item, personId, state.findings);
  return {
    none: checkAnswersFor(state, personId, "no").filter(stillTrue),
    unsure: checkAnswersFor(state, personId, "unsure").filter(stillTrue),
  };
}

const NO =
  /^(no|n|nope|nah|nahi|nahin|na|none|none of them|nothing|neither|no none|no to all|kuch nahi|ji nahi)(,? thanks| thank you)?[.!]*$/;
const UNSURE =
  /^(not sure|unsure|don'?t know|i don'?t know|pata nahi|maybe|no idea)[.!]*$/;

// A plain "no" or "not sure" to the whole question is handled by code. Anything else,
// such as "BP, since 2019" or "yes", goes to the AI to record.
export function checkReply(text: string): CheckAnswer["answer"] | null {
  const value = text.trim().toLowerCase().replace(/’/g, "'");
  if (NO.test(value)) return "no";
  if (UNSURE.test(value)) return "unsure";
  return null;
}
