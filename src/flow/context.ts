import { copy } from "@/copy/en";
import { currentPerson } from "./engine";
import { aiLabels, hideNames } from "./labels";
import type { Finding, FlowState, Period } from "./types";

const RECENT_MESSAGES = 12;

export type TurnContext = {
  family: {
    id: string;
    // Never a name: the AI is only told who someone is to the person filling this in.
    label: string;
    relationship: string;
    ageYears: number;
    gender: string;
    periodKeys: string[];
  }[];
  findings: Finding[];
  // No period once a history has ended. The AI can still record details for anyone, and
  // should set step_complete when it has what it needs.
  current: { personId: string; period: Period | null; followUps: number };
  next:
    | { personId: string; period: Period }
    | "ask-about-someone-else"
    | "ready-to-review";
  recentMessages: { from: "tathiq" | "user"; text: string }[];
  answer: string;
  // The person tapped (or said) "Nothing comes to mind" to move on from this period.
  moveOn: boolean;
  // During the closing check: what Tathiq just asked about, such as "high blood pressure".
  check: { asked: string[] } | null;
};

// Sent in full on every turn. The AI holds no memory of its own, and it never tracks
// who or which period we're on.
export function buildTurnContext(
  state: FlowState,
  answer: string,
  moveOn = false,
): TurnContext {
  const person = currentPerson(state);
  if (!person) throw new Error("AI turn requested before intake finished");
  const nextPeriod = person.periods[state.periodIndex + 1];
  const labels = aiLabels(state.people);
  return {
    family: state.people.map((member) => ({
      id: member.id,
      label: labels.get(member.id) ?? "",
      relationship: member.relationship ?? "self",
      ageYears: member.ageYears,
      gender: member.gender,
      periodKeys: member.periods.map(({ key }) => key),
    })),
    findings: state.findings,
    current: {
      personId: person.id,
      period: person.periods[state.periodIndex] ?? null,
      followUps: state.followUps,
    },
    next: nextPeriod
      ? { personId: person.id, period: nextPeriod }
      : state.phase === "done"
        ? "ready-to-review"
        : "ask-about-someone-else",
    recentMessages: state.messages
      .flatMap((message) =>
        message.kind === "tathiq" || message.kind === "user"
          ? [
              {
                from: message.kind,
                // Earlier messages include the names typed in answers to "What's her
                // name?", so names are swapped for labels throughout.
                text: hideNames(state.people, message.text),
              },
            ]
          : [],
      )
      .slice(-RECENT_MESSAGES),
    // A tapped chip was written by code and may hold a name. Typed answers go as typed.
    answer: state.chips.some(({ label }) => label === answer)
      ? hideNames(state.people, answer)
      : answer,
    moveOn,
    check:
      state.phase === "check" && state.check
        ? {
            asked: state.check.questions[state.check.index].items.map(
              (item) => copy.chat.check.asked[item],
            ),
          }
        : null,
  };
}
