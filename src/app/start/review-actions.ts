"use server";

import { z } from "zod";
import {
  addFinding as applyAdd,
  answerDetail as applyAnswer,
  checkPerson as applyCheck,
  createDeclaration as applyCreate,
  reviseFinding as applyRevise,
  setGroupBy as applyGroupBy,
  setName as applyName,
} from "@/flow/review";
import {
  FINDING_STATUSES,
  HOSPITAL_STAYS,
  MAX_DETAIL_LENGTH,
  type FlowState,
} from "@/flow/types";
import * as chat from "@/server/chat/service";
import { logServerError } from "@/server/log";

// The review screen saves every change straight away, the same way as chat answers.

const MAX_NAME = 80;

const revision = z.string().min(1).max(100);
const id = z.string().min(1).max(40);
const optionalText = z.string().trim().max(MAX_DETAIL_LENGTH).optional();
const detailsSchema = z.object({
  condition: z.string().trim().min(1).max(MAX_DETAIL_LENGTH),
  when: z.string().trim().max(MAX_DETAIL_LENGTH),
  status: z.enum(FINDING_STATUSES).optional(),
  hospitalised: z.enum(HOSPITAL_STAYS).optional(),
  stayLength: optionalText,
  procedure: optionalText,
  medication: optionalText,
  notes: z.string().trim().max(MAX_DETAIL_LENGTH),
});

function mustChange(before: FlowState, after: FlowState) {
  if (after === before) throw new Error("Review change refused");
  return after;
}

async function change(
  currentRevision: unknown,
  apply: Parameters<typeof chat.changeState>[1],
) {
  try {
    return await chat.changeState(revision.parse(currentRevision), apply);
  } catch (error) {
    logServerError("review action", error);
    return { ok: false as const, problem: "failed" as const };
  }
}

export async function reviseFinding(
  currentRevision: string,
  findingId: string,
  details: unknown,
) {
  const parsed = detailsSchema.safeParse(details);
  if (!parsed.success)
    return { ok: false as const, problem: "failed" as const };
  return change(currentRevision, (state) =>
    applyRevise(
      state,
      id.parse(findingId),
      parsed.data,
      new Date().getFullYear(),
    ),
  );
}

export async function addFinding(
  currentRevision: string,
  personId: string,
  periodKey: string,
  details: unknown,
) {
  const parsed = detailsSchema.safeParse(details);
  if (!parsed.success)
    return { ok: false as const, problem: "failed" as const };
  return change(currentRevision, (state) =>
    applyAdd(state, id.parse(personId), id.parse(periodKey), parsed.data),
  );
}

// Input is checked inside the change, so anything malformed is logged and reported.
export async function answerDetail(
  currentRevision: string,
  findingId: string,
  answer: unknown,
) {
  return change(currentRevision, (state) =>
    applyAnswer(
      state,
      id.parse(findingId),
      z.enum(["no", "unsure", "complete"]).parse(answer),
    ),
  );
}

// Refused while questions are open, which the screen should never allow. Saying so
// means the screen never claims a check that didn't happen.
export async function checkPerson(currentRevision: string, personId: string) {
  return change(currentRevision, (state) =>
    mustChange(state, applyCheck(state, id.parse(personId))),
  );
}

export async function setName(
  currentRevision: string,
  personId: string,
  name: unknown,
) {
  return change(currentRevision, (state) =>
    applyName(
      state,
      id.parse(personId),
      z.string().trim().min(1).max(MAX_NAME).parse(name),
    ),
  );
}

export async function setGroupBy(currentRevision: string, groupBy: unknown) {
  return change(currentRevision, (state) =>
    applyGroupBy(state, z.enum(["period", "type"]).parse(groupBy)),
  );
}

// Refused unless everyone is checked.
export async function createDeclaration(currentRevision: string) {
  return change(currentRevision, (state) =>
    mustChange(state, applyCreate(state, new Date())),
  );
}

export async function deletionDate() {
  try {
    const date = await chat.deletionDate();
    return date ? date.toISOString() : null;
  } catch (error) {
    logServerError("deletion date", error);
    return null;
  }
}
