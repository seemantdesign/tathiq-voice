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
export function unspoken(messages: Message[], spokenUpTo: string | null) {
  if (spokenUpTo === null) return texts(messages).slice(-1);
  const start = messages.findIndex(({ id }) => id === spokenUpTo);
  // The last spoken message left the thread (such as a skipped person): read nothing old.
  return start === -1 ? [] : texts(messages.slice(start + 1));
}

const texts = (messages: Message[]) =>
  messages.map(spokenText).filter((text): text is string => text !== null);
