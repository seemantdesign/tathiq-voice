import "server-only";
import type { SpeechLanguage } from "@/voice/language";

const WISPR_URL = "https://platform-api.wisprflow.ai/api/v1/dash/api";
const TIMEOUT_MS = 20_000;

// Sends one spoken turn to Wispr Flow and returns its text. Only the audio and the
// language go: never a name, email or anything else from the conversation.
export async function transcribeWithWispr(
  audioBase64: string,
  language: SpeechLanguage,
): Promise<string> {
  const response = await fetch(WISPR_URL, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "content-type": "application/json",
      Authorization: `Bearer ${process.env.WISPR_API_KEY ?? ""}`,
    },
    body: JSON.stringify({ audio: audioBase64, language: [language] }),
  });
  if (!response.ok) throw new Error(`Wispr Flow returned ${response.status}`);
  const body = (await response.json()) as { text?: unknown };
  if (typeof body.text !== "string") throw new Error("Wispr Flow sent no text");
  return body.text.trim();
}
