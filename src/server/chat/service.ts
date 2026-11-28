import "server-only";
import { resumeConversation } from "@/flow/engine";
import type { Answer, FlowState } from "@/flow/types";
import type { AiProvider } from "@/server/ai/provider";
import {
  countPeople,
  createSession,
  deleteSession,
  findSession,
  loadSession,
  savePendingAnswer,
  saveState,
} from "@/server/db/sessions";
import { copy } from "@/copy/en";
import { answerStep, needsAi } from "@/flow/engine";
import { settleReview } from "@/flow/review";
import { buildDocument, type DeclarationDocument } from "@/flow/document";
import { logServerError } from "@/server/log";
import { aiCallOverLimit, newSessionOverLimit } from "./limits";
import { runTurn } from "./run-turn";
import {
  clearSessionCookie,
  createSessionCookie,
  readSessionKeyHash,
} from "./session-cookie";

const DAY_MS = 24 * 60 * 60 * 1000;

// Names both the session and its version, so a tab can't write into a different
// declaration that happens to have reached the same version number.
const revisionOf = (sessionId: string, version: number) =>
  `${sessionId}.${version}`;

export type SavedSummary = {
  revision: string;
  people: number;
  daysAgo: number;
};

// "key-not-set": a feature this copy of the app has no key for, such as email links.
export type Problem =
  "conflict" | "no-session" | "failed" | "limit" | "key-not-set";

export type SaveResult =
  { ok: true; revision: string } | { ok: false; problem: Problem };

export type StateResult =
  | { ok: true; state: FlowState; revision: string }
  | { ok: false; problem: Problem };

export type ReplyResult =
  | { ok: true; state: FlowState; revision: string }
  | { ok: false; problem: Problem | "no-reply" };

export type ContinueResult =
  | {
      ok: true;
      state: FlowState;
      revision: string;
      pendingAnswer: Answer | null;
    }
  | { ok: false; problem: Problem };

// Only counts and a date, so nothing about anyone's health reaches a shared screen
// until the person chooses to continue.
export async function getSavedSummary(): Promise<SavedSummary | null> {
  const keyHash = await readSessionKeyHash();
  if (!keyHash) return null;
  const session = await findSession(keyHash);
  if (!session) return null;
  return {
    revision: revisionOf(session.id, session.version),
    people: await countPeople(session.id),
    daysAgo: Math.floor(
      (Date.now() - new Date(session.updated_at).getTime()) / DAY_MS,
    ),
  };
}

// Finds this browser's session, or makes one the first time something needs saving.
async function openSession(revision: string | null) {
  const keyHash = await readSessionKeyHash();
  const session = keyHash ? await loadSession(keyHash) : null;
  if (session) return { session, created: false };
  if (revision !== null) return null;
  if (await newSessionOverLimit()) return "limit" as const;
  return {
    session: await createSession(await createSessionCookie()),
    created: true,
  };
}

export async function saveAnswer(
  answer: Answer,
  revision: string | null,
): Promise<SaveResult> {
  const opened = await openSession(revision);
  if (!opened) return { ok: false, problem: "no-session" };
  if (opened === "limit") return { ok: false, problem: "limit" };
  const { session, created } = opened;
  const current = revisionOf(session.id, session.version);
  // The earlier save worked and only its response was lost, so this isn't a conflict.
  if (answer.id && session.pendingAnswer?.id === answer.id) {
    return { ok: true, revision: current };
  }
  if (!created && current !== revision) {
    return { ok: false, problem: "conflict" };
  }
  // Steps code answers on its own are saved straight away, never as a pending answer.
  // That keeps an under-18's age out of the database even if the tab closes mid-reply.
  if (!needsAi(session.state, answer)) {
    const next = settleReview(session.state, answerStep(session.state, answer));
    const saved = await saveState(
      session.id,
      session.version,
      next,
      session.state,
    );
    return saved === null
      ? { ok: false, problem: "conflict" }
      : { ok: true, revision: revisionOf(session.id, saved) };
  }
  const saved = await savePendingAnswer(session.id, session.version, answer);
  return saved === null
    ? { ok: false, problem: "conflict" }
    : { ok: true, revision: revisionOf(session.id, saved) };
}

export async function getReply(provider: AiProvider): Promise<ReplyResult> {
  const keyHash = await readSessionKeyHash();
  const session = keyHash ? await loadSession(keyHash) : null;
  if (!keyHash || !session) return { ok: false, problem: "no-session" };
  if (!session.pendingAnswer) {
    return {
      ok: true,
      state: session.state,
      revision: revisionOf(session.id, session.version),
    };
  }

  const usesAi = needsAi(session.state, session.pendingAnswer);
  // Nothing reaches an AI provider without agreement to the current notice, whatever
  // the screen did.
  if (usesAi && session.state.consentVersion !== copy.chat.consent.version) {
    return { ok: false, problem: "failed" };
  }
  if (usesAi && (await aiCallOverLimit(session.id))) {
    return { ok: false, problem: "limit" };
  }

  let next: FlowState;
  try {
    next = settleReview(
      session.state,
      await runTurn(session.id, session.state, session.pendingAnswer, provider),
    );
  } catch (error) {
    logServerError("getReply", error);
    return { ok: false, problem: "no-reply" };
  }

  const saved = await saveState(
    session.id,
    session.version,
    next,
    session.state,
  );
  if (saved !== null) {
    return { ok: true, state: next, revision: revisionOf(session.id, saved) };
  }

  // "Try again" can overlap a slow reply. If that one finished, its result is the answer.
  const latest = await loadSession(keyHash);
  return latest && !latest.pendingAnswer
    ? {
        ok: true,
        state: latest.state,
        revision: revisionOf(latest.id, latest.version),
      }
    : { ok: false, problem: "conflict" };
}

export async function continueSession(): Promise<ContinueResult> {
  const keyHash = await readSessionKeyHash();
  const session = keyHash ? await loadSession(keyHash) : null;
  if (!session) return { ok: false, problem: "no-session" };
  const { state, version, pendingAnswer } = session;
  const agreedToCurrent = state.consentVersion === copy.chat.consent.version;
  // An answer given under an older notice waits for the new one to be agreed to first.
  if (pendingAnswer && agreedToCurrent) {
    return {
      ok: true,
      state,
      revision: revisionOf(session.id, version),
      pendingAnswer,
    };
  }
  const resumed = resumeConversation(state);
  const saved = await saveState(session.id, version, resumed, state);
  return saved === null
    ? { ok: false, problem: "conflict" }
    : {
        ok: true,
        state: resumed,
        revision: revisionOf(session.id, saved),
        pendingAnswer: null,
      };
}

export async function changeState(
  revision: string | null,
  change: (state: FlowState) => FlowState,
  // Runs once the session is confirmed, before the change is saved. A problem it
  // returns stops the change, so the screen never claims something that didn't happen.
  beforeSaving?: (sessionId: string) => Promise<Problem | null>,
): Promise<StateResult> {
  const opened = await openSession(revision);
  if (!opened) return { ok: false, problem: "no-session" };
  if (opened === "limit") return { ok: false, problem: "limit" };
  const { session, created } = opened;
  // An existing session is never opened without a revision. That would send its answers
  // to a screen that hasn't been through Welcome back.
  const stale =
    !created && revisionOf(session.id, session.version) !== revision;
  // Saving a change would also clear an answer that's waiting for its reply.
  if (stale || session.pendingAnswer) {
    return { ok: false, problem: "conflict" };
  }
  const blocked = beforeSaving ? await beforeSaving(session.id) : null;
  if (blocked) return { ok: false, problem: blocked };
  // Anyone whose lines changed has to check them again.
  const next = settleReview(session.state, change(session.state));
  const saved = await saveState(
    session.id,
    session.version,
    next,
    session.state,
  );
  return saved === null
    ? { ok: false, problem: "conflict" }
    : { ok: true, state: next, revision: revisionOf(session.id, saved) };
}

// The created declaration for the PDF, from what's saved, not from the screen.
export async function savedDocument(): Promise<DeclarationDocument | null> {
  const keyHash = await readSessionKeyHash();
  const session = keyHash ? await loadSession(keyHash) : null;
  return session ? buildDocument(session.state) : null;
}

// The day the answers are deleted, shown on the declaration screen.
export async function deletionDate(): Promise<Date | null> {
  const keyHash = await readSessionKeyHash();
  const session = keyHash ? await findSession(keyHash) : null;
  return session ? new Date(session.expires_at) : null;
}

// The old session stays until it expires, reachable only by its emailed link.
export async function startNewSession() {
  await clearSessionCookie();
}

export async function deleteMyData() {
  const keyHash = await readSessionKeyHash();
  if (keyHash) await deleteSession(keyHash);
  await clearSessionCookie();
}
