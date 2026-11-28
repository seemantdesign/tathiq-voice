import { TURN_SILENCE_MS } from "@/voice/silence";
import {
  RECOGNITION_LANG,
  type Listener,
  type ListenerEvents,
  type SpeechLanguage,
  type VoiceProblem,
} from "./listener";

// A session that ends this soon after starting, again and again, isn't listening.
const QUICK_END_MS = 1000;
const MAX_QUICK_ENDS = 5;

// The parts of the Web Speech API used here. TypeScript doesn't ship these types yet.
type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: { results: ArrayLike<RecognitionResult> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type RecognitionConstructor = new () => Recognition;

function recognitionConstructor(): RecognitionConstructor | null {
  const scope = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return scope.SpeechRecognition ?? scope.webkitSpeechRecognition ?? null;
}

export const webSpeechSupported = () =>
  typeof window !== "undefined" && recognitionConstructor() !== null;

// The browser's own recognition (Google in Chrome, Apple in Safari). It sends audio to
// that company's servers, so it only starts after the privacy notice is agreed to.
export function createWebSpeechListener(
  language: SpeechLanguage,
  events: ListenerEvents,
): Listener {
  let recognition: Recognition | null = null;
  let active = false;
  // Android ends a session after each phrase, so words from earlier sessions in this
  // turn are kept and joined with the current one.
  let kept = "";
  let current = "";
  let silence: ReturnType<typeof setTimeout> | undefined;
  let quickEnds = 0;

  const heard = () => `${kept} ${current}`.trim();

  const finish = () => {
    clearTimeout(silence);
    const text = heard();
    stop();
    // Always reported, even when empty, so the page knows to listen again.
    events.onTurn(text);
  };

  const fail = (problem: VoiceProblem) => {
    stop();
    events.onProblem(problem);
  };

  const begin = () => {
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      fail("unsupported");
      return;
    }
    const startedAt = Date.now();
    const session = new Constructor();
    recognition = session;
    session.lang = RECOGNITION_LANG[language];
    session.continuous = true;
    session.interimResults = true;
    session.onresult = ({ results }) => {
      quickEnds = 0;
      current = Array.from(results, (result) => result[0].transcript).join(" ");
      events.onHeard(heard());
      clearTimeout(silence);
      silence = setTimeout(finish, TURN_SILENCE_MS);
    };
    session.onerror = ({ error }) => {
      // Silence and our own stop are normal; it simply listens again.
      if (error === "no-speech" || error === "aborted") return;
      fail(
        error === "not-allowed" || error === "service-not-allowed"
          ? "denied"
          : "failed",
      );
    };
    // Browsers stop on their own after a while. Until the turn ends, start again,
    // but give up if it keeps ending at once, which means it can't listen.
    session.onend = () => {
      if (!active) return;
      quickEnds = Date.now() - startedAt < QUICK_END_MS ? quickEnds + 1 : 0;
      if (quickEnds >= MAX_QUICK_ENDS) {
        fail("failed");
        return;
      }
      kept = heard();
      current = "";
      begin();
    };
    try {
      session.start();
    } catch {
      fail("failed");
    }
  };

  const stop = () => {
    active = false;
    clearTimeout(silence);
    if (recognition) {
      recognition.onresult = null;
      recognition.onerror = null;
      recognition.onend = null;
      recognition.abort();
    }
    recognition = null;
  };

  return {
    start: () => {
      if (active) return;
      active = true;
      kept = "";
      current = "";
      quickEnds = 0;
      begin();
    },
    stop,
  };
}
