import "server-only";

// Chosen by Seemant from samples: Neerja, Indian English, in Azure's "empathetic"
// speaking style. Azure's free tier covers this voice; its HD voices aren't included.
const VOICE = "en-IN-NeerjaNeural";
const STYLE = "empathetic";
// WAV, so the same clean-up as Sarvam's clips applies (see voice.ts).
const FORMAT = "riff-24khz-16bit-mono-pcm";
const TIMEOUT_MS = 20_000;

const escapeXml = (text: string) =>
  text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");

// One reply as WAV, read by Azure. The text should already be readable() and have
// no names.
export async function speakWithAzure(text: string): Promise<Buffer> {
  const region = process.env.AZURE_SPEECH_REGION?.trim() ?? "";
  // The region goes into the address, so only a plain region name is accepted.
  if (!/^[a-z0-9]+$/.test(region)) {
    throw new Error("AZURE_SPEECH_REGION isn't a region name");
  }
  const ssml =
    `<speak version="1.0" xmlns:mstts="http://www.w3.org/2001/mstts" xml:lang="en-IN">` +
    `<voice name="${VOICE}"><mstts:express-as style="${STYLE}">` +
    `${escapeXml(text)}</mstts:express-as></voice></speak>`;
  const response = await fetch(
    `https://${region}.tts.speech.microsoft.com/cognitiveservices/v1`,
    {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        "Ocp-Apim-Subscription-Key": process.env.AZURE_SPEECH_KEY ?? "",
        "Content-Type": "application/ssml+xml",
        "X-Microsoft-OutputFormat": FORMAT,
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
