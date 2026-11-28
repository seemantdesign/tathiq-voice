import { TURN_SILENCE_MS } from "@/voice/silence";
import {
  RECOGNITION_LANG,
  type Listener,
  type ListenerEvents,
  type SpeechLanguage,
} from "./listener";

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
  let heard = "";
  let silence: ReturnType<typeof setTimeout> | undefined;

  const finish = () => {
    clearTimeout(silence);
    const text = heard.trim();
    stop();
    if (text) events.onTurn(text);
  };

  const begin = () => {
    const Constructor = recognitionConstructor();
    if (!Constructor) {
      events.onProblem("unsupported");
      return;
    }
    recognition = new Constructor();
    recognition.lang = RECOGNITION_LANG[language];
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = ({ results }) => {
      heard = Array.from(results, (result) => result[0].transcript).join(" ");
      events.onHeard(heard.trim());
      clearTimeout(silence);
      silence = setTimeout(finish, TURN_SILENCE_MS);
    };
    recognition.onerror = ({ error }) => {
      if (error === "not-allowed" || error === "service-not-allowed") {
        active = false;
        events.onProblem("denied");
      } else if (error === "network" || error === "audio-capture") {
        active = false;
        events.onProblem("failed");
      }
      // "no-speech" and "aborted" are normal: it simply listens again.
    };
    // Browsers stop on their own after a while. Until the turn ends, start again.
    recognition.onend = () => {
      if (active) begin();
    };
    try {
      recognition.start();
    } catch {
      active = false;
      events.onProblem("failed");
    }
  };

  const stop = () => {
    active = false;
    clearTimeout(silence);
    recognition?.abort();
    recognition = null;
  };

  return {
    start: () => {
      if (active) return;
      active = true;
      heard = "";
      begin();
    },
    stop,
  };
}
