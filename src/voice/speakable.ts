import { copy } from "@/copy/en";
import type { Message, Person } from "@/flow/types";

// What Tathiq says aloud for a message, or null for things that are only shown, such
// as dividers, saved lines and buttons.
export function spokenText(message: Message): string | null {
  if (message.kind === "tathiq") return message.text;
  // The note, then once only, how to begin: consent is always a tap.
  if (message.kind === "consent") {
    return `${copy.chat.consent.notice} ${copy.voice.tapToAgree}`;
  }
  return null;
}

// Everything Tathiq said after the last message already spoken. On a first look only
// the latest line is read, so coming back never reads out the whole history.
// The last spoken message can leave the thread (such as a skipped person): then too,
// only the latest line is read.
export function unspoken(messages: Message[], spokenUpTo: string | null) {
  const start = messages.findIndex(({ id }) => id === spokenUpTo);
  if (start === -1) return texts(messages).slice(-1);
  return texts(messages.slice(start + 1));
}

const texts = (messages: Message[]) =>
  messages.map(spokenText).filter((text): text is string => text !== null);

// Speech services add sentence punctuation ("Female."), which steps that match exact
// answers wouldn't recognise. Typed answers are left exactly as typed.
export function cleanSpokenTurn(text: string) {
  return text.trim().replace(/[\s.!?,।]+$/u, "");
}

export function sentences(text: string) {
  return (text.match(/[^.!?।]+[.!?।]*/gu) ?? [])
    .map((sentence) => sentence.trim())
    .filter(Boolean);
}

// How a reply is voiced, a part at a time. A very short sentence ("Thanks.", "Now,
// your forties.") voiced alone comes out slow and drawn out, so it's joined to the
// sentence after it, or before it if it's the last.
const MIN_PART_WORDS = 4;
const wordCount = (text: string) => text.split(/\s+/).filter(Boolean).length;

export function speechParts(text: string) {
  const parts: string[] = [];
  let pending = "";
  for (const sentence of sentences(text)) {
    pending = pending ? `${pending} ${sentence}` : sentence;
    if (wordCount(pending) >= MIN_PART_WORDS) {
      parts.push(pending);
      pending = "";
    }
  }
  if (pending) {
    if (parts.length) parts.push(`${parts.pop()} ${pending}`);
    else parts.push(pending);
  }
  return parts;
}

// True when every sentence of the text is one Tathiq said in this conversation. The
// page voices one sentence at a time, so it can start speaking sooner. The server
// voices nothing else, so its key can't be used to read out arbitrary text.
export function isSaidIn(messages: Message[], text: string) {
  const said = new Set(
    messages
      .map(spokenText)
      .filter((line): line is string => line !== null)
      .flatMap(sentences),
  );
  const asked = sentences(text);
  return asked.length > 0 && asked.every((sentence) => said.has(sentence));
}

// Names stay out of text sent to a speech service: a relative becomes "your mother",
// as when a name is skipped, and the person's own name is simply left out.
export function withoutNames(people: Person[], text: string) {
  return people.reduce((spoken, person) => {
    if (!person.name) return spoken;
    if (person.relationship === null) {
      return spoken
        .split(`, ${person.name}`)
        .join("")
        .split(person.name)
        .join(copy.voice.you);
    }
    return spoken
      .split(person.name)
      .join(copy.chat.referTo(null, person.relationship));
  }, text);
}

const DECADES: Record<string, string> = {
  "2": "twenties",
  "3": "thirties",
  "4": "forties",
  "5": "fifties",
  "6": "sixties",
  "7": "seventies",
  "8": "eighties",
  "9": "nineties",
};

// Written so a voice reads it naturally: "your 20s" would be read as "two zeroes",
// and in "It's his health information" the voice runs "It's his" together and the
// "his" is lost, so it's read as "It is his". "Tathiq" is said "ta-thic" (Seemant);
// spelled as written, the voice said it differently each time.
export function readable(text: string) {
  return text
    .replace(
      /\b([2-9])0s\b/g,
      (written, digit: string) => DECADES[digit] ?? written,
    )
    .replace(/\b(It|it)['’]s (his|her|their)\b/g, "$1 is $2")
    .replace(/\bTathiq\b/g, "Ta-thick");
}
