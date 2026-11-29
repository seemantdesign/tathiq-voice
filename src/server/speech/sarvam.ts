import "server-only";
import { SarvamAIClient } from "sarvamai";
import type { SpeechLanguage } from "@/voice/language";
import { withoutTrailingBreath, withSilenceAfter } from "@/voice/wav";

// Chosen by Seemant from samples: Ishita, styled for healthcare, at a low temperature
// so the delivery stays steady (the expressive voice added laugh-like sounds). English
// only: Hindi replies will need a Hindi voice.
const VOICE = "ishita_en_medical";
const VOICE_TEMPERATURE = 0.2;
const VOICE_MODEL = "bulbul:v4-flash";
const LISTEN_MODEL = "saaras:v4";
const TIMEOUT_SECONDS = 20;
// Breathing room after the last word. MP3 trimmed the end, so replies sounded cut
// off; WAV with a short silence ends cleanly.
const SILENCE_AFTER_MS = 400;

// Sentences already voiced, so lines Tathiq says often (the opening, the age and period
// questions) play at once. Names are removed before voicing, and a cached clip is only
// served for a sentence the asker's own conversation contains.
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

let client: SarvamAIClient | undefined;
const sarvam = () =>
  (client ??= new SarvamAIClient({
    apiSubscriptionKey: process.env.SARVAM_API_KEY ?? "",
    timeoutInSeconds: TIMEOUT_SECONDS,
    maxRetries: 1,
  }));

// One reply as WAV. Replies are English for now, read with an Indian voice.
// The text should already be readable() and have no names.
export async function speakWithSarvam(text: string): Promise<Buffer> {
  const known = recall(text);
  if (known) return known;
  const response = await sarvam().textToSpeech.convert({
    text,
    language_code: "en-IN",
    model: VOICE_MODEL,
    speaker: VOICE,
    temperature: VOICE_TEMPERATURE,
    output_audio_codec: "wav",
  });
  const audio = response.audios[0];
  if (!audio) throw new Error("Sarvam sent no audio");
  const clip = Buffer.from(
    withSilenceAfter(
      withoutTrailingBreath(Buffer.from(audio, "base64")),
      SILENCE_AFTER_MS,
    ),
  );
  remember(text, clip);
  return clip;
}

// One spoken turn (16 kHz WAV, base64) to text. Only the audio, the language and the
// answer chips on screen go (as key terms, so "Male" isn't heard as "Mail").
export async function transcribeWithSarvam(
  audioBase64: string,
  language: SpeechLanguage,
  hints: string[],
): Promise<string> {
  const response = await sarvam().speechToText.transcribe({
    file: {
      data: Buffer.from(audioBase64, "base64"),
      filename: "turn.wav",
      contentType: "audio/wav",
    },
    model: LISTEN_MODEL,
    language_code: language === "hi" ? "hi-IN" : "en-IN",
    ...(hints.length ? { keyterms: hints } : {}),
  });
  return response.transcript.trim();
}
