import { encodeWav, toBase64, WAV_RATE } from "@/voice/wav";
import { readable, sentences } from "@/voice/speakable";

// Replies are read by Sarvam in a natural Indian voice when its key is set, and by
// the browser's own voice otherwise, or whenever Sarvam can't.
export type VoiceOutput = "sarvam" | "browser";

// Replies are in English for now, so the browser uses an Indian English voice.
const SPEECH_LANG = "en-IN";
// If a reading never starts (no voice, or blocked), give up after this long.
const START_WAIT_MS = 3000;
// Some browsers never say a reading has ended. Once it has run this long it's
// cancelled, never just assumed over, so the mic can't open while it still talks.
const MS_PER_CHARACTER = 90;
const MIN_WAIT_MS = 1500;
// Audio that never reports its length is stopped after this long.
const MAX_CLIP_MS = 60_000;
const END_MARGIN_MS = 2000;

const browserVoiceAvailable = () =>
  typeof window !== "undefined" && "speechSynthesis" in window;

// One audio element for the whole visit. Phones only let it play after it has
// played once from a tap, which the language tap does with a moment of silence.
let player: HTMLAudioElement | null = null;
let stopPlayback: (() => void) | null = null;
const silence = () =>
  `data:audio/wav;base64,${toBase64(encodeWav(new Float32Array(WAV_RATE / 10)))}`;

function voiceFor(lang: string) {
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang === lang) ??
    voices.find((voice) => voice.lang.startsWith(lang.slice(0, 2))) ??
    null
  );
}

// Browsers only allow speech that starts from a tap, so the language tap unlocks both
// the audio player and the browser's voice for the rest of the visit.
export function unlockSpeech(output: VoiceOutput) {
  if (output === "sarvam") {
    player ??= new Audio();
    player.src = silence();
    void player.play().catch(() => undefined);
  }
  if (!browserVoiceAvailable()) return;
  const quiet = new SpeechSynthesisUtterance(" ");
  quiet.volume = 0;
  speechSynthesis.speak(quiet);
}

// Plays one reply from Sarvam. Says whether it was played, so the browser's voice
// can step in when it wasn't.
async function playFromService(text: string, stillWanted: () => boolean) {
  const response = await fetch("/api/speak", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text }),
  }).catch(() => null);
  if (!response?.ok) return false;
  const clip = await response.blob().catch(() => null);
  if (!clip || !stillWanted()) return Boolean(clip);
  player ??= new Audio();
  const audio = player;
  const url = URL.createObjectURL(clip);
  try {
    return await new Promise<boolean>((resolve) => {
      let limit = setTimeout(() => finish(false), START_WAIT_MS);
      function finish(played: boolean) {
        clearTimeout(limit);
        audio.onended = null;
        audio.onerror = null;
        audio.onplaying = null;
        stopPlayback = null;
        resolve(played);
      }
      stopPlayback = () => {
        audio.pause();
        finish(true);
      };
      audio.onplaying = () => {
        clearTimeout(limit);
        const length = Number.isFinite(audio.duration)
          ? audio.duration * 1000
          : MAX_CLIP_MS;
        limit = setTimeout(
          stopPlayback ?? (() => undefined),
          length + END_MARGIN_MS,
        );
      };
      audio.onended = () => finish(true);
      audio.onerror = () => finish(false);
      audio.src = url;
      audio.play().catch(() => finish(false));
    });
  } finally {
    URL.revokeObjectURL(url);
  }
}

function speakOne(text: string): Promise<void> {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG;
    utterance.voice = voiceFor(SPEECH_LANG);
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(limit);
      resolve();
    };
    let limit = setTimeout(done, START_WAIT_MS);
    utterance.onstart = () => {
      clearTimeout(limit);
      limit = setTimeout(
        () => {
          speechSynthesis.cancel();
          done();
        },
        MIN_WAIT_MS + text.length * MS_PER_CHARACTER,
      );
    };
    utterance.onend = done;
    utterance.onerror = done;
    speechSynthesis.speak(utterance);
  });
}

export async function speak(
  text: string,
  stillWanted: () => boolean,
  output: VoiceOutput,
) {
  if (output === "sarvam" && (await playFromService(text, stillWanted))) return;
  if (!browserVoiceAvailable()) return;
  // Chrome stops long readings part-way without saying so, so each sentence is read
  // on its own.
  for (const sentence of sentences(readable(text))) {
    if (!stillWanted()) return;
    await speakOne(sentence);
  }
}

export function stopSpeaking() {
  stopPlayback?.();
  if (browserVoiceAvailable()) speechSynthesis.cancel();
}
