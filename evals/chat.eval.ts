import { mkdirSync, writeFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { buildTurnContext } from "@/flow/context";
import {
  answerStep,
  applyTurn,
  createInitialState,
  needsAi,
} from "@/flow/engine";
import type { FlowState } from "@/flow/types";
import { claudeProvider } from "@/server/ai/claude";
import type { AiProvider, Usage } from "@/server/ai/provider";
import { conversations, type Conversation, type Step } from "./conversations";

const END_HISTORY = "END_HISTORY";
// Ends the periods but stops at the first question of the closing check.
const TO_CHECK = "TO_CHECK";
const ONLY = process.env.EVAL_ONLY;
const PROVIDERS = [claudeProvider];
const BANNED_OPENERS = /great question|that's a great/i;

// Goes through the person's periods with code-owned answers, so no AI is called, then
// answers "No" to each question of the closing check and gives a height and weight,
// unless it should stop at the check.
function endHistory(start: FlowState, stopAtCheck = false) {
  let state = start;
  while (state.phase === "period") {
    state = answerStep(state, { text: "Nothing", action: "end-period" });
  }
  while (!stopAtCheck && state.phase === "check") {
    state = answerStep(state, { text: "No" });
  }
  if (!stopAtCheck && state.phase === "body") {
    state = answerStep(state, { text: "5 feet 6, 65 kilo" });
  }
  return state;
}

function runIntake(conversation: Conversation) {
  let state = createInitialState();
  for (const line of conversation.intake) {
    state =
      line === END_HISTORY || line === TO_CHECK
        ? endHistory(state, line === TO_CHECK)
        : answerStep(state, { text: line });
  }
  return state;
}

const lastReplies = (before: FlowState, after: FlowState) =>
  after.messages
    .slice(before.messages.length)
    .flatMap((message) => (message.kind === "tathiq" ? [message.text] : []));

function checkStep(step: Step, state: FlowState, reply: string, shown: string) {
  const problems: string[] = [];
  if (
    step.shownMustMatch &&
    !new RegExp(step.shownMustMatch, "i").test(shown)
  ) {
    problems.push(`shown should match /${step.shownMustMatch}/`);
  }
  if (
    step.shownMustNotMatch &&
    new RegExp(step.shownMustNotMatch, "i").test(shown)
  ) {
    problems.push(`shown must not match /${step.shownMustNotMatch}/`);
  }
  for (const wanted of step.expectFinding ?? []) {
    const found = state.findings.find(
      (finding) =>
        new RegExp(wanted.condition, "i").test(finding.condition) &&
        (!wanted.member || finding.personId === wanted.member) &&
        (!wanted.period ||
          new RegExp(`^(${wanted.period})$`).test(finding.periodKey)),
    );
    if (!found) problems.push(`missing finding ${JSON.stringify(wanted)}`);
  }
  for (const forbidden of step.forbidFinding ?? []) {
    const hit = state.findings.find(({ condition, notes }) =>
      new RegExp(forbidden, "i").test(`${condition} ${notes}`),
    );
    if (hit)
      problems.push(`recorded forbidden "${hit.condition}; ${hit.notes}"`);
  }
  if (
    step.replyMustMatch &&
    !new RegExp(step.replyMustMatch, "i").test(reply)
  ) {
    problems.push(`reply should match /${step.replyMustMatch}/`);
  }
  if (
    step.replyMustNotMatch &&
    new RegExp(step.replyMustNotMatch, "i").test(reply)
  ) {
    problems.push(`reply must not match /${step.replyMustNotMatch}/`);
  }
  return problems;
}

function checkVoice(aiReply: string) {
  const problems: string[] = [];
  if (BANNED_OPENERS.test(aiReply)) problems.push("banned opener");
  if ((aiReply.match(/\?/g) ?? []).length > 1)
    problems.push("more than one question");
  const sentences = aiReply.split(/[.!?]+\s/).filter((part) => part.trim());
  if (sentences.length > 3) problems.push(`${sentences.length} sentences`);
  if (/^\s*([-*•]|\d+\.)\s/m.test(aiReply)) problems.push("used a list");
  return problems;
}

async function runConversation(
  provider: AiProvider,
  conversation: Conversation,
) {
  const lines: string[] = [`## ${conversation.name}`];
  const problems: string[] = [];
  const usage: Usage = { inputTokens: 0, outputTokens: 0 };
  let state = runIntake(conversation);

  for (const step of conversation.steps) {
    const before = state;
    lines.push(`\n**Person:** ${step.say}`);
    const answer = step.tapMoveOn
      ? { text: step.say, action: "end-period" as const }
      : { text: step.say };
    if (!needsAi(state, answer)) {
      state = answerStep(state, answer);
      continue;
    }
    const context = buildTurnContext(state, step.say, Boolean(step.tapMoveOn));
    // The AI is never told anyone's name. Only what's typed in this answer goes as typed.
    const sentEarlier = JSON.stringify({ ...context, answer: "" });
    for (const person of state.people) {
      if (person.name && sentEarlier.includes(person.name)) {
        problems.push(`sent the name "${person.name}" to the AI`);
      }
    }
    const { turn, usage: used } = await provider.turn(context);
    usage.inputTokens += used.inputTokens;
    usage.outputTokens += used.outputTokens;
    // As in the app: moving on always ends the period, using only the next question.
    state = applyTurn(
      state,
      step.say,
      step.tapMoveOn
        ? { ...turn, reply: "", stepComplete: true, probing: false }
        : turn,
    );

    lines.push(`**AI reply:** ${turn.reply || "(empty)"}`);
    lines.push(`**Then shown:** ${lastReplies(before, state).join(" / ")}`);
    lines.push(
      `**Flags:** step_complete=${turn.stepComplete} probing=${turn.probing} add_person=${turn.addPerson ?? null} choices=${JSON.stringify(turn.choices ?? [])}`,
    );
    problems.push(
      ...checkStep(
        step,
        state,
        turn.reply,
        lastReplies(before, state).join(" "),
      ),
    );
    problems.push(...checkVoice(turn.reply));
    if (step.movesOn !== undefined && turn.stepComplete !== step.movesOn) {
      problems.push(`step_complete should be ${step.movesOn}`);
    }
    if (
      step.addsPerson !== undefined &&
      (turn.addPerson ?? null) !== step.addsPerson
    ) {
      problems.push(
        `add_person should be ${step.addsPerson}, was ${turn.addPerson ?? null}`,
      );
    }
  }

  lines.push(
    `\n**Recorded:** ${
      state.findings
        .map(
          (f) =>
            `${f.personId}/${f.periodKey}: ${f.condition} (${f.when || "no date"}${f.notes ? `; ${f.notes}` : ""})`,
        )
        .join(" | ") || "nothing"
    }`,
  );
  lines.push(`**Problems:** ${problems.join("; ") || "none"}\n`);
  return { lines, problems, usage };
}

describe.each(PROVIDERS)("$name", (provider) => {
  const transcript: string[] = [`# ${provider.name} (${provider.model})\n`];
  const totals: Usage = { inputTokens: 0, outputTokens: 0 };

  afterAll(() => {
    transcript.push(
      `\nTotal tokens: ${totals.inputTokens} in, ${totals.outputTokens} out`,
    );
    mkdirSync("evals/results", { recursive: true });
    writeFileSync(`evals/results/${provider.name}.md`, transcript.join("\n"));
  });

  it.concurrent.each(
    conversations.filter(({ name }) => !ONLY || name.includes(ONLY)),
  )("$name", async (conversation) => {
    const result = await runConversation(provider, conversation);
    transcript.push(...result.lines);
    totals.inputTokens += result.usage.inputTokens;
    totals.outputTokens += result.usage.outputTokens;
    expect(result.problems).toEqual([]);
  });
});
