import { createHash } from "node:crypto";
import type { BrowserContext } from "@playwright/test";

process.loadEnvFile(".env.local");

const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY ?? "";

async function select(table: string, query: string) {
  const response = await fetch(`${url}/rest/v1/${table}?${query}`, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
  });
  if (!response.ok)
    throw new Error(`Couldn't read ${table}: ${response.status}`);
  return (await response.json()) as Record<string, unknown>[];
}

// Everything people told us that the database holds for this browser's session, as one
// string to search. Ids and timestamps are left out, as their digits could match an age.
export async function savedSessionText(context: BrowserContext) {
  const cookie = (await context.cookies()).find(
    ({ name }) => name === "tathiq_session",
  );
  if (!cookie) throw new Error("No session cookie");
  const keyHash = createHash("sha256").update(cookie.value).digest("hex");
  const [key] = await select(
    "session_keys",
    `key_hash=eq.${keyHash}&select=session_id`,
  );
  const [session] = await select(
    "sessions",
    `id=eq.${key.session_id}&select=id,flow,pending_answer,consent_at,consent_version`,
  );
  const id = session.id as string;
  const [people, findings, messages, aiCalls] = await Promise.all([
    select("people", `session_id=eq.${id}&select=*`),
    select("findings", `session_id=eq.${id}&select=*`),
    select("messages", `session_id=eq.${id}&select=body`),
    select("ai_calls", `session_id=eq.${id}&select=context,raw_reply`),
  ]);
  const content = {
    flow: session.flow,
    pendingAnswer: session.pending_answer,
    people: people.map(({ relationship, name, age_years, gender }) => ({
      relationship,
      name,
      age_years,
      gender,
    })),
    findings: findings.map(({ condition, when_text, notes }) => ({
      condition,
      when_text,
      notes,
    })),
    messages,
    aiCalls,
  };
  return { session, people, text: JSON.stringify(content) };
}

async function write(
  method: "PATCH" | "DELETE",
  table: string,
  query: string,
  body?: object,
) {
  const response = await fetch(`${url}/rest/v1/${table}?${query}`, {
    method,
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!response.ok)
    throw new Error(`Couldn't change ${table}: ${response.status}`);
}

export async function sessionIdFor(context: BrowserContext) {
  const { session } = await savedSessionText(context);
  return session.id as string;
}

export function updateSession(sessionId: string, fields: object) {
  return write("PATCH", "sessions", `id=eq.${sessionId}`, fields);
}

export function updateLinks(sessionId: string, fields: object) {
  return write("PATCH", "resume_links", `session_id=eq.${sessionId}`, fields);
}

// Test addresses use the reserved .test domain. Removing their links afterwards means
// the real daily reminder never tries to email one.
export function removeTestLinks() {
  return write("DELETE", "resume_links", "email=like.*%40tathiq.test");
}

export async function linksFor(sessionId: string) {
  return select(
    "resume_links",
    `session_id=eq.${sessionId}&select=id,failed_attempts,total_failed_attempts,locked_until,replaced_at&order=created_at.desc`,
  );
}

export async function checkCodeDirectly(linkId: string, codeHash: string) {
  const response = await fetch(`${url}/rest/v1/rpc/check_device_code`, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: `Bearer ${key}`,
      "content-type": "application/json",
    },
    body: JSON.stringify({ p_link_id: linkId, p_code_hash: codeHash }),
  });
  if (!response.ok) throw new Error(`Code check failed: ${response.status}`);
  return (await response.json()) as string;
}
