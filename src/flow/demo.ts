import { copy } from "@/copy/en";
import { openQuestions, type DetailAnswer } from "./review";
import type { Finding, FlowState } from "./types";

// The hands-free demo: what the made-up person does next, worked out from where the
// conversation is. The real app and the real AI do everything else. Reading the state
// each time, rather than replaying a fixed list, keeps it on track when the AI asks a
// follow-up the script didn't expect.

export type DemoView = "chat" | "review" | "declaration";

export type DemoStep =
  // Say one of the demo person's lines: typed, or spoken when the sound is on.
  | { kind: "send"; line: DemoLine }
  // Tap the chip with this label, or say it if it isn't showing.
  | { kind: "chip"; label: string }
  // Tap the chip that ends the period.
  | { kind: "end-period" }
  | { kind: "open-review" }
  | { kind: "answer-detail"; id: string; answer: DetailAnswer }
  | { kind: "check"; personId: string }
  | { kind: "create" }
  | { kind: "finished" };

export const DEMO_LINES = {
  age: "34",
  gender: "Male",
  childhood:
    "Haan, bachpan mein typhoid hua tha, hospital mein paanch din raha tha.",
  // Said in the 30s, about the teens: it's filed under the teens, not the 30s.
  lateMemory:
    "Wait, I forgot. In my teens I broke my arm playing cricket, it was in a plaster for six weeks.",
  rightNow: "I take thyroxine every morning.",
  nothingMore: "Nahi nahi bhai, aur kuch nahi.",
  checkFollowUp: "No, that's all.",
  body: "Paanch foot aath inch, sattar kilo",
  someoneElse: "Nahi bhai",
  moveOn: "Move on",
};

export type DemoLine = keyof typeof DEMO_LINES;

// What the person has said since the current period began.
function saidThisPeriod(state: FlowState) {
  const start = state.messages.findLastIndex(({ kind }) => kind === "divider");
  return state.messages.slice(start + 1).filter(({ kind }) => kind === "user")
    .length;
}

// A rough date or stay they don't know is "not sure"; anything else is already said.
const detailAnswer = (finding: Finding): DetailAnswer =>
  (!finding.when && !finding.whenUnsure) || !finding.hospitalised
    ? "unsure"
    : "complete";

function reviewStep(state: FlowState): DemoStep {
  for (const person of state.people) {
    const [open] = openQuestions(state, person.id);
    if (open) {
      return { kind: "answer-detail", id: open.id, answer: detailAnswer(open) };
    }
    if (!person.checked) return { kind: "check", personId: person.id };
  }
  return state.declaredOn ? { kind: "finished" } : { kind: "create" };
}

function periodStep(state: FlowState): DemoStep {
  const person = state.people[state.currentPerson];
  const last = state.periodIndex === person.periods.length - 1;
  // Childhood, the period before right now (a late memory), and right now get a line.
  const opening =
    state.periodIndex === 0
      ? "childhood"
      : last
        ? "rightNow"
        : state.periodIndex === person.periods.length - 2
          ? "lateMemory"
          : null;
  const said = saidThisPeriod(state);
  if (said === 0) {
    return opening ? { kind: "send", line: opening } : { kind: "end-period" };
  }
  if (said === 1 && opening) return { kind: "send", line: "nothingMore" };
  return { kind: "end-period" };
}

export function nextDemoStep(state: FlowState, view: DemoView): DemoStep {
  if (view === "declaration") return { kind: "finished" };
  if (view === "review") return reviewStep(state);
  switch (state.phase) {
    case "consent":
      return { kind: "chip", label: copy.chat.consent.agree };
    case "age":
      return { kind: "send", line: "age" };
    case "gender":
      return { kind: "send", line: "gender" };
    case "name":
      return { kind: "chip", label: copy.chat.skip };
    case "period":
      return periodStep(state);
    case "check":
      return state.check?.aiAsking
        ? { kind: "send", line: "checkFollowUp" }
        : { kind: "chip", label: copy.chat.no };
    case "body":
      return { kind: "send", line: "body" };
    case "someone-else":
      return { kind: "send", line: "someoneElse" };
    case "done":
      return { kind: "open-review" };
    default:
      // Somewhere the script doesn't go, such as adding another person: it stops.
      return { kind: "finished" };
  }
}
