import { createSilenceDetector, levelOf } from "@/voice/silence";
import { encodeWav, toBase64, WAV_RATE } from "@/voice/wav";
import type {
  Listener,
  ListenerEvents,
  SpeechLanguage,
  VoiceProblem,
} from "./listener";

const LEVEL_CHECK_MS = 100;

export const recordingSupported = () =>
  typeof window !== "undefined" &&
  Boolean(navigator.mediaDevices?.getUserMedia) &&
  typeof MediaRecorder !== "undefined";

// A recording, resampled to 16 kHz mono, as Wispr Flow asks for.
async function toWav(blob: Blob) {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(
      1,
      Math.ceil(decoded.duration * WAV_RATE),
      WAV_RATE,
    );
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const rendered = await offline.startRendering();
    return toBase64(encodeWav(rendered.getChannelData(0)));
  } finally {
    void context.close();
  }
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

// Records one turn in the browser, notices the 2-second pause itself, then sends the
// audio to this app's server, which passes it to Wispr Flow or Sarvam with the key.
export function createRecordingListener(
  language: SpeechLanguage,
  events: ListenerEvents,
  // The longest single turn the speech service accepts.
  maxTurnMs: number,
  // The answers on screen, which help the speech service hear short words right.
  hints: string[],
): Listener {
  let stream: MediaStream | null = null;
  let recorder: MediaRecorder | null = null;
  let context: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let active = false;
  // Set by stop(): a turn still being transcribed then reports nothing, so a person
  // who switched to typing never has a spoken answer sent behind their back.
  let disposed = false;

  const release = () => {
    clearInterval(timer);
    stream?.getTracks().forEach((track) => track.stop());
    void context?.close();
    stream = null;
    context = null;
  };

  const stop = () => {
    active = false;
    disposed = true;
    if (recorder?.state === "recording") {
      recorder.onstop = null;
      recorder.stop();
    }
    recorder = null;
    release();
  };

  const start = async () => {
    if (active) return;
    active = true;
    disposed = false;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      active = false;
      const denied =
        error instanceof DOMException && error.name === "NotAllowedError";
      events.onProblem(denied ? "denied" : "failed");
      return;
    }
    if (!active) {
      release();
      return;
    }
    const chunks: Blob[] = [];
    recorder = new MediaRecorder(stream);
    recorder.ondataavailable = ({ data }) => chunks.push(data);
    const type = recorder.mimeType;
    recorder.onstop = async () => {
      release();
      if (!active) return;
      active = false;
      events.onProcessing();
      try {
        const audio = await toWav(new Blob(chunks, { type }));
        const text = (await transcribe(audio, language, hints)).trim();
        // Empty means nothing was understood: the page simply listens again.
        if (!disposed) events.onTurn(text);
      } catch (problem) {
        if (disposed) return;
        events.onProblem(
          typeof problem === "string" ? (problem as VoiceProblem) : "failed",
        );
      }
    };

    // Levels come from an analyser, so the pause is found without any upload.
    context = new AudioContext();
    // Safari can create it paused outside a tap, which would read every level as 0.
    void context.resume();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const frame = new Float32Array(analyser.fftSize);
    const detector = createSilenceDetector();
    const startedAt = Date.now();
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(frame);
      const state = detector.feed(levelOf(frame), Date.now());
      events.onLevel(detector.loudness());
      const tooLong = Date.now() - startedAt > maxTurnMs;
      if ((state === "done" || tooLong) && recorder?.state === "recording") {
        clearInterval(timer);
        events.onLevel(0);
        recorder.stop();
      }
    }, LEVEL_CHECK_MS);
    recorder.start();
  };

  return { start: () => void start(), stop };
}

// Before consent: notices that someone spoke and then paused, by loudness alone, on
// this device. Nothing is recorded or sent. If the microphone isn't allowed, it simply
// does nothing; it's asked for again once listening really starts.
export function createSpeechNoticer(onSpoke: () => void): Listener {
  let stream: MediaStream | null = null;
  let context: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let active = false;

  const stop = () => {
    active = false;
    clearInterval(timer);
    stream?.getTracks().forEach((track) => track.stop());
    void context?.close();
    stream = null;
    context = null;
  };

  const start = async () => {
    if (active || !recordingSupported()) return;
    active = true;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      active = false;
      return;
    }
    if (!active) {
      stop();
      return;
    }
    context = new AudioContext();
    void context.resume();
    const analyser = context.createAnalyser();
    context.createMediaStreamSource(stream).connect(analyser);
    const frame = new Float32Array(analyser.fftSize);
    const detector = createSilenceDetector();
    timer = setInterval(() => {
      analyser.getFloatTimeDomainData(frame);
      if (detector.feed(levelOf(frame), Date.now()) === "done") {
        stop();
        onSpoke();
      }
    }, LEVEL_CHECK_MS);
  };

  return { start: () => void start(), stop };
}

// Asks the browser for the microphone straight away, from the language tap, so its
// "Allow microphone?" box appears at a clear moment rather than later, unnoticed.
// Nothing is recorded: the stream is closed at once.
export function askForMicrophone() {
  if (!recordingSupported()) return;
  navigator.mediaDevices
    .getUserMedia({ audio: true })
    .then((stream) => stream.getTracks().forEach((track) => track.stop()))
    .catch(() => undefined);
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
