"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as actions from "@/app/start/actions";
import * as reviewActions from "@/app/start/review-actions";
import type { DetailAnswer, FindingDetails } from "@/flow/review";
import { createInitialState } from "@/flow/engine";
import type {
  Answer,
  Finding,
  FlowState,
  GroupBy,
  Message,
} from "@/flow/types";
import type { Problem, SavedSummary, StateResult } from "@/server/chat/service";

export type Pending = {
  answer: Answer;
  attempt: number;
  status: "sending" | "not-sent" | "no-reply";
};

export type ChatProblem =
  | "conflict"
  | "gone"
  | "cookies-blocked"
  | "limit"
  | "not-saved"
  // From the footer's "Delete my data":
  | "nothing-saved"
  | "check-failed";

function toChatProblem(problem: Problem): ChatProblem {
  if (problem === "conflict" || problem === "limit") return problem;
  return problem === "no-session" ? "gone" : "not-saved";
}

// Messages shown on this page only, never saved, after the message with this id.
export type UnsavedMessages = { afterId: string; messages: Message[] };

// Some answers are deliberately not saved: an under-18's age, and everything said about
// a person who was skipped. They stay on this page so the conversation still makes sense,
// and are gone after a reload, where a divider explains the gap.
function unsavedOnScreen(
  before: FlowState,
  after: FlowState,
  answer: Answer,
): UnsavedMessages | null {
  const typed: Message = {
    id: `unsaved-${crypto.randomUUID()}`,
    kind: "user",
    text: answer.text,
  };
  if (before.phase === "age" && after.phase === "minor") {
    const afterId = before.messages.at(-1)?.id;
    return afterId ? { afterId, messages: [typed] } : null;
  }
  if (before.phase === "aware-check" && after.phase === "someone-else") {
    const remaining = new Set(after.messages.map(({ id }) => id));
    const start = before.messages.findIndex(({ id }) => !remaining.has(id));
    const afterId = before.messages[start - 1]?.id;
    if (start === -1 || !afterId) return null;
    return {
      afterId,
      messages: [...before.messages.slice(start), typed],
    };
  }
  return null;
}

export function useChat(
  saved: SavedSummary | null,
  onTurnFinished: () => void,
) {
  const [state, setState] = useState<FlowState>(createInitialState);
  const [gate, setGate] = useState<SavedSummary | null>(saved);
  const [gateBusy, setGateBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);
  const [problem, setProblem] = useState<ChatProblem | null>(null);
  const [restarts, setRestarts] = useState(0);
  const [unsaved, setUnsaved] = useState<UnsavedMessages[]>([]);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const latestRequest = useRef(0);
  const revision = useRef<string | null>(saved?.revision ?? null);
  // One at a time, so each save uses the revision the one before it produced.
  const changeQueue = useRef<Promise<unknown>>(Promise.resolve());

  const fetchReply = useCallback(
    async (answer: Answer, attempt: number, firstSave = false) => {
      // A network failure here still means the answer is saved, since that came first.
      const result = await actions
        .getReply()
        .catch(() => ({ ok: false as const, problem: "no-reply" as const }));
      if (attempt !== latestRequest.current) return;
      if (result.ok) {
        revision.current = result.revision;
        const kept = unsavedOnScreen(stateRef.current, result.state, answer);
        if (kept) setUnsaved((list) => [...list, kept]);
        setState(result.state);
        setPending(null);
        setProblem(null);
        onTurnFinished();
      } else if (result.problem === "no-reply" || result.problem === "failed") {
        setPending({ answer, attempt, status: "no-reply" });
      } else {
        setPending({ answer, attempt, status: "not-sent" });
        // The session was only just made. If it's already missing, the cookie didn't stick.
        setProblem(
          result.problem === "no-session" && firstSave
            ? "cookies-blocked"
            : toChatProblem(result.problem),
        );
      }
    },
    [onTurnFinished],
  );

  const run = useCallback(
    async (answer: Answer) => {
      const attempt = ++latestRequest.current;
      setPending({ answer, attempt, status: "sending" });
      try {
        // Saved first, and in its own request, so the cookie and the answer are safe
        // even if the tab closes while Tathiq is thinking.
        await changeQueue.current;
        const firstSave = revision.current === null;
        const result = await actions.saveAnswer(answer, revision.current);
        if (attempt !== latestRequest.current) return;
        if (!result.ok) {
          setPending({ answer, attempt, status: "not-sent" });
          if (result.problem !== "failed") {
            setProblem(toChatProblem(result.problem));
          }
          return;
        }
        revision.current = result.revision;
        await fetchReply(answer, attempt, firstSave);
      } catch {
        if (attempt === latestRequest.current) {
          setPending({ answer, attempt, status: "not-sent" });
        }
      }
    },
    [fetchReply],
  );

  // Returns whether it was accepted, so the composer only clears text that was really sent.
  const send = useCallback(
    (answer: Answer) => {
      const blocked = pending || problem === "conflict" || problem === "gone";
      if (blocked) return false;
      void run({ ...answer, id: crypto.randomUUID() });
      return true;
    },
    [pending, problem, run],
  );

  const retry = useCallback(() => {
    if (!pending) return;
    if (pending.status === "not-sent") {
      void run(pending.answer);
      return;
    }
    // The answer is already saved, so only the reply needs asking for again.
    const attempt = ++latestRequest.current;
    setPending({ answer: pending.answer, attempt, status: "sending" });
    void fetchReply(pending.answer, attempt);
  }, [fetchReply, pending, run]);

  // A message that couldn't be sent goes as soon as the connection is back.
  useEffect(() => {
    if (pending?.status !== "not-sent") return;
    window.addEventListener("online", retry);
    return () => window.removeEventListener("online", retry);
  }, [pending, retry]);

  const clearLocally = useCallback(() => {
    latestRequest.current += 1;
    revision.current = null;
    setGate(null);
    setPending(null);
    setProblem(null);
    setState(createInitialState());
    setUnsaved([]);
    setRestarts((count) => count + 1);
  }, []);

  // Returns whether it worked, so a failed delete never looks like a successful one.
  const startNew = useCallback(async () => {
    setGateBusy(true);
    const result = await actions.startNewSession().catch(() => ({ ok: false }));
    setGateBusy(false);
    if (result.ok) clearLocally();
    else setProblem("not-saved");
    return result.ok;
  }, [clearLocally]);

  const deleteData = useCallback(async () => {
    setGateBusy(true);
    const result = await actions.deleteMyData().catch(() => ({ ok: false }));
    setGateBusy(false);
    if (result.ok) clearLocally();
    else setProblem("not-saved");
    return result.ok;
  }, [clearLocally]);

  const continueSaved = useCallback(async () => {
    setGateBusy(true);
    const result = await actions
      .continueSession()
      .catch(() => ({ ok: false as const, problem: "failed" as const }));
    setGateBusy(false);
    if (!result.ok) {
      if (result.problem === "no-session") clearLocally();
      else setProblem(toChatProblem(result.problem));
      return;
    }
    revision.current = result.revision;
    setState(result.state);
    setGate(null);
    if (result.pendingAnswer) {
      // They left while Tathiq was thinking. The reply is made again from saved state.
      const attempt = ++latestRequest.current;
      setPending({
        answer: result.pendingAnswer,
        attempt,
        status: "sending",
      });
      void fetchReply(result.pendingAnswer, attempt);
    } else {
      onTurnFinished();
    }
  }, [clearLocally, fetchReply, onTurnFinished]);

  const queueChange = useCallback(
    (
      change: (current: string | null) => Promise<StateResult>,
      // The email dialog shows its own errors, so it doesn't need the banner too.
      { quiet = false }: { quiet?: boolean } = {},
    ) => {
      const finished = changeQueue.current.then(async () => {
        const result = await change(revision.current).catch(() => ({
          ok: false as const,
          problem: "failed" as const,
        }));
        if (result.ok) {
          revision.current = result.revision;
          setState(result.state);
          setProblem(null);
          return { ok: true as const };
        }
        if (!quiet || result.problem === "conflict") {
          setProblem(toChatProblem(result.problem));
        }
        return { ok: false as const, problem: result.problem };
      });
      changeQueue.current = finished;
      return finished;
    },
    [],
  );

  const succeeded = (change: Promise<{ ok: boolean }>) =>
    change.then(({ ok }) => ok);

  const panel = {
    edit: (id: string, edit: Parameters<typeof actions.editFinding>[2]) =>
      succeeded(
        queueChange((current) =>
          actions.editFinding(current as string, id, edit),
        ),
      ),
    remove: (finding: Finding) =>
      succeeded(
        queueChange((current) =>
          actions.removeFinding(current as string, finding.id),
        ),
      ),
    restore: (finding: Finding, index: number) =>
      succeeded(
        queueChange((current) =>
          actions.restoreFinding(current as string, finding, index),
        ),
      ),
    sendLink: (email: string) =>
      queueChange((current) => actions.sendResumeLink(current, email), {
        quiet: true,
      }),
  };

  // Each saves straight away, like a chat answer, and says whether it worked.
  const saveReview = (change: (current: string) => Promise<StateResult>) =>
    succeeded(queueChange((current) => change(current as string)));
  const review = {
    revise: (id: string, details: FindingDetails) =>
      saveReview((current) =>
        reviewActions.reviseFinding(current, id, details),
      ),
    add: (personId: string, periodKey: string, details: FindingDetails) =>
      saveReview((current) =>
        reviewActions.addFinding(current, personId, periodKey, details),
      ),
    answer: (id: string, answer: DetailAnswer) =>
      saveReview((current) => reviewActions.answerDetail(current, id, answer)),
    check: (personId: string) =>
      saveReview((current) => reviewActions.checkPerson(current, personId)),
    name: (personId: string, name: string) =>
      saveReview((current) => reviewActions.setName(current, personId, name)),
    groupBy: (groupBy: GroupBy) =>
      saveReview((current) => reviewActions.setGroupBy(current, groupBy)),
    create: () =>
      saveReview((current) => reviewActions.createDeclaration(current)),
  };

  return {
    state,
    unsaved,
    gate,
    gateBusy,
    pending,
    problem,
    clearProblem: () => setProblem(null),
    restarts,
    send,
    retry,
    startNew,
    deleteData,
    continueSaved,
    panel,
    review,
  };
}
