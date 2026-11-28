import { NextResponse } from "next/server";
import { z } from "zod";
import { copy } from "@/copy/en";
import { transcribeOverLimit } from "@/server/chat/limits";
import { readSessionKeyHash } from "@/server/chat/session-cookie";
import { findSession } from "@/server/db/sessions";
import { wisprAvailable } from "@/server/keyless";
import { logServerError } from "@/server/log";
import { transcribeWithWispr } from "@/server/speech/wispr";
import { SPEECH_LANGUAGES } from "@/voice/language";

// About 60 seconds of 16 kHz audio, base64-encoded, the longest turn the page records.
const MAX_AUDIO_CHARS = 2_700_000;
// The audio plus a little room for the rest of the JSON.
const MAX_BODY_BYTES = MAX_AUDIO_CHARS + 1_000;

const requestSchema = z.object({
  audio: z.string().min(1).max(MAX_AUDIO_CHARS),
  language: z.enum(SPEECH_LANGUAGES),
});

const problem = (name: string, status: number) =>
  NextResponse.json({ problem: name }, { status });

// The page posts one spoken turn here, so the Wispr key never reaches a browser.
export async function POST(request: Request) {
  if (!wisprAvailable()) return problem("key-not-set", 501);
  // Checked before reading the body, which would otherwise be read whatever its size.
  const size = Number(request.headers.get("content-length") ?? NaN);
  if (!(size <= MAX_BODY_BYTES)) return problem("too-large", 413);
  // Audio is only sent once this browser has agreed to the current privacy notice.
  const keyHash = await readSessionKeyHash();
  const session = keyHash ? await findSession(keyHash) : null;
  if (session?.flow.consentVersion !== copy.chat.consent.version) {
    return problem("no-consent", 403);
  }
  if (await transcribeOverLimit()) return problem("limit", 429);
  const parsed = requestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return problem("bad-request", 400);
  try {
    const text = await transcribeWithWispr(
      parsed.data.audio,
      parsed.data.language,
    );
    return NextResponse.json({ text });
  } catch (error) {
    logServerError("transcribe", error);
    return problem("failed", 502);
  }
}
