import "server-only";
import { db } from "./client";

export type LinkRow = {
  id: string;
  session_id: string;
  email: string;
  expires_at: string;
  replaced_at: string | null;
};

export async function sessionExpiry(sessionId: string): Promise<Date> {
  const { data, error } = await db()
    .from("sessions")
    .select("expires_at")
    .eq("id", sessionId)
    .single<{ expires_at: string }>();
  if (error) throw error;
  return new Date(data.expires_at);
}

export async function createLink(
  sessionId: string,
  tokenHash: string,
  email: string,
  expiresAt: Date,
): Promise<string> {
  const { data, error } = await db()
    .from("resume_links")
    .insert({
      session_id: sessionId,
      token_hash: tokenHash,
      email,
      expires_at: expiresAt.toISOString(),
    })
    .select("id")
    .single<{ id: string }>();
  if (error) throw error;
  return data.id;
}

// Once a new link has been emailed, the older ones stop working, so a forwarded or lost
// link can't be used.
export async function replaceOlderLinks(sessionId: string, keepId: string) {
  const { error } = await db()
    .from("resume_links")
    .update({ replaced_at: new Date().toISOString() })
    .eq("session_id", sessionId)
    .neq("id", keepId)
    .is("replaced_at", null);
  if (error) throw error;
}

export async function deleteLink(linkId: string) {
  const { error } = await db().from("resume_links").delete().eq("id", linkId);
  if (error) throw error;
}

export async function countLinksSince(sessionId: string, since: Date) {
  const { count, error } = await db()
    .from("resume_links")
    .select("id", { count: "exact", head: true })
    .eq("session_id", sessionId)
    .gte("created_at", since.toISOString());
  if (error) throw error;
  return count ?? 0;
}

export async function findLink(tokenHash: string): Promise<LinkRow | null> {
  const { data, error } = await db()
    .from("resume_links")
    .select("id, session_id, email, expires_at, replaced_at")
    .eq("token_hash", tokenHash)
    .maybeSingle<LinkRow>();
  if (error) throw error;
  return data;
}

export async function findTombstone(tokenHash: string) {
  const { data, error } = await db()
    .from("link_tombstones")
    .select("reason")
    .eq("token_hash", tokenHash)
    .maybeSingle<{ reason: "expired" | "deleted" }>();
  if (error) throw error;
  return data?.reason ?? null;
}

export async function latestCodeCreatedAt(linkId: string) {
  const { data, error } = await db()
    .from("device_codes")
    .select("created_at")
    .eq("link_id", linkId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle<{ created_at: string }>();
  if (error) throw error;
  return data ? new Date(data.created_at) : null;
}

export async function countCodesSince(linkId: string, since: Date) {
  const { count, error } = await db()
    .from("device_codes")
    .select("id", { count: "exact", head: true })
    .eq("link_id", linkId)
    .gte("created_at", since.toISOString());
  if (error) throw error;
  return count ?? 0;
}

export async function createCode(
  linkId: string,
  codeHash: string,
  expiresAt: Date,
) {
  const { error } = await db().from("device_codes").insert({
    link_id: linkId,
    code_hash: codeHash,
    expires_at: expiresAt.toISOString(),
  });
  if (error) throw error;
}

export async function checkDeviceCode(linkId: string, codeHash: string) {
  const { data, error } = await db().rpc("check_device_code", {
    p_link_id: linkId,
    p_code_hash: codeHash,
  });
  if (error) throw error;
  return data as
    "right" | "wrong" | "locked" | "expired" | "disabled" | "unusable";
}

// Sessions that gave an email, are 25 days old, and haven't had their reminder.
export async function sessionsDueReminder(createdBefore: Date) {
  const { data, error } = await db()
    .from("sessions")
    .select("id, expires_at, resume_links!inner(email, created_at)")
    .lte("created_at", createdBefore.toISOString())
    .gt("expires_at", new Date().toISOString())
    .is("reminder_sent_at", null)
    .returns<
      {
        id: string;
        expires_at: string;
        resume_links: { email: string; created_at: string }[];
      }[]
    >();
  if (error) throw error;
  return data.map((session) => ({
    id: session.id,
    expiresAt: new Date(session.expires_at),
    email: [...session.resume_links].sort((a, b) =>
      b.created_at.localeCompare(a.created_at),
    )[0].email,
  }));
}

// Claims the reminder before sending, so a repeated or overlapping run can't send twice.
export async function claimReminder(sessionId: string) {
  const { data, error } = await db()
    .from("sessions")
    .update({ reminder_sent_at: new Date().toISOString() })
    .eq("id", sessionId)
    .is("reminder_sent_at", null)
    .select("id");
  if (error) throw error;
  return data.length > 0;
}

// If the reminder couldn't be sent, the next daily run tries again.
export async function releaseReminder(sessionId: string) {
  const { error } = await db()
    .from("sessions")
    .update({ reminder_sent_at: null })
    .eq("id", sessionId);
  if (error) throw error;
}
