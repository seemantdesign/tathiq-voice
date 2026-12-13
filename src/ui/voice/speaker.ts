import { envelopeOf, levelAt, speechLikeLevel } from "@/voice/envelope";
import { encodeWav, toBase64, WAV_RATE } from "@/voice/wav";
import { readable, speechParts } from "@/voice/speakable";

// Replies are read in a natural Indian voice by a speech service (Sarvam, or Azure as
// its backup) when a key is set, and by the browser's own voice otherwise, or
// whenever the service can't.
export type VoiceOutput = "service" | "browser";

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

// What's being said right now, for the orb: the loudness of the clip that's playing,
// or a speech-like rhythm while the browser's own voice talks.
let playingEnvelope: Float32Array | null = null;
let browserTalkingSince: number | null = null;

export function speakingLevel() {
  if (playingEnvelope && player) {
    return levelAt(playingEnvelope, player.currentTime);
  }
  if (browserTalkingSince !== null) {
    return speechLikeLevel(performance.now() - browserTalkingSince);
  }
  return 0;
}

// Measured from the clip itself, so the audio plays exactly as normal. If it can't
// be measured, the orb uses the speech-like rhythm instead.
async function measure(clip: Blob) {
  try {
    const context = new OfflineAudioContext(1, 1, WAV_RATE);
    const decoded = await context.decodeAudioData(await clip.arrayBuffer());
    return envelopeOf(decoded.getChannelData(0), decoded.sampleRate);
  } catch {
    return null;
  }
}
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
  if (output === "service") {
    player ??= new Audio();
    player.src = silence();
    void player.play().catch(() => undefined);
  }
  if (!browserVoiceAvailable()) return;
  const quiet = new SpeechSynthesisUtterance(" ");
  quiet.volume = 0;
  speechSynthesis.speak(quiet);
}

async function fetchClip(sentence: string) {
  const response = await fetch("/api/speak", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ text: sentence }),
  }).catch(() => null);
  if (!response?.ok) return null;
  return response.blob().catch(() => null);
}

// Plays one clip. Says whether it played, so the browser's voice can step in.
async function playClip(
  clip: Blob,
  stillWanted: () => boolean,
  onStart: () => void,
) {
  player ??= new Audio();
  const audio = player;
  const envelope = await measure(clip);
  if (!stillWanted()) return true;
  const url = URL.createObjectURL(clip);
  try {
    return await new Promise<boolean>((resolve) => {
      let limit = setTimeout(() => finish(false), START_WAIT_MS);
      function finish(played: boolean) {
        clearTimeout(limit);
        playingEnvelope = null;
        browserTalkingSince = null;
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
        onStart();
        if (envelope) playingEnvelope = envelope;
        // No measurement: move in a speech-like rhythm rather than not at all.
        else browserTalkingSince = performance.now();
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

// Plays a reply from the speech service a part at a time (a sentence, or two short ones). Every
// part is requested at once and played in order as it arrives, so Tathiq starts
// speaking after the first, not after the whole reply. Says how many parts were
// played, so the browser's voice can read any it couldn't.
async function playFromService(
  parts: string[],
  stillWanted: () => boolean,
  onStart: () => void,
  onPart: () => void,
) {
  const clips = parts.map(fetchClip);
  let played = 0;
  for (const pending of clips) {
    const clip = await pending;
    if (!stillWanted()) return parts.length;
    if (!clip || !(await playClip(clip, stillWanted, onStart))) return played;
    played += 1;
    if (stillWanted()) onPart();
  }
  return played;
}

function speakOne(text: string, onStart: () => void): Promise<void> {
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG;
    utterance.voice = voiceFor(SPEECH_LANG);
    let settled = false;
    const done = () => {
      if (settled) return;
      settled = true;
      clearTimeout(limit);
      browserTalkingSince = null;
      resolve();
    };
    let limit = setTimeout(done, START_WAIT_MS);
    utterance.onstart = () => {
      clearTimeout(limit);
      onStart();
      browserTalkingSince = performance.now();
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

// Says when the sound actually starts (onStart), since fetching a reply's audio takes
// a moment, and until then the page says "Thinking". onPart follows each part read in
// full, so reading can carry on from `from` after an interruption, such as the page
// being hidden, instead of starting again from the top.
export async function speak(
  text: string,
  stillWanted: () => boolean,
  output: VoiceOutput,
  onStart: () => void,
  from = 0,
  onPart: () => void = () => undefined,
) {
  const parts = speechParts(text).slice(from);
  // The service reads what it can; the browser's own voice reads anything left.
  const played =
    output === "service"
      ? await playFromService(parts, stillWanted, onStart, onPart)
      : 0;
  const rest = parts.slice(played);
  if (!rest.length) return;
  if (!browserVoiceAvailable()) {
    onStart();
    return;
  }
  // Chrome stops long readings part-way without saying so, so each sentence is read
  // on its own.
  for (const sentence of rest) {
    if (!stillWanted()) return;
    await speakOne(readable(sentence), onStart);
    if (stillWanted()) onPart();
  }
}

export function stopSpeaking() {
  stopPlayback?.();
  if (browserVoiceAvailable()) speechSynthesis.cancel();
}
