import { NextResponse } from "next/server";
import { z } from "zod";
import { copy } from "@/copy/en";
import { speakOverLimit } from "@/server/chat/limits";
import { readSessionKeyHash } from "@/server/chat/session-cookie";
import { loadSession } from "@/server/db/sessions";
import { voiceServiceAvailable } from "@/server/keyless";
import { logServerError } from "@/server/log";
import { speakAloud } from "@/server/speech/voice";
import {
  isSaidIn,
  readable,
  sentences,
  spokenText,
  withoutNames,
} from "@/voice/speakable";

// Within both speech services' limits for one request.
const MAX_TEXT_LENGTH = 2500;
const MAX_BODY_BYTES = 12_000;

const requestSchema = z.object({
  text: z.string().min(1).max(MAX_TEXT_LENGTH),
});

const problem = (name: string, status: number) =>
  NextResponse.json({ problem: name }, { status });

// Reads one of Tathiq's replies aloud in a natural Indian voice. The page falls back
// to the browser's own voice whenever this says no.
export async function POST(request: Request) {
  if (!voiceServiceAvailable()) return problem("key-not-set", 501);
  const size = Number(request.headers.get("content-length") ?? NaN);
  if (!(size <= MAX_BODY_BYTES)) return problem("too-large", 413);
  const parsed = requestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return problem("bad-request", 400);
  const { text } = parsed.data;

  // Before agreeing, the only thing read is the privacy note with its "please tap"
  // line, which holds nothing personal. After that, only lines Tathiq said in this
  // browser's conversation, with names left out.
  let spoken = text;
  const opening = sentences(spokenText({ id: "", kind: "consent" }) ?? "");
  const fromOpening = sentences(text).every((part) => opening.includes(part));
  if (!fromOpening) {
    const keyHash = await readSessionKeyHash();
    const session = keyHash ? await loadSession(keyHash) : null;
    if (session?.state.consentVersion !== copy.chat.consent.version) {
      return problem("no-consent", 403);
    }
    if (!isSaidIn(session.state.messages, text)) {
      return problem("not-said", 403);
    }
    spoken = withoutNames(session.state.people, text);
  }
  if (await speakOverLimit()) return problem("limit", 429);

  try {
    const audio = await speakAloud(readable(spoken));
    return new Response(new Uint8Array(audio), {
      headers: { "content-type": "audio/wav", "cache-control": "no-store" },
    });
  } catch (error) {
    logServerError("speak", error);
    return problem("failed", 502);
  }
}
