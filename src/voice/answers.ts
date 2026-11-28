import type { Chip } from "@/flow/types";

// A spoken answer that is one of the answer chips on screen counts as tapping it, so
// "Male" or "Nothing comes to mind" work by voice. Speech services mishear short words
// ("Mail" for "Male"), so a near miss or a word that sounds the same counts too, but
// only when one chip is clearly closest. Anything else goes as a normal answer.

// Up to one wrong letter in five, and at least one for words of four letters or more.
const ERRORS_PER_LETTER = 0.2;
const MIN_LENGTH_FOR_ERRORS = 4;

const normalise = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/g, " ")
    .trim();

// How many letters must change to turn one into the other.
export function editDistance(a: string, b: string) {
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

// Roughly how a word sounds: its first letter, then its consonants. "Male", "Mail" and
// "Mile" all become "ml".
function soundsLike(text: string) {
  return text
    .split(" ")
    .map((word) => word[0] + word.slice(1).replace(/[aeiouy]/g, ""))
    .join(" ")
    .replace(/(.)\1+/g, "$1");
}

export function matchChip(spoken: string, chips: Chip[]): Chip | null {
  const said = normalise(spoken);
  if (!said) return null;
  const scored = chips
    .map((chip) => {
      const label = normalise(chip.label);
      const allowed =
        label.length < MIN_LENGTH_FOR_ERRORS
          ? 0
          : Math.max(1, Math.floor(label.length * ERRORS_PER_LETTER));
      const distance = editDistance(said, label);
      // Sounding the same counts as a near miss, for words long enough to tell apart.
      const sameSound =
        label.length >= MIN_LENGTH_FOR_ERRORS &&
        soundsLike(said) === soundsLike(label);
      return {
        chip,
        distance: sameSound ? Math.min(distance, allowed) : distance,
        allowed,
      };
    })
    .filter(({ distance, allowed }) => distance <= allowed)
    .sort((a, b) => a.distance - b.distance);
  const [best, next] = scored;
  if (!best) return null;
  return next && next.distance === best.distance ? null : best.chip;
}

// The chip labels, as hints for the speech service about what it may hear.
export const hintsFor = (chips: Chip[]) =>
  chips.map(({ label }) => label).slice(0, MAX_HINTS);
export const MAX_HINTS = 10;
