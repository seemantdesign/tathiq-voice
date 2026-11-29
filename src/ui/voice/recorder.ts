import { createSilenceDetector, levelOf } from "@/voice/silence";
import { encodeWav, toBase64, WAV_RATE } from "@/voice/wav";
import type {
  Listener,
  ListenerEvents,
  SpeechLanguage,
  VoiceProblem,
} from "./listener";

const LEVEL_CHECK_MS = 100;
// How much sound is handed over at a time while capturing.
const CAPTURE_FRAMES = 4096;
// How much sound from just before they start speaking is kept with their answer.
const PRE_ROLL_MS = 1000;

export const recordingSupported = () =>
  typeof window !== "undefined" &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  typeof AudioContext !== "undefined";

// One microphone for the whole conversation, kept open between answers, so recording
// starts the instant Tathiq stops speaking. Opening a microphone takes a few hundred
// milliseconds, and a quick "Male" or "move on" was over before it was ready, so it
// was never heard. Sound is only kept while it's the person's turn, and only that
// turn is sent to be turned into text.
type Microphone = {
  stream: MediaStream;
  context: AudioContext;
  analyser: AnalyserNode;
  // The person's turn so far, or null between turns.
  turn: Float32Array[] | null;
};

let microphone: Microphone | null = null;
let opening: Promise<Microphone> | null = null;
// False once closed. A microphone that finishes opening after that is shut at once,
// so it can never stay on after the person has muted or switched to typing.
let wanted = false;

function shut(open: Microphone) {
  open.turn = null;
  open.stream.getTracks().forEach((track) => track.stop());
  void open.context.close();
}

export function openMicrophone(): Promise<Microphone> {
  wanted = true;
  if (microphone) return Promise.resolve(microphone);
  opening ??= (async () => {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    const context = new AudioContext();
    // Safari can create it paused outside a tap, which would read every level as 0.
    void context.resume();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    source.connect(analyser);
    // Captures the sound itself. Its output goes nowhere audible, but it has to be
    // connected for the browser to run it.
    const capture = context.createScriptProcessor(CAPTURE_FRAMES, 1, 1);
    const mute = context.createGain();
    mute.gain.value = 0;
    source.connect(capture);
    capture.connect(mute);
    mute.connect(context.destination);
    const opened: Microphone = { stream, context, analyser, turn: null };
    capture.onaudioprocess = (event) => {
      opened.turn?.push(new Float32Array(event.inputBuffer.getChannelData(0)));
    };
    if (!wanted) {
      shut(opened);
      throw new Error("Closed while opening");
    }
    microphone = opened;
    return opened;
  })().finally(() => {
    opening = null;
  });
  return opening;
}

export function closeMicrophone() {
  wanted = false;
  const open = microphone;
  microphone = null;
  if (open) shut(open);
}

// A turn, resampled to 16 kHz mono, as the speech services ask for.
async function toWav(parts: Float32Array[], sampleRate: number) {
  const length = parts.reduce((total, part) => total + part.length, 0);
  const samples = new Float32Array(length);
  let offset = 0;
  for (const part of parts) {
    samples.set(part, offset);
    offset += part.length;
  }
  const offline = new OfflineAudioContext(
    1,
    Math.max(1, Math.ceil((length * WAV_RATE) / sampleRate)),
    WAV_RATE,
  );
  const buffer = offline.createBuffer(1, Math.max(1, length), sampleRate);
  buffer.copyToChannel(samples, 0);
  const source = offline.createBufferSource();
  source.buffer = buffer;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  return toBase64(encodeWav(rendered.getChannelData(0)));
}

async function transcribe(
  audio: string,
  language: SpeechLanguage,
  hints: string[],
) {
  const response = await fetch("/api/transcribe", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ audio, language, hints }),
  });
  const body = (await response.json().catch(() => ({}))) as {
    text?: string;
    problem?: string;
  };
  if (response.ok && typeof body.text === "string") return body.text;
  const known: VoiceProblem[] = ["key-not-set", "limit"];
  throw (known as string[]).includes(body.problem ?? "")
    ? (body.problem as VoiceProblem)
    : "failed";
}

// Records one turn from the open microphone, notices the 2-second pause itself, then
// sends the audio to this app's server, which passes it to Wispr Flow or Sarvam.
export function createRecordingListener(
  language: SpeechLanguage,
  events: ListenerEvents,
  // The longest single turn the speech service accepts.
  maxTurnMs: number,
  // The answers on screen, which help the speech service hear short words right.
  hints: string[],
): Listener {
  let timer: ReturnType<typeof setInterval> | undefined;
  let mic: Microphone | null = null;
  // Set by stop(): a turn still being transcribed then reports nothing, so a person
  // who switched to typing never has a spoken answer sent behind their back.
  let stopped = false;

  const finish = async () => {
    clearInterval(timer);
    events.onLevel(0);
    if (!mic?.turn) return;
    const parts = mic.turn;
    mic.turn = null;
    events.onProcessing();
    try {
      const audio = await toWav(parts, mic.context.sampleRate);
      const text = (await transcribe(audio, language, hints)).trim();
      // Empty means nothing was understood: the page simply listens again.
      if (!stopped) events.onTurn(text);
    } catch (problem) {
      if (stopped) return;
      events.onProblem(
        typeof problem === "string" ? (problem as VoiceProblem) : "failed",
      );
    }
  };

  const start = async () => {
    try {
      mic = await openMicrophone();
    } catch (error) {
      const denied =
        error instanceof DOMException && error.name === "NotAllowedError";
      if (!stopped) events.onProblem(denied ? "denied" : "failed");
      return;
    }
    if (stopped) return;
    let detector = createSilenceDetector();
    let speechStartedAt: number | null = null;
    const listenTo = (open: Microphone) => {
      mic = open;
      open.turn = [];
      detector = createSilenceDetector();
      speechStartedAt = null;
    };
    listenTo(mic);
    timer = setInterval(() => {
      // The microphone was closed and opened again while listening: carry on with
      // the new one, never a closed one that only hears silence.
      if (mic !== microphone) {
        if (microphone) listenTo(microphone);
        return;
      }
      if (!mic?.turn) return;
      const frame = new Float32Array(mic.analyser.fftSize);
      mic.analyser.getFloatTimeDomainData(frame);
      const now = Date.now();
      const state = detector.feed(levelOf(frame), now);
      events.onLevel(detector.loudness());
      if (state === "waiting") {
        // Until they speak, only the last moment is kept, so the first word is never
        // clipped but a long quiet wait is never sent over a slow connection.
        const keep = Math.ceil(
          (mic.context.sampleRate * PRE_ROLL_MS) / 1000 / CAPTURE_FRAMES,
        );
        mic.turn.splice(0, Math.max(0, mic.turn.length - keep));
        return;
      }
      speechStartedAt ??= now;
      // A long answer is sent before it's too long for the speech service.
      if (state === "done" || now - speechStartedAt > maxTurnMs) {
        void finish();
      }
    }, LEVEL_CHECK_MS);
  };

  return {
    start: () => void start(),
    stop: () => {
      stopped = true;
      clearInterval(timer);
      // The microphone stays open for the next turn; this turn's sound is dropped.
      if (mic) mic.turn = null;
    },
  };
}

// Asks the browser for the microphone straight away, from the language tap, so its
// "Allow microphone?" box appears at a clear moment rather than later, unnoticed.
// Nothing is recorded: the stream is closed at once. Says whether it was blocked, so
// the page can say so straight away.
export async function askForMicrophone(): Promise<
  "allowed" | "blocked" | null
> {
  if (!recordingSupported()) return null;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return "allowed";
  } catch (error) {
    const blocked =
      error instanceof DOMException && error.name === "NotAllowedError";
    return blocked ? "blocked" : null;
  }
}

export type MicrophoneAccess = "granted" | "prompt" | "denied" | "unknown";

// Follows whether the browser has allowed the microphone, where it can say.
export function watchMicrophoneAccess(
  onChange: (access: MicrophoneAccess) => void,
) {
  let status: PermissionStatus | null = null;
  let stopped = false;
  const report = () => status && onChange(status.state);
  navigator.permissions
    ?.query({ name: "microphone" as PermissionName })
    .then((found) => {
      if (stopped) return;
      status = found;
      status.addEventListener("change", report);
      report();
    })
    .catch(() => onChange("unknown"));
  return () => {
    stopped = true;
    status?.removeEventListener("change", report);
  };
}
