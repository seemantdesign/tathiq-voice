import "server-only";
import { createHash } from "node:crypto";
import { headers } from "next/headers";
import { countAiCalls } from "@/server/db/sessions";
import { recordRateEvent } from "@/server/db/rate-events";

const HOUR_MS = 60 * 60 * 1000;
// Generous for a large family, and shared mobile networks can put many people on one
// address, but together these cap what abuse can cost in an hour.
const MAX_AI_CALLS_PER_SESSION_HOUR = 120;
const MAX_AI_CALLS_PER_NETWORK_HOUR = 600;
const MAX_NEW_SESSIONS_PER_NETWORK_HOUR = 60;
// One spoken turn each, so about the same as AI calls.
const MAX_TRANSCRIPTIONS_PER_NETWORK_HOUR = 600;
// Replies are voiced a sentence at a time, and can be read again (such as after
// switching back to voice), so several per turn.
const MAX_SPOKEN_REPLIES_PER_NETWORK_HOUR = 3000;
// Stops anyone using Tathiq to flood a stranger's inbox.
const MAX_EMAILS_PER_NETWORK_HOUR = 20;
const MAX_EMAILS_PER_ADDRESS_HOUR = 6;

const limitsApply = () => process.env.AI_PROVIDER !== "fake";

// Salted with a server secret, so the stored value can't be turned back into an address.
const salted = (value: string) =>
  createHash("sha256")
    .update(`${process.env.SUPABASE_SECRET_KEY}:${value}`)
    .digest("hex");

async function currentNetworkHash() {
  const address =
    (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  return salted(address);
}

// Recorded before counting, so requests sent at the same moment all see each other.
async function networkOverLimit(kind: string, max: number) {
  const since = new Date(Date.now() - HOUR_MS);
  return (await recordRateEvent(await currentNetworkHash(), kind, since)) > max;
}

export async function newSessionOverLimit() {
  if (!limitsApply()) return false;
  return networkOverLimit("new-session", MAX_NEW_SESSIONS_PER_NETWORK_HOUR);
}

// Each spoken turn sent to Wispr Flow costs money, so it has its own cap.
export async function transcribeOverLimit() {
  return networkOverLimit("transcribe", MAX_TRANSCRIPTIONS_PER_NETWORK_HOUR);
}

// Each reply read by a speech service costs money too.
export async function speakOverLimit() {
  return networkOverLimit("speak", MAX_SPOKEN_REPLIES_PER_NETWORK_HOUR);
}

export async function aiCallOverLimit(sessionId: string) {
  if (!limitsApply()) return false;
  if (await networkOverLimit("ai-call", MAX_AI_CALLS_PER_NETWORK_HOUR))
    return true;
  const since = new Date(Date.now() - HOUR_MS);
  return (
    (await countAiCalls(sessionId, since)) >= MAX_AI_CALLS_PER_SESSION_HOUR
  );
}

// Counted both for the network sending and the address receiving. The daily reminder
// job has no visitor's network, so only the address counts there.
export async function emailOverLimit(email: string) {
  if (!limitsApply()) return false;
  const since = new Date(Date.now() - HOUR_MS);
  const toAddress = salted(`email:${email.toLowerCase()}`);
  if (
    (await recordRateEvent(toAddress, "email-to", since)) >
    MAX_EMAILS_PER_ADDRESS_HOUR
  ) {
    return true;
  }
  const hasVisitor = (await headers()).get("x-forwarded-for") !== null;
  return (
    hasVisitor && (await networkOverLimit("email", MAX_EMAILS_PER_NETWORK_HOUR))
  );
}
