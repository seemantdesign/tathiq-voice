import { toLatin } from "@/flow/hinglish";
import type { Chip } from "@/flow/types";

// A spoken answer that is one of the answer chips on screen counts as tapping it, so
// "Male" or "Nothing comes to mind" work by voice. Speech services mishear short words
// ("Mail" for "Male"), so a near miss or a word that sounds the same counts too, but
// only when one chip is clearly closest. Anything else goes as a normal answer.

// Up to one wrong letter in five, and at least one for words of four letters or more.
const ERRORS_PER_LETTER = 0.2;
const MIN_LENGTH_FOR_ERRORS = 4;

const normalise = (text: string) =>
  toLatin(text)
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

// The closest chip by spelling or sound, as described above.
function closestChip(spoken: string, chips: Chip[]): Chip | null {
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

// What a chip means, so it can be answered in other words: "no no, move on", "it's
// my mom", "haan she knows". These are words people say, in English and common Hindi,
// not text shown on screen.
type Intent =
  | "move-on"
  | "yes"
  | "no"
  | "female"
  | "male"
  | "other"
  | "skip"
  | "dont-add"
  | "continue"
  | "fix-age"
  | "not-sure"
  | "mother"
  | "father"
  | "spouse"
  | "son"
  | "daughter"
  | "someone-else"
  | "review"
  | "add-someone";

const PHRASES: Record<Intent, string[]> = {
  "move-on": [
    "move on",
    "moving on",
    "lets move on",
    "move ahead",
    "go ahead",
    "go on",
    "lets go",
    "go next",
    "next",
    "next one",
    "carry on",
    "skip",
    "skip it",
    "nothing",
    "nothing else",
    "nothing more",
    "nothing comes to mind",
    "nothing comes to my mind",
    "nothing i remember",
    "nothing i can think of",
    "cant think of anything",
    "cant remember anything",
    "thats all",
    "thats it",
    "that is all",
    "no more",
    "done",
    "all done",
    "aage",
    "aage chalo",
    "aage badho",
    "bas",
    "kuch nahi",
    "aur kuch nahi",
    "kuch bhi nahi",
  ],
  yes: [
    "yes",
    "yeah",
    "yep",
    "yup",
    "yes yes",
    "sure",
    "of course",
    "correct",
    "right",
    "okay",
    "ok",
    "haan",
    "han",
    "ha",
    "ji haan",
    "haan ji",
    "haa",
    "bilkul",
    "theek hai",
  ],
  no: [
    "no",
    "nope",
    "nah",
    "not really",
    "not yet",
    "nahi",
    "nahin",
    "nai",
    "na",
    "ji nahi",
    "no one",
    "no one else",
    "nobody",
    "nobody else",
    "thats everyone",
    "thats everybody",
    "just me",
    "only me",
  ],
  female: [
    "female",
    "woman",
    "a woman",
    "girl",
    "lady",
    "mahila",
    "aurat",
    "ladki",
  ],
  male: ["male", "man", "a man", "boy", "gent", "purush", "mard", "ladka"],
  other: ["other", "non binary", "nonbinary"],
  skip: [
    "skip",
    "skip it",
    "skip name",
    "skip the name",
    "no name",
    "rather not",
    "rather not say",
    "id rather not",
    "id rather not say",
    "dont want to say",
    "prefer not to say",
    "pass",
    "skip for now",
  ],
  "dont-add": [
    "dont add",
    "dont add them",
    "dont add her",
    "dont add him",
    "dont add anyone",
    "leave it",
    "forget it",
    "never mind",
    "remove them",
    "dont include",
  ],
  continue: [
    "continue",
    "checked",
    "i checked",
    "ive checked",
    "i have checked",
    "go ahead",
    "she knows now",
    "he knows now",
    "they know now",
    "ok now",
  ],
  "fix-age": [
    "wrong age",
    "typed wrong",
    "i typed it wrong",
    "made a mistake",
    "mistake",
    "typo",
    "change my age",
    "my age is wrong",
  ],
  "not-sure": [
    "not sure",
    "dont know",
    "do not know",
    "no idea",
    "cant remember",
    "dont remember",
    "pata nahi",
    "maybe",
  ],
  mother: [
    "mother",
    "mom",
    "mum",
    "mummy",
    "mama",
    "maa",
    "amma",
    "mata",
    "mataji",
  ],
  father: ["father", "dad", "daddy", "papa", "pita", "pitaji", "baba", "appa"],
  spouse: ["spouse", "wife", "husband", "partner", "patni", "pati", "biwi"],
  son: ["son", "beta", "my son"],
  daughter: ["daughter", "beti", "my daughter"],
  "someone-else": [
    "someone else",
    "somebody else",
    "another person",
    "someone",
  ],
  review: [
    "review",
    "lets review",
    "review it",
    "review my declaration",
    "show my declaration",
    "see my declaration",
    "check my declaration",
    "open my declaration",
    "im ready to review",
  ],
  "add-someone": [
    "add someone",
    "add someone else",
    "add another person",
    "add more people",
  ],
};

// Small words that don't change what's meant: "it's my mom", "um, no, move on please".
const GLUE = new Set(
  (
    "i im am a an the its it is my me mine she he they her him them was to for " +
    "now then just please um uh hmm so well actually oh ah er like think guess " +
    "really ji sorry lets let us one and also you can we would id ill bhai yaar bro boss"
  ).split(" "),
);

const phraseList = (Object.entries(PHRASES) as [Intent, string[]][])
  .flatMap(([intent, phrases]) =>
    phrases.map((phrase) => ({ intent, words: phrase.split(" ") })),
  )
  // Longest first, so "nothing comes to mind" wins over "nothing".
  .sort((a, b) => b.words.length - a.words.length);

// What a spoken answer means, if it's only a chip-like answer. Anything with more in
// it ("nothing else, but I had asthma") is left for the AI to understand.
export function intentsOf(spoken: string): Set<Intent> | null {
  const words = normalise(spoken).split(" ").filter(Boolean);
  if (!words.length) return null;
  const covered = new Array<boolean>(words.length).fill(false);
  const found = new Set<Intent>();
  for (const { intent, words: phrase } of phraseList) {
    for (let start = 0; start + phrase.length <= words.length; start++) {
      // The same words can mean more than one thing ("skip it" is skipping and
      // moving on); the chips on screen decide which.
      const matches = phrase.every(
        (word, index) => words[start + index] === word,
      );
      if (!matches) continue;
      found.add(intent);
      for (let index = 0; index < phrase.length; index++) {
        covered[start + index] = true;
      }
    }
  }
  const left = words.filter(
    (word, index) => !covered[index] && !GLUE.has(word),
  );
  // A longer answer may have one stray word the speech service misheard.
  const allowed = words.length >= 4 ? 1 : 0;
  return found.size && left.length <= allowed ? found : null;
}

// What a chip on screen means.
function intentOfChip(chip: Chip): Intent | null {
  if (chip.action === "end-period") return "move-on";
  const label = normalise(chip.label);
  if (/^(move on|nothing comes to mind|nothing else)\b/.test(label)) {
    return "move-on";
  }
  if (/^(yes)\b/.test(label)) return "yes";
  if (/^(no|not yet)$/.test(label)) return "no";
  if (/^skip\b/.test(label)) return "skip";
  if (/^dont add\b/.test(label)) return "dont-add";
  if (/^ive checked\b/.test(label)) return "continue";
  if (/^i typed my age wrong$/.test(label)) return "fix-age";
  if (/^not sure$/.test(label)) return "not-sure";
  if (/^review\b/.test(label)) return "review";
  if (/^add someone\b/.test(label)) return "add-someone";
  const exact: Record<string, Intent> = {
    female: "female",
    male: "male",
    other: "other",
    mother: "mother",
    father: "father",
    spouse: "spouse",
    son: "son",
    daughter: "daughter",
    "someone else": "someone-else",
  };
  return exact[label] ?? null;
}

// The most specific meaning wins when an answer has several: in "no no, move on",
// moving on beats a plain no, if moving on is one of the choices.
const PRIORITY: Intent[] = [
  "fix-age",
  "dont-add",
  "review",
  "add-someone",
  "continue",
  "skip",
  "not-sure",
  "female",
  "male",
  "other",
  "mother",
  "father",
  "spouse",
  "son",
  "daughter",
  "someone-else",
  "move-on",
  "yes",
  "no",
];

// A spoken answer that means one of the chips on screen counts as tapping it: said
// exactly, misheard slightly ("Mail" for "Male"), or in other words ("no no, move on",
// "my mom", "I'm a man"). Only when one chip clearly fits; anything else goes as a
// normal answer.
export function matchChip(spoken: string, chips: Chip[]): Chip | null {
  const closest = closestChip(spoken, chips);
  if (closest) return closest;
  const meant = intentsOf(spoken);
  if (!meant) return null;
  const choices = chips.map((chip) => ({ chip, intent: intentOfChip(chip) }));
  // A plain "no" when there's no No chip means moving on, where that's offered, and
  // "that's all" when moving on isn't offered means no ("Someone else too?").
  const offered = (wanted: Intent) =>
    choices.some(({ intent }) => intent === wanted);
  if (meant.has("no") && !offered("no")) meant.add("move-on");
  if (meant.has("move-on") && !offered("move-on")) meant.add("no");
  // Where skipping is the only way past ("What should we call you?"), moving on or no
  // means skip, so "no, move on" is never taken as a name.
  if (
    (meant.has("move-on") || meant.has("no")) &&
    !offered("move-on") &&
    !offered("no")
  ) {
    meant.add("skip");
  }
  for (const intent of PRIORITY) {
    if (!meant.has(intent)) continue;
    const fits = choices.filter((choice) => choice.intent === intent);
    if (fits.length === 1) return fits[0].chip;
  }
  return null;
}

// The chip labels, as hints for the speech service about what it may hear.
export const hintsFor = (chips: Chip[]) =>
  chips.map(({ label }) => label).slice(0, MAX_HINTS);
export const MAX_HINTS = 10;
