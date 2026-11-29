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

// True when the text is one or more consecutive lines Tathiq said in this conversation,
// joined as the page reads them. The server voices nothing else, so its key can't be
// used to read out arbitrary text.
export function isSaidIn(messages: Message[], text: string) {
  const lines = messages
    .map(spokenText)
    .filter((line): line is string => line !== null);
  for (let start = 0; start < lines.length; start++) {
    let joined = "";
    for (const line of lines.slice(start)) {
      joined = joined ? `${joined} ${line}` : line;
      if (joined === text) return true;
      if (joined.length >= text.length) break;
    }
  }
  return false;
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

// Written so a voice reads it naturally: "your 20s" would be read as "two zeroes".
export function readable(text: string) {
  return text.replace(
    /\b([2-9])0s\b/g,
    (written, digit: string) => DECADES[digit] ?? written,
  );
}
