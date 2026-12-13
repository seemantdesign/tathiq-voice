import "server-only";
import type { SpeechLanguage } from "@/voice/language";

// Azure reads replies when Sarvam can't, and listens when Wispr and Sarvam can't.
// Its voice was chosen by Seemant from samples: Neerja, Indian English, in Azure's "empathetic"
// speaking style. Azure's free tier covers this voice; its HD voices aren't included.
const VOICE = "en-IN-NeerjaNeural";
const STYLE = "empathetic";
// WAV, so the same clean-up as Sarvam's clips applies (see voice.ts).
const FORMAT = "riff-24khz-16bit-mono-pcm";
const TIMEOUT_MS = 20_000;

// The region goes into the address, so only a plain region name is accepted.
function azureRegion() {
  const region = process.env.AZURE_SPEECH_REGION?.trim() ?? "";
  if (!/^[a-z0-9]+$/.test(region)) {
    throw new Error("AZURE_SPEECH_REGION isn't a region name");
  }
  return region;
}

const escapeXml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// The hands-free demo's made-up person: a second Indian English voice, as 16 kHz WAV,
// the format the listening services take, so the line can be heard and transcribed.
const DEMO_PERSON = {
  voice: "en-IN-PrabhatNeural",
  format: "riff-16khz-16bit-mono-pcm",
};

// One reply as WAV, read by Azure. The text should already be readable() and have
// no names.
export async function speakWithAzure(
  text: string,
  as: "tathiq" | "demo-person" = "tathiq",
): Promise<Buffer> {
  const region = azureRegion();
  const words = escapeXml(text);
  const ssml =
    `<speak version="1.0" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="en-IN">` +
    (as === "tathiq"
      ? `<voice name="${VOICE}"><mstts:express-as style="${STYLE}">${words}</mstts:express-as></voice>`
      : `<voice name="${DEMO_PERSON.voice}">${words}</voice>`) +
    `</speak>`;
  const response = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY ?? "",
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat":
          as === "tathiq" ? FORMAT : DEMO_PERSON.format,
        "User-Agent": "tathiq",
      },
      body: ssml,
    },
  );
  if (!response.ok) throw new Error(`Azure speech returned ${response.status}`);
  const audio = Buffer.from(await response.arrayBuffer());
  if (!audio.length) throw new Error("Azure speech sent no audio");
  return audio;
}

// Nothing was said, or only silence: the page simply listens again.
const NOTHING_HEARD = new Set(["NoMatch", "InitialSilenceTimeout"]);

// One spoken turn (16 kHz WAV, base64) to text, by Azure. Only the audio and the
// language go. Azure's short-audio service takes up to 60 seconds, longer than any
// turn the page records.
export async function transcribeWithAzure(
  audioBase64: string,
  language: SpeechLanguage,
): Promise<string> {
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const response = await fetch(
    `https://${azureRegion()}.stt.speech.microsoft.com/speech/recognition/conversation/cognitiveservices/v1?language=${locale}&format=simple`,
    {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY ?? "",
        "Content-Type": "audio/wav; codecs=audio/pcm; samplerate=16000",
      },
      body: new Uint8Array(Buffer.from(audioBase64, "base64")),
    },
  );
  if (!response.ok)
    throw new Error(`Azure listening returned ${response.status}`);
  const body = (await response.json()) as {
    RecognitionStatus?: string;
    DisplayText?: string;
  };
  if (NOTHING_HEARD.has(body.RecognitionStatus ?? "")) return "";
  if (body.RecognitionStatus !== "Success") {
    throw new Error(`Azure listening: ${body.RecognitionStatus}`);
  }
  return fromAzureText(body.DisplayText ?? "");
}

// Azure writes numbers as digits, and sometimes turns a spoken "Oh" into a zero
// stuck to the next word: "0I forgot to mention". A zero joined to a letter can't be
// a number, so it's put back as "Oh".
export function fromAzureText(text: string) {
  return text.replace(/(^|\s)0(?=\p{L})/gu, "$1Oh, ").trim();
}
