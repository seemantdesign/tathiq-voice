"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { Message } from "@/flow/types";
import type { SpeechLanguage } from "@/voice/language";
import { cleanSpokenTurn, unspoken } from "@/voice/speakable";
import type { Listener, ListenerEvents, VoiceProblem } from "./listener";
import { speak, stopSpeaking, unlockSpeech } from "./speaker";
import { createWebSpeechListener, webSpeechSupported } from "./web-speech";
import { createWisprListener, recordingSupported } from "./wispr";

export type VoiceInput = "wispr" | "browser";
export type VoiceMode = "voice" | "text";
export type VoicePhase =
  "choose" | "listening" | "thinking" | "speaking" | "muted" | "tap";

type VoiceOptions = {
  input: VoiceInput;
  messages: Message[];
  // An answer is on its way, or waiting for Tathiq's reply.
  busy: boolean;
  // Agreed to the notice and the step takes a spoken answer, not only a tap.
  canListen: boolean;
  // The chat is on screen with nothing over it.
  active: boolean;
  send: (text: string) => boolean;
};

function createListener(
  input: VoiceInput,
  language: SpeechLanguage,
  events: ListenerEvents,
): Listener | null {
  if (input === "wispr") {
    return recordingSupported() ? createWisprListener(language, events) : null;
  }
  return webSpeechSupported()
    ? createWebSpeechListener(language, events)
    : null;
}

// One conversation, spoken or typed. This decides when Tathiq speaks and when it
// listens; every answer still goes through the chat's own send, like a typed one.
export function useVoice({
  input,
  messages,
  busy,
  canListen,
  active,
  send,
}: VoiceOptions) {
  const [language, setLanguage] = useState<SpeechLanguage | null>(null);
  const [mode, setMode] = useState<VoiceMode>("voice");
  const [transcript, setTranscript] = useState(false);
  const [muted, setMuted] = useState(false);
  const [spokenUpTo, setSpokenUpTo] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [heard, setHeard] = useState("");
  const [processing, setProcessing] = useState(false);
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  const sendRef = useRef(send);
  useEffect(() => {
    sendRef.current = send;
  }, [send]);

  const inVoice = language !== null && mode === "voice" && active;
  const lastId = messages.at(-1)?.id ?? null;
  // Worked out while rendering, so the microphone can never open while Tathiq still
  // has something to say.
  const toSay =
    inVoice && !busy ? unspoken(messages, spokenUpTo).join(" ") : "";
  const speaking = toSay !== "";

  useEffect(() => {
    if (!toSay) return;
    let current = true;
    void speak(toSay).then(() => {
      if (!current) return;
      setSaid(toSay);
      setSpokenUpTo(lastId);
    });
    return () => {
      current = false;
      stopSpeaking();
    };
  }, [toSay, lastId]);

  // Answering by tap while Tathiq talks counts as heard, so it isn't read again.
  // Updated while rendering, React's pattern for state that follows a prop.
  const [wasBusy, setWasBusy] = useState(busy);
  if (busy !== wasBusy) {
    setWasBusy(busy);
    if (busy) setSpokenUpTo(lastId);
  }

  const listening =
    inVoice &&
    canListen &&
    !muted &&
    !busy &&
    !speaking &&
    !processing &&
    problem === null;

  const fallBackToText = useCallback((reason: VoiceProblem) => {
    setProcessing(false);
    setHeard("");
    setProblem(reason);
    setMode("text");
  }, []);

  // The microphone is only open while it's the person's turn to speak.
  useEffect(() => {
    if (!listening || !language) return;
    const listener = createListener(input, language, {
      onHeard: setHeard,
      onProcessing: () => setProcessing(true),
      onTurn: (text) => {
        setProcessing(false);
        setHeard("");
        const answer = cleanSpokenTurn(text);
        if (answer) sendRef.current(answer);
      },
      onProblem: fallBackToText,
    });
    if (!listener) {
      queueMicrotask(() => fallBackToText("unsupported"));
      return;
    }
    listener.start();
    return () => listener.stop();
  }, [listening, language, input, fallBackToText]);

  const phase: VoicePhase =
    language === null
      ? "choose"
      : speaking
        ? "speaking"
        : busy || processing
          ? "thinking"
          : !canListen
            ? "tap"
            : muted
              ? "muted"
              : "listening";

  return {
    language,
    mode,
    transcript,
    muted,
    phase,
    // What Tathiq is saying, the words heard so far, or what Tathiq last said.
    caption: speaking ? toSay : phase === "listening" && heard ? heard : said,
    problem,
    // The tap that chooses a language also lets the browser speak.
    chooseLanguage: (chosen: SpeechLanguage) => {
      unlockSpeech();
      setLanguage(chosen);
    },
    toText: () => setMode("text"),
    toVoice: () => {
      // Back in voice, Tathiq repeats its latest line, so the person knows where they are.
      setSpokenUpTo(null);
      setProblem(null);
      setMode("voice");
    },
    toggleMute: () => setMuted((value) => !value),
    toggleTranscript: () => setTranscript((value) => !value),
  };
}
