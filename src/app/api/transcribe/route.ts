import { NextResponse } from "next/server";
import { z } from "zod";
import { copy } from "@/copy/en";
import { transcribeOverLimit } from "@/server/chat/limits";
import { readSessionKeyHash } from "@/server/chat/session-cookie";
import { loadSession } from "@/server/db/sessions";
import { sarvamAvailable, wisprAvailable } from "@/server/keyless";
import { logServerError } from "@/server/log";
import { transcribeWithSarvam } from "@/server/speech/sarvam";
import { transcribeWithWispr } from "@/server/speech/wispr";
import { MAX_HINTS } from "@/voice/answers";
import { SPEECH_LANGUAGES, type SpeechLanguage } from "@/voice/language";
import { withoutNames } from "@/voice/speakable";

// About 60 seconds of 16 kHz audio, base64-encoded, the longest turn the page records.
const MAX_AUDIO_CHARS = 2_700_000;
// The audio plus a little room for the rest of the JSON.
const MAX_HINT_LENGTH = 60;
const MAX_BODY_BYTES = MAX_AUDIO_CHARS + MAX_HINTS * MAX_HINT_LENGTH + 1_000;

const requestSchema = z.object({
  audio: z.string().min(1).max(MAX_AUDIO_CHARS),
  language: z.enum(SPEECH_LANGUAGES),
  // The answers on screen, so a short word like "Male" isn't heard as "Mail".
  hints: z.array(z.string().max(MAX_HINT_LENGTH)).max(MAX_HINTS).optional(),
});

const problem = (name: string, status: number) =>
  NextResponse.json({ problem: name }, { status });

// The page posts one spoken turn here, so the speech keys never reach a browser.
export async function POST(request: Request) {
  if (!wisprAvailable() && !sarvamAvailable()) {
    return problem("key-not-set", 501);
  }
  // Checked before reading the body, which would otherwise be read whatever its size.
  const size = Number(request.headers.get("content-length") ?? NaN);
  if (!(size <= MAX_BODY_BYTES)) return problem("too-large", 413);
  // Audio is only sent once this browser has agreed to the current privacy notice.
  const keyHash = await readSessionKeyHash();
  const session = keyHash ? await loadSession(keyHash) : null;
  if (session?.state.consentVersion !== copy.chat.consent.version) {
    return problem("no-consent", 403);
  }
  if (await transcribeOverLimit()) return problem("limit", 429);
  const parsed = requestSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) return problem("bad-request", 400);
  try {
    return NextResponse.json({
      text: await transcribe(
        parsed.data.audio,
        parsed.data.language,
        // A chip can hold a name ("Skip Asha for now"), which stays here.
        (parsed.data.hints ?? []).map((hint) =>
          withoutNames(session.state.people, hint),
        ),
      ),
    });
  } catch (error) {
    logServerError("transcribe", error);
    return problem("failed", 502);
  }
}

// Wispr Flow first. Sarvam takes over when Wispr has no key or fails.
async function transcribe(
  audio: string,
  language: SpeechLanguage,
  hints: string[],
) {
  if (wisprAvailable()) {
    try {
      return await transcribeWithWispr(audio, language);
    } catch (error) {
      if (!sarvamAvailable()) throw error;
      logServerError("transcribe: Wispr failed, trying Sarvam", error);
    }
  }
  return transcribeWithSarvam(audio, language, hints);
}
