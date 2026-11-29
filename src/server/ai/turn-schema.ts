import { z } from "zod";
import {
  FINDING_STATUSES,
  HOSPITAL_STAYS,
  RELATIONSHIPS,
  RELATIONSHIP_NOT_SAID,
  type AiTurn,
} from "@/flow/types";

const ADD_PERSON = [...RELATIONSHIPS, RELATIONSHIP_NOT_SAID] as const;

const MAX_CHOICES = 4;

// Field names match the structured output described in CLAUDE.md.
export const aiTurnSchema = z.object({
  reply: z.string(),
  new_findings: z.array(
    z.object({
      member_id: z.string(),
      period_key: z.string(),
      condition: z.string().trim().min(1),
      approx_when: z.string(),
      notes: z.string(),
      hospitalised: z.enum(HOSPITAL_STAYS).nullable(),
      hospital_stay_length: z.string().nullable(),
      procedure: z.string().nullable(),
      medication: z.string().nullable(),
      status: z.enum(FINDING_STATUSES).nullable(),
      needs_detail: z.boolean(),
    }),
  ),
  remove_finding_ids: z.array(z.string()),
  step_complete: z.boolean(),
  probing: z.boolean(),
  choices: z.array(z.string()),
  add_person: z.enum(ADD_PERSON).nullable(),
  // Asked of Claude every time (see the JSON schema), but optional here, as other
  // providers and older replies don't have it.
  next_question: z.string().optional(),
});

const nullableString = { type: ["string", "null"] };
// One of a few words, or null. Written as anyOf, as Claude's schema check requires.
const oneOrNull = (values: readonly string[]) => ({
  anyOf: [{ type: "string", enum: [...values] }, { type: "null" }],
});

// Sent to the providers so they return this shape. The Zod schema above still checks it.
export const aiTurnJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "reply",
    "new_findings",
    "remove_finding_ids",
    "step_complete",
    "probing",
    "choices",
    "add_person",
    "next_question",
  ],
  properties: {
    reply: { type: "string" },
    new_findings: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "member_id",
          "period_key",
          "condition",
          "approx_when",
          "notes",
          "hospitalised",
          "hospital_stay_length",
          "procedure",
          "medication",
          "status",
          "needs_detail",
        ],
        properties: {
          member_id: { type: "string" },
          period_key: { type: "string" },
          condition: { type: "string" },
          approx_when: { type: "string" },
          notes: { type: "string" },
          hospitalised: oneOrNull(HOSPITAL_STAYS),
          hospital_stay_length: nullableString,
          procedure: nullableString,
          medication: nullableString,
          status: oneOrNull(FINDING_STATUSES),
          needs_detail: { type: "boolean" },
        },
      },
    },
    remove_finding_ids: { type: "array", items: { type: "string" } },
    step_complete: { type: "boolean" },
    probing: { type: "boolean" },
    choices: { type: "array", items: { type: "string" } },
    add_person: oneOrNull(ADD_PERSON),
    next_question: { type: "string" },
  },
};

// A next question is used only when it's short and asks one thing; otherwise the app
// asks its own question for the next period.
const MAX_NEXT_QUESTION = 300;
function usableNextQuestion(text: string) {
  const question = text.trim();
  const asks = (question.match(/\?/g) ?? []).length;
  return question.length <= MAX_NEXT_QUESTION && asks === 1 ? question : "";
}

export function parseAiTurn(raw: string): AiTurn {
  const turn = aiTurnSchema.parse(JSON.parse(raw));
  const reply = turn.reply.trim();
  // Each of these would look broken on screen, so it's treated as an unusable reply.
  if (!turn.step_complete && !reply)
    throw new Error("Empty reply on an open step");
  if ((turn.step_complete || turn.add_person) && reply.includes("?")) {
    throw new Error("Question in a reply that the app's own question follows");
  }
  return {
    reply,
    removeFindingIds: turn.remove_finding_ids,
    stepComplete: turn.step_complete,
    probing: turn.probing,
    choices: turn.choices.length
      ? turn.choices.slice(0, MAX_CHOICES)
      : undefined,
    ...(turn.add_person ? { addPerson: turn.add_person } : {}),
    ...(turn.step_complete && usableNextQuestion(turn.next_question ?? "")
      ? { nextQuestion: usableNextQuestion(turn.next_question ?? "") }
      : {}),
    newFindings: turn.new_findings.map((finding) => ({
      personId: finding.member_id,
      periodKey: finding.period_key,
      condition: finding.condition,
      when: finding.approx_when,
      notes: finding.notes,
      needsDetail: finding.needs_detail,
      ...(finding.hospitalised === null
        ? {}
        : { hospitalised: finding.hospitalised }),
      ...(finding.hospital_stay_length
        ? { stayLength: finding.hospital_stay_length }
        : {}),
      ...(finding.procedure === null ? {} : { procedure: finding.procedure }),
      ...(finding.medication === null
        ? {}
        : { medication: finding.medication }),
      ...(finding.status === null ? {} : { status: finding.status }),
    })),
  };
}
