import { copy } from "@/copy/en";
import { FILLER_WORDS, toLatin } from "./hinglish";
import type { Gender, Relationship } from "./types";

const MAX_AGE_YEARS = 119;

// Returns whole years, so a baby of 8 months is 0. Infants are often on family policies.
export function parseAge(text: string): number | null {
  const value = text.trim();
  const unit = (pattern: RegExp) => value.match(pattern)?.[1];
  const years = unit(/(\d+)\s*(?:years?|yrs?|y)\b/i);
  const months = unit(/(\d+)\s*(?:months?|mos?)\b/i);
  const plain = unit(/(\d+)/);
  if (!plain) return null;

  let age: number;
  if (years) age = Number(years);
  else if (months) age = Math.floor(Number(months) / 12);
  else if (/\d\s*(?:weeks?|wks?|days?)\b/i.test(value)) age = 0;
  else age = Number(plain);
  return age <= MAX_AGE_YEARS ? age : null;
}

// "Male", or said in a sentence: "My gender is male", "I'm a woman", "male hoon".
const MAX_GENDER_WORDS = 6;
export function parseGender(text: string): Gender | null {
  const value = toLatin(text)
    .trim()
    .toLowerCase()
    .replace(/[.,!?।]+/gu, " ")
    .trim();
  if (value === "f") return "Female";
  if (value === "m") return "Male";
  // Speech-to-text often hears a lone "male" as "me", "mail" or "meal".
  if (value === "me" || value === "may") return "Male";
  if (value.split(/\s+/).length > MAX_GENDER_WORDS) return null;
  // Female first, since its mishearings ("fee mail") contain the male ones.
  if (
    /\b(female|woman|lady|girl|mahila|femail|fimale|feemale|fee? ?mail|fe male)\b/.test(
      value,
    )
  ) {
    return "Female";
  }
  if (/\b(male|man|boy|purush|mail|meal|mel|mayl)\b/.test(value)) return "Male";
  if (/\b(other|non-binary|nonbinary)\b/.test(value)) return "Other";
  return null;
}

// Only a plain answer counts. "No wait, I forgot my dengue" has a disclosure in it, so
// it goes to the AI rather than being read as a no.
// Repeats and Hinglish count too: "haan", "nahi nahi bhai", "ji nahi", "theek hai".
export function parseYesNo(text: string): "yes" | "no" | null {
  const words = toLatin(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(
      (word) => word && !FILLER_WORDS.has(word) && !POLITE_WORDS.has(word),
    );
  if (!words.length) return null;
  if (words.every((word) => YES_WORDS.has(word))) return "yes";
  if (words.every((word) => NO_WORDS.has(word))) return "no";
  return null;
}

const YES_WORDS = new Set([
  "yes",
  "y",
  "yeah",
  "yep",
  "yup",
  "sure",
  "ok",
  "okay",
  "haan",
  "han",
  "ha",
  "haa",
  "bilkul",
  "theek",
  "hai",
]);
const NO_WORDS = new Set([
  "no",
  "n",
  "nope",
  "nah",
  "nahi",
  "nahin",
  "nai",
  "na",
]);
const POLITE_WORDS = new Set(["please", "thanks", "thank", "you"]);

// While someone is being added: "no need, we are done", "nono I don't want to", "cancel".
// A plain "no" is left to each step, since "No, she's 34" is still an answer.
export function saysDontAdd(text: string): boolean {
  const value = text.trim().toLowerCase().replace(/’/g, "'");
  if (value === copy.chat.dontAdd.toLowerCase()) return true;
  return /\b(cancel|never ?mind|forget it|no need|nono|not now|we('| a)re done|(don'?t|do not) (want|add|need))\b/.test(
    value,
  );
}

const RELATIONSHIPS = copy.chat.relationships;

export function parseRelationship(text: string): Relationship {
  const value = text.trim().toLowerCase();
  const synonyms: Record<string, Relationship> = {
    mom: "Mother",
    mum: "Mother",
    dad: "Father",
    husband: "Spouse",
    wife: "Spouse",
  };
  return (
    RELATIONSHIPS.find((option) => option.toLowerCase() === value) ??
    synonyms[value] ??
    "Someone else"
  );
}

// Only these two are asked. For the rest, gender follows from the relationship.
export function genderFromRelationship(
  relationship: Relationship,
): Gender | null {
  if (relationship === "Mother" || relationship === "Daughter") return "Female";
  if (relationship === "Father" || relationship === "Son") return "Male";
  return null;
}
