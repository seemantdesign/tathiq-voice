import "server-only";
import { createInitialState } from "@/flow/engine";
import type { Answer, FlowState } from "@/flow/types";
import type { Usage } from "@/server/ai/provider";
import { logServerError } from "@/server/log";
import { db } from "./client";
import {
  rowsToState,
  stateToRows,
  type FindingRow,
  type MessageRow,
  type SessionRow,
} from "./mapping";

export type LoadedSession = {
  id: string;
  version: number;
  updatedAt: string;
  pendingAnswer: Answer | null;
  state: FlowState;
};

// Each device that has opened a session holds its own key.
export async function sessionIdForKey(keyHash: string): Promise<string | null> {
  const { data, error } = await db()
    .from("session_keys")
    .select("session_id")
    .eq("key_hash", keyHash)
    .maybeSingle<{ session_id: string }>();
  if (error) throw error;
  return data?.session_id ?? null;
}

export async function addSessionKey(sessionId: string, keyHash: string) {
  const { error } = await db()
    .from("session_keys")
    .insert({ session_id: sessionId, key_hash: keyHash });
  if (error) throw error;
}

export async function findSession(keyHash: string): Promise<SessionRow | null> {
  const sessionId = await sessionIdForKey(keyHash);
  if (!sessionId) return null;
  const { data, error } = await db()
    .from("sessions")
    .select("id, flow, pending_answer, version, updated_at, expires_at")
    .eq("id", sessionId)
    // The hourly job deletes these, but an expired session is gone from this moment.
    .gt("expires_at", new Date().toISOString())
    .maybeSingle<SessionRow>();
  if (error) throw error;
  return data;
}

export async function countPeople(sessionId: string): Promise<number> {
  const { count, error } = await db()
    .from("people")
    .select("id", { count: "exact", head: true })
    .eq("session_id", sessionId);
  if (error) throw error;
  return count ?? 0;
}

export async function loadSession(
  keyHash: string,
): Promise<LoadedSession | null> {
  const session = await findSession(keyHash);
  if (!session) return null;
  const inOrder = (table: string, columns: string) =>
    db()
      .from(table)
      .select(columns)
      .eq("session_id", session.id)
      .order("position");
  const [people, findings, messages] = await Promise.all([
    inOrder(
      "people",
      "id, position, relationship, name, age_years, gender, aware_confirmed_at, checked_at",
    ),
    inOrder(
      "findings",
      "id, position, person_id, period_key, condition, when_text, notes, needs_detail, hospital_stay, stay_length, procedure, medication, status, when_unsure, added_by",
    ),
    inOrder("messages", "id, position, body"),
  ]);
  const failed = people.error ?? findings.error ?? messages.error;
  if (failed) throw failed;
  return {
    id: session.id,
    version: session.version,
    updatedAt: session.updated_at,
    pendingAnswer: session.pending_answer,
    state: rowsToState(
      session.flow,
      people.data as unknown as Parameters<typeof rowsToState>[1],
      findings.data as unknown as FindingRow[],
      messages.data as unknown as MessageRow[],
    ),
  };
}

export async function createSession(keyHash: string): Promise<LoadedSession> {
  const state = createInitialState();
  const { flow, messages } = stateToRows(state, { ...state, messages: [] });
  const { data, error } = await db()
    .from("sessions")
    .insert({ flow })
    .select("id, version, updated_at")
    .single<{ id: string; version: number; updated_at: string }>();
  if (error) throw error;
  const { error: messageError } = await db()
    .from("messages")
    .insert(messages.map((row) => ({ ...row, session_id: data.id })));
  const keyError = messageError
    ? null
    : (
        await db()
          .from("session_keys")
          .insert({ session_id: data.id, key_hash: keyHash })
      ).error;
  if (messageError || keyError) {
    // Without its opening question or its key, the session would be unusable.
    await db().from("sessions").delete().eq("id", data.id);
    throw messageError ?? keyError;
  }
  return {
    id: data.id,
    version: data.version,
    updatedAt: data.updated_at,
    pendingAnswer: null,
    state,
  };
}

// Both saves return the new version, or null if another tab has saved since.
export async function savePendingAnswer(
  sessionId: string,
  version: number,
  answer: Answer,
): Promise<number | null> {
  const { data, error } = await db().rpc("save_pending_answer", {
    p_session_id: sessionId,
    p_version: version,
    p_answer: answer,
  });
  if (error) throw error;
  return data as number | null;
}

export async function saveState(
  sessionId: string,
  version: number,
  state: FlowState,
  previous: FlowState,
): Promise<number | null> {
  const { flow, people, findings, messages, removedMessageIds } = stateToRows(
    state,
    previous,
  );
  const { data, error } = await db().rpc("save_chat_state", {
    p_session_id: sessionId,
    p_version: version,
    p_flow: flow,
    p_people: people,
    p_findings: findings,
    p_messages: messages,
    p_removed_message_ids: removedMessageIds,
    p_consent_version: state.consentVersion,
  });
  if (error) throw error;
  return data as number | null;
}

export async function deleteSession(keyHash: string): Promise<void> {
  const sessionId = await sessionIdForKey(keyHash);
  if (!sessionId) return;
  const { error } = await db().from("sessions").delete().eq("id", sessionId);
  if (error) throw error;
}

export type AiCallLog = {
  provider: string;
  model: string;
  context: unknown;
  raw?: string;
  usage?: Usage;
  durationMs: number;
  error?: string;
};

// A log that fails to write must never cost someone their reply.
export async function logAiCall(sessionId: string, call: AiCallLog) {
  const { error } = await db()
    .from("ai_calls")
    .insert({
      session_id: sessionId,
      provider: call.provider,
      model: call.model,
      context: call.context,
      raw_reply: call.raw ?? null,
      input_tokens: call.usage?.inputTokens ?? null,
      output_tokens: call.usage?.outputTokens ?? null,
      duration_ms: call.durationMs,
      error: call.error ?? null,
    });
  if (error) logServerError("logAiCall", error);
}

export async function countAiCalls(sessionId: string, since: Date) {
  const { count, error } = await db()
    .from("ai_calls")
    .select("id", { count: "exact", head: true })
    .eq("session_id", sessionId)
    .gte("created_at", since.toISOString());
  if (error) throw error;
  return count ?? 0;
}
