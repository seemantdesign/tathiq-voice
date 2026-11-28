import "server-only";
import { randomUUID } from "node:crypto";
import { createInitialState } from "@/flow/engine";
import type { Answer, FlowState } from "@/flow/types";
import {
  rowsToState,
  stateToRows,
  type FindingRow,
  type MessageRow,
  type PersonRow,
  type SessionRow,
} from "./mapping";
import type { AiCallLog, LoadedSession } from "./sessions-supabase";

// The same rules as the Supabase functions, kept in this server's memory, so the app
// runs with no database. Rows go through the same mapping, so a saved chat comes back
// exactly as it would from Supabase.

const RETENTION_MS = 30 * 24 * 60 * 60 * 1000;

type StoredPerson = Omit<PersonRow, "aware_confirmed" | "checked"> & {
  aware_confirmed_at: string | null;
  checked_at: string | null;
};

type StoredSession = SessionRow & {
  people: Map<string, StoredPerson>;
  findings: FindingRow[];
  messages: Map<string, MessageRow>;
  aiCalls: { at: number; failed: boolean }[];
};

type Memory = {
  sessions: Map<string, StoredSession>;
  keys: Map<string, string>;
  rateEvents: { networkHash: string; kind: string; at: number }[];
};

// Kept on globalThis: Next.js can load this file more than once, and every copy must
// see the same sessions.
const memory: Memory = ((
  globalThis as { tathiqMemory?: Memory }
).tathiqMemory ??= { sessions: new Map(), keys: new Map(), rateEvents: [] });

const now = () => new Date().toISOString();

function live(sessionId: string | undefined) {
  const session = sessionId ? memory.sessions.get(sessionId) : undefined;
  if (!session) return null;
  if (new Date(session.expires_at) <= new Date()) {
    memory.sessions.delete(session.id);
    return null;
  }
  return session;
}

export async function sessionIdForKey(keyHash: string) {
  return memory.keys.get(keyHash) ?? null;
}

export async function addSessionKey(sessionId: string, keyHash: string) {
  memory.keys.set(keyHash, sessionId);
}

export async function findSession(keyHash: string): Promise<SessionRow | null> {
  const session = live(memory.keys.get(keyHash));
  if (!session) return null;
  const { id, flow, pending_answer, version, updated_at, expires_at } = session;
  return { id, flow, pending_answer, version, updated_at, expires_at };
}

export async function countPeople(sessionId: string) {
  return live(sessionId)?.people.size ?? 0;
}

const byPosition = <T extends { position: number }>(rows: Iterable<T>) =>
  [...rows].sort((a, b) => a.position - b.position);

export async function loadSession(
  keyHash: string,
): Promise<LoadedSession | null> {
  const session = live(memory.keys.get(keyHash));
  if (!session) return null;
  return {
    id: session.id,
    version: session.version,
    updatedAt: session.updated_at,
    pendingAnswer: session.pending_answer,
    // Copied, so a later change on the page can never edit what's stored.
    state: structuredClone(
      rowsToState(
        session.flow,
        byPosition(session.people.values()),
        byPosition(session.findings),
        byPosition(session.messages.values()),
      ),
    ),
  };
}

export async function createSession(keyHash: string): Promise<LoadedSession> {
  const state = createInitialState();
  const { flow, messages } = stateToRows(state, { ...state, messages: [] });
  const created = now();
  const session: StoredSession = {
    id: randomUUID(),
    flow,
    pending_answer: null,
    version: 1,
    updated_at: created,
    expires_at: new Date(Date.now() + RETENTION_MS).toISOString(),
    people: new Map(),
    findings: [],
    messages: new Map(messages.map((row) => [row.id, row])),
    aiCalls: [],
  };
  memory.sessions.set(session.id, session);
  memory.keys.set(keyHash, session.id);
  return {
    id: session.id,
    version: session.version,
    updatedAt: created,
    pendingAnswer: null,
    state,
  };
}

// Like the database, a save only lands on the version it was based on.
function bump(sessionId: string, version: number) {
  const session = live(sessionId);
  if (!session || session.version !== version) return null;
  session.version += 1;
  session.updated_at = now();
  return session;
}

export async function savePendingAnswer(
  sessionId: string,
  version: number,
  answer: Answer,
) {
  const session = bump(sessionId, version);
  if (!session) return null;
  session.pending_answer = structuredClone(answer);
  return session.version;
}

export async function saveState(
  sessionId: string,
  version: number,
  state: FlowState,
  previous: FlowState,
) {
  const session = bump(sessionId, version);
  if (!session) return null;
  const rows = structuredClone(stateToRows(state, previous));
  session.flow = rows.flow;
  session.pending_answer = null;
  for (const person of rows.people) {
    const existing = session.people.get(person.id);
    const { aware_confirmed, checked, ...stored } = person;
    session.people.set(person.id, {
      // As in the database: once saved, only the name and "checked" change.
      ...(existing ?? {
        ...stored,
        aware_confirmed_at: aware_confirmed ? now() : null,
      }),
      name: person.name,
      checked_at: checked ? (existing?.checked_at ?? now()) : null,
    } as StoredPerson);
  }
  session.findings = rows.findings;
  for (const id of rows.removedMessageIds) session.messages.delete(id);
  for (const message of rows.messages) {
    if (!session.messages.has(message.id)) {
      session.messages.set(message.id, message);
    }
  }
  return session.version;
}

export async function deleteSession(keyHash: string) {
  const sessionId = memory.keys.get(keyHash);
  if (!sessionId) return;
  memory.sessions.delete(sessionId);
  for (const [key, id] of memory.keys) {
    if (id === sessionId) memory.keys.delete(key);
  }
}

// Only the time and outcome are kept, never what was said: with no database there's
// nowhere to read a full log back. Failed calls count toward the limit, as in Supabase.
export async function logAiCall(sessionId: string, call: AiCallLog) {
  live(sessionId)?.aiCalls.push({
    at: Date.now(),
    failed: Boolean(call.error),
  });
}

export async function countAiCalls(sessionId: string, since: Date) {
  const calls = live(sessionId)?.aiCalls ?? [];
  return calls.filter(({ at }) => at >= since.getTime()).length;
}

export async function recordRateEvent(
  networkHash: string,
  kind: string,
  since: Date,
) {
  const cutoff = since.getTime();
  memory.rateEvents = memory.rateEvents.filter(({ at }) => at >= cutoff);
  memory.rateEvents.push({ networkHash, kind, at: Date.now() });
  return memory.rateEvents.filter(
    (event) => event.networkHash === networkHash && event.kind === kind,
  ).length;
}
