import { copy } from "@/copy/en";
import type { Person } from "./types";

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// What the AI calls each person instead of their name, such as "Mother, 61". A repeat
// gets a number, so two sons of the same age stay distinct.
export function aiLabels(people: Person[]): Map<string, string> {
  const labels = new Map<string, string>();
  const used = new Map<string, number>();
  for (const person of people) {
    const base =
      person.relationship === null
        ? copy.chat.you
        : `${person.relationship}, ${person.ageYears}`;
    const count = (used.get(base) ?? 0) + 1;
    used.set(base, count);
    labels.set(person.id, count === 1 ? base : `${base} (${count})`);
  }
  return labels;
}

// Case-insensitive, and the edges work for any script, so "priya" and Devanagari names
// are caught too. Longest first, so "Priya Sharma" isn't half-replaced as "Priya".
function swap(text: string, pairs: [string, string][]) {
  return [...pairs]
    .filter(([from]) => from.trim())
    .sort(([a], [b]) => b.length - a.length)
    .reduce(
      (result, [from, to]) =>
        result.replace(
          new RegExp(
            `(?<![\\p{L}\\p{N}])${escape(from)}(?![\\p{L}\\p{N}])`,
            "giu",
          ),
          to,
        ),
      text,
    );
}

// For earlier messages. The answer being sent now goes as typed.
export function hideNames(people: Person[], text: string) {
  const labels = aiLabels(people);
  return swap(
    text,
    people.flatMap((person) =>
      person.name ? [[person.name, labels.get(person.id) ?? ""]] : [],
    ) as [string, string][],
  );
}

export function restoreNames(people: Person[], text: string) {
  const labels = aiLabels(people);
  // Longest labels first, so "Son, 8 (2)" isn't half-replaced as "Son, 8".
  const pairs = people
    .filter((person) => person.relationship !== null && person.name)
    .map((person) => [labels.get(person.id) ?? "", person.name ?? ""])
    .sort(([a], [b]) => b.length - a.length) as [string, string][];
  return pairs.reduce(
    (result, [label, name]) =>
      label ? result.split(label).join(name) : result,
    text,
  );
}
