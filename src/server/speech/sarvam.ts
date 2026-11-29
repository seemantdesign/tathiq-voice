import "server-only";
import { SarvamAIClient } from "sarvamai";
import type { SpeechLanguage } from "@/voice/language";
import { withSilenceAfter } from "@/voice/wav";

// Chosen by Seemant from samples: warm, Indian English and Hindi in one voice, so the
// same voice can carry Hindi replies later.
const VOICE = "simran_enhi_companion";
const VOICE_MODEL = "bulbul:v4-flash";
const LISTEN_MODEL = "saaras:v4";
const TIMEOUT_SECONDS = 20;
// Breathing room after the last word. MP3 trimmed the end, so replies sounded cut
// off; WAV with a short silence ends cleanly.
const SILENCE_AFTER_MS = 400;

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
  const response = await sarvam().textToSpeech.convert({
    text,
    language_code: "en-IN",
    model: VOICE_MODEL,
    speaker: VOICE,
    output_audio_codec: "wav",
  });
  const audio = response.audios[0];
  if (!audio) throw new Error("Sarvam sent no audio");
  return Buffer.from(
    withSilenceAfter(Buffer.from(audio, "base64"), SILENCE_AFTER_MS),
  );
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
