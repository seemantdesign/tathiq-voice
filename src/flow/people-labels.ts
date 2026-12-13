import { bmiOf, feetAndInches } from "./body";
import { copy } from "@/copy/en";
import type { Period, Person } from "./types";

// Names on the review screen and in the declaration (spec section 3). The chat keeps
// displayName(), because its dividers have no second line.

const { review } = copy;
const age = (person: Person) => copy.chat.shortAge(person.ageYears);
const isSelf = (person: Person) => person.relationship === null;

function sharesRelationship(person: Person, people: Person[]) {
  return people.some(
    (other) =>
      other.id !== person.id &&
      !other.name &&
      !person.name &&
      other.relationship !== null &&
      other.relationship === person.relationship,
  );
}

// Mother, Father, Son and Daughter already say it.
export function showsGender(person: Person) {
  return (
    person.relationship === null ||
    person.relationship === "Spouse" ||
    person.relationship === "Someone else"
  );
}

const gender = (person: Person) => (showsGender(person) ? person.gender : null);
const height = (person: Person) => {
  if (person.heightCm === undefined) return null;
  const { feet, inches } = feetAndInches(person.heightCm);
  return copy.chat.body.height(person.heightCm, feet, inches);
};
const weight = (person: Person) =>
  person.weightKg === undefined ? null : copy.chat.body.weight(person.weightKg);
const bmi = (person: Person) =>
  person.heightCm === undefined || person.weightKg === undefined
    ? null
    : copy.chat.body.bmi(bmiOf(person.heightCm, person.weightKg));
const present = (parts: (string | null)[]) =>
  parts.filter((part): part is string => Boolean(part));

// "You", "Sunita", "Mother"
export function reviewHeading(person: Person) {
  if (isSelf(person)) return copy.chat.you;
  return person.name ?? person.relationship ?? "";
}

// The line under the heading: "Priya · 34yr · Female", "Mother · 61yr", "61yr".
export function reviewDetails(person: Person) {
  const second = isSelf(person)
    ? person.name
    : person.name
      ? person.relationship
      : null;
  return present([
    second,
    age(person),
    gender(person),
    height(person),
    weight(person),
  ]);
}

// Pills have no second line, so two unnamed sons get their ages: "Son" + "6yr".
export function pillLabel(person: Person, people: Person[]) {
  return {
    name: reviewHeading(person),
    age: sharesRelationship(person, people) ? age(person) : null,
  };
}

// "Priya", "Self", "Sunita", "Mother"
export function documentHeading(person: Person) {
  return (
    person.name ?? (isSelf(person) ? review.self : (person.relationship ?? ""))
  );
}

// "Self · 34yr · Female", "Mother · 61yr", "61yr"
export function documentDetails(person: Person) {
  const relationship = person.name
    ? (person.relationship ?? review.self)
    : null;
  return present([
    relationship,
    age(person),
    gender(person),
    height(person),
    weight(person),
    bmi(person),
  ]);
}

// "Self (34yr, Female)", "Sunita (Mother, 61yr)", "Mother (61yr)"
export function textHeading(person: Person) {
  const details = documentDetails(person);
  const heading = documentHeading(person);
  return details.length ? `${heading} (${details.join(", ")})` : heading;
}

// "your mother's" when Tathiq speaks; "my mother's" when the person does.
export function possessive(
  person: Person,
  people: Person[],
  voice: "yours" | "mine",
) {
  const words = review.possessive[voice];
  if (isSelf(person)) return words.self;
  if (person.name) return words.named(person.name);
  if (person.relationship === "Someone else") return words.someoneElse;
  const relationship = person.relationship ?? "";
  return sharesRelationship(person, people)
    ? words.relativeAged(person.ageYears, relationship)
    : words.relative(relationship);
}

// For "Add for …": "yourself", "Sunita", "your mother"
export function addingFor(person: Person) {
  if (isSelf(person)) return review.yourself;
  return person.name ?? review.objectName(person.relationship ?? "");
}

// "Teens (13–19)", "30s", "Growing up", "Your 20s", "Her 60s", "Right now"
export function reviewPeriodLabel(person: Person, period: Period) {
  if (period.kind === "ages") {
    return review.periods.ages(period.from, period.to, period.untilNow);
  }
  if (period.kind === "growing-up") return review.periods.growingUp;
  if (period.kind === "right-now") return review.periods.rightNow;
  return review.periods.decade(
    review.possessivePronoun(person.relationship),
    period.decade,
  );
}

// "Teens (13–19)", "30s", "Growing up", "20s", "Right now"
export function documentPeriodLabel(period: Period) {
  if (period.kind === "ages") {
    return review.periods.ages(period.from, period.to, period.untilNow);
  }
  if (period.kind === "growing-up") return review.periods.growingUp;
  if (period.kind === "right-now") return review.periods.rightNow;
  return `${period.decade}s`;
}
