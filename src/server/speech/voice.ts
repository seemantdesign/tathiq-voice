import "server-only";
import { azureSpeechAvailable, sarvamAvailable } from "@/server/keyless";
import { logServerError } from "@/server/log";
import {
  withoutTrailingBreath,
  withoutTrailingSilence,
  withSilenceAfter,
} from "@/voice/wav";
import { speakWithAzure } from "./azure";
import { speakWithSarvam } from "./sarvam";

// Tathiq's voice: Sarvam's Ishita, with Azure's Neerja as the backup when Sarvam
// fails or runs out of credit. After Sarvam fails, Azure reads everything for a
// while, so one reply never switches voices halfway through.
const SARVAM_REST_MS = 10 * 60 * 1000;
let sarvamRestsUntil = 0;

// Breathing room after the last word. MP3 trimmed the end, so replies sounded cut
// off; WAV with a short silence ends cleanly.
const SILENCE_AFTER_MS = 400;

// Lines already voiced, so ones Tathiq says often (the opening, the age and period
// questions) play at once. Names are removed before voicing, and the speak route only
// asks for lines the asker's own conversation contains.
const CACHE_ENTRIES = 300;
const CACHE_MS = 30 * 60 * 1000;
const voiced = new Map<string, { audio: Buffer; at: number }>();

function remember(text: string, audio: Buffer) {
  voiced.delete(text);
  voiced.set(text, { audio, at: Date.now() });
  if (voiced.size > CACHE_ENTRIES) {
    const oldest = voiced.keys().next().value;
    if (oldest !== undefined) voiced.delete(oldest);
  }
}

function recall(text: string) {
  const entry = voiced.get(text);
  if (!entry || Date.now() - entry.at > CACHE_MS) return null;
  return entry.audio;
}

async function voice(text: string) {
  const sarvamReady = sarvamAvailable() && Date.now() >= sarvamRestsUntil;
  if (sarvamReady) {
    try {
      return await speakWithSarvam(text);
    } catch (error) {
      if (!azureSpeechAvailable()) throw error;
      logServerError("speak: Sarvam failed, Azure reads for a while", error);
      sarvamRestsUntil = Date.now() + SARVAM_REST_MS;
    }
  }
  return speakWithAzure(text);
}

// One part of a reply as WAV, ready to play. The text should already be readable()
// and have no names.
export async function speakAloud(text: string): Promise<Buffer> {
  const known = recall(text);
  if (known) return known;
  const clip = Buffer.from(
    withSilenceAfter(
      withoutTrailingSilence(withoutTrailingBreath(await voice(text))),
      SILENCE_AFTER_MS,
    ),
  );
  remember(text, clip);
  return clip;
}
