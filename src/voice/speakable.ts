import { copy } from "@/copy/en";
import type { Message } from "@/flow/types";

// What Tathiq says aloud for a message, or null for things that are only shown, such
// as dividers, saved lines and buttons.
export function spokenText(message: Message): string | null {
  if (message.kind === "tathiq") return message.text;
  if (message.kind === "consent") return copy.chat.consent.notice;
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
