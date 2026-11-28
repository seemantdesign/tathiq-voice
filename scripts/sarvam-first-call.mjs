// One text-to-speech call to Sarvam, to check the key and hear the voice.
// Run: node --env-file=.env scripts/sarvam-first-call.mjs
import { writeFile } from "node:fs/promises";
import { SarvamAIClient } from "sarvamai";

if (!process.env.SARVAM_API_KEY) {
  console.error("SARVAM_API_KEY isn't set. Add it to .env first.");
  process.exit(1);
}

const OUTPUT = "test-results/sarvam-first-call.wav";
const client = new SarvamAIClient({
  apiSubscriptionKey: process.env.SARVAM_API_KEY,
});

const started = Date.now();
const response = await client.textToSpeech.convert({
  text: "Thank you. To begin, how old are you?",
  language_code: "en-IN",
  model: "bulbul:v4-flash",
});
const audio = Buffer.from(response.audios[0], "base64");
await writeFile(OUTPUT, audio);

console.log(`request_id: ${response.request_id}`);
console.log(`audio: ${audio.length} bytes in ${Date.now() - started} ms`);
console.log(`saved to ${OUTPUT}`);
