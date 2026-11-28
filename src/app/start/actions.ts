"use server";

import { z } from "zod";
import {
  editFinding as applyEdit,
  recordLinkSent as applyLinkSent,
  removeFinding as applyRemove,
  restoreFinding as applyRestore,
} from "@/flow/engine";
import {
  FINDING_STATUSES,
  HOSPITAL_STAYS,
  MAX_ANSWER_LENGTH,
  MAX_DETAIL_LENGTH,
} from "@/flow/types";
import { selectProvider } from "@/server/ai/select-provider";
import * as chat from "@/server/chat/service";
import { emailNewLink, linkLimitReached, siteUrl } from "@/server/resume/links";
import { emailLinksAvailable } from "@/server/keyless";
import { logServerError } from "@/server/log";

const revision = z.string().min(1).max(100);
const answerSchema = z.object({
  text: z.string().trim().min(1).max(MAX_ANSWER_LENGTH),
  action: z.enum(["answer", "end-period", "add-person"]).optional(),
  id: z.uuid().optional(),
});
const editSchema = z.object({
  condition: z.string().trim().min(1).max(MAX_DETAIL_LENGTH),
  when: z.string().trim().max(MAX_DETAIL_LENGTH),
  notes: z.string().trim().max(MAX_DETAIL_LENGTH),
});
// A removed line, sent back by Undo exactly as it was.
const findingSchema = editSchema.extend({
  id: z.string().regex(/^f\d{1,6}$/),
  personId: z.string().max(40),
  periodKey: z.string().max(40),
  needsDetail: z.boolean(),
  hospitalised: z.enum(HOSPITAL_STAYS).optional(),
  stayLength: z.string().max(MAX_DETAIL_LENGTH).optional(),
  procedure: z.string().max(MAX_DETAIL_LENGTH).optional(),
  medication: z.string().max(MAX_DETAIL_LENGTH).optional(),
  status: z.enum(FINDING_STATUSES).optional(),
  whenUnsure: z.boolean().optional(),
  addedBy: z.literal("person").optional(),
});

// A save that throws is reported as a failure, so a person is never shown a reply to an
// answer that wasn't saved.
async function safely<T>(
  work: () => Promise<T>,
): Promise<T | { ok: false; problem: "failed" }> {
  try {
    return await work();
  } catch (error) {
    logServerError("chat action", error);
    return { ok: false, problem: "failed" };
  }
}

export async function saveAnswer(
  input: unknown,
  currentRevision: string | null,
) {
  return safely(() =>
    chat.saveAnswer(
      answerSchema.parse(input),
      revision.nullable().parse(currentRevision),
    ),
  );
}

export async function getReply() {
  return safely(() => chat.getReply(selectProvider()));
}

export async function continueSession() {
  return safely(() => chat.continueSession());
}

export async function editFinding(
  currentRevision: string,
  id: string,
  edit: unknown,
) {
  return safely(async () => {
    const parsed = editSchema.parse(edit);
    return chat.changeState(revision.parse(currentRevision), (state) =>
      applyEdit(state, z.string().parse(id), parsed, new Date().getFullYear()),
    );
  });
}

export async function removeFinding(currentRevision: string, id: string) {
  return safely(() =>
    chat.changeState(revision.parse(currentRevision), (state) =>
      applyRemove(state, z.string().parse(id)),
    ),
  );
}

export async function restoreFinding(
  currentRevision: string,
  finding: unknown,
  index: number,
) {
  return safely(async () => {
    const parsed = findingSchema.parse(finding);
    const position = z.number().int().nonnegative().parse(index);
    return chat.changeState(revision.parse(currentRevision), (state) =>
      applyRestore(state, parsed, position),
    );
  });
}

// The chat only says a link was sent once the email has really gone.
export async function sendResumeLink(
  currentRevision: string | null,
  email: string,
) {
  // Checked first, so nothing is saved for a link that can't be sent.
  if (!emailLinksAvailable()) {
    return { ok: false as const, problem: "key-not-set" as const };
  }
  return safely(async () => {
    const address = z.email().max(254).parse(email.trim());
    const baseUrl = await siteUrl();
    return chat.changeState(
      revision.nullable().parse(currentRevision),
      (state) => applyLinkSent(state, address),
      async (sessionId) => {
        if (await linkLimitReached(sessionId)) return "limit";
        return emailNewLink(sessionId, address, baseUrl, "link");
      },
    );
  });
}

export async function startNewSession() {
  return safely(async () => {
    await chat.startNewSession();
    return { ok: true as const };
  });
}

export async function deleteMyData() {
  return safely(async () => {
    await chat.deleteMyData();
    return { ok: true as const };
  });
}
