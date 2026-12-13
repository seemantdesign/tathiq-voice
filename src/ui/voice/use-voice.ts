"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { Answer, Chip, Message } from "@/flow/types";
import { hintsFor, matchChip } from "@/voice/answers";
import type { SpeechLanguage } from "@/voice/language";
import { cleanSpokenTurn, unspoken } from "@/voice/speakable";
import type { Listener, ListenerEvents, VoiceProblem } from "./listener";
import { speak, stopSpeaking, unlockSpeech, type VoiceOutput } from "./speaker";
import { createWebSpeechListener, webSpeechSupported } from "./web-speech";
import {
  askForMicrophone,
  closeMicrophone,
  createRecordingListener,
  openMicrophone,
  recordingSupported,
  watchMicrophoneAccess,
  type MicrophoneAccess,
} from "./recorder";

// Recorded and sent to this app's server: to Wispr Flow first ("wispr"), or straight
// to its backups, Sarvam then Azure ("service"). Otherwise the browser's own.
export type VoiceInput = "wispr" | "service" | "browser";
export type { VoiceOutput };

// With the browser's recognition, how strongly and for how long a new word pulses the
// orb.
const WORD_PULSE = 0.8;
const WORD_PULSE_MS = 250;

// The longest answer sent, timed from the first word. Sarvam's quick speech-to-text
// refuses anything over 30s (Wispr and Azure take 60s), and a turn also carries a
// moment from before the first word, so each stops a few seconds short of its limit.
const MAX_TURN_MS = { wispr: 57_000, service: 27_000 };
export type VoiceMode = "voice" | "text";
export type VoicePhase =
  "choose" | "listening" | "thinking" | "speaking" | "muted" | "tap";

type VoiceOptions = {
  input: VoiceInput;
  output: VoiceOutput;
  messages: Message[];
  // An answer is on its way, or waiting for Tathiq's reply.
  busy: boolean;
  // Agreed to the notice and the step takes a spoken answer, not only a tap.
  canListen: boolean;
  // The chat is on screen with nothing over it.
  active: boolean;
  // The answer chips on screen. Saying one counts as tapping it.
  chips: Chip[];
  // Other buttons that can be said, such as "Review your declaration".
  buttons: { label: string; run: () => void }[];
  send: (answer: Answer) => boolean;
};

function subscribeToVisibility(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

function createListener(
  input: VoiceInput,
  language: SpeechLanguage,
  events: ListenerEvents,
  hints: string[],
): Listener | null {
  if (input !== "browser") {
    return recordingSupported()
      ? createRecordingListener(language, events, MAX_TURN_MS[input], hints)
      : null;
  }
  return webSpeechSupported()
    ? createWebSpeechListener(language, events)
    : null;
}

// One conversation, spoken or typed. This decides when Tathiq speaks and when it
// listens; every answer still goes through the chat's own send, like a typed one.
export function useVoice({
  input,
  output,
  messages,
  busy,
  canListen,
  active,
  chips,
  buttons,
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
  // The hands-free demo with sound: Tathiq speaks, the microphone stays closed, and
  // the made-up person's spoken line is shown as it's heard.
  const [demo, setDemo] = useState(false);
  const [demoHeard, setDemoHeard] = useState("");
  // Until the browser's "Allow microphone?" box is answered, nothing can be heard,
  // so the page says so instead of "Listening".
  const [micAccess, setMicAccess] = useState<MicrophoneAccess>("unknown");
  useEffect(() => watchMicrophoneAccess(setMicAccess), []);
  // How loud the person is, updated ten times a second. Kept out of state so the
  // whole chat doesn't redraw; the orb reads it on each animation frame.
  const voiceLevel = useRef(0);
  const [problem, setProblem] = useState<VoiceProblem | null>(null);
  // Counts turns that weren't sent (nothing understood, or the send was refused),
  // so the microphone opens again instead of staying silently closed.
  const [retries, setRetries] = useState(0);
  const visible = useSyncExternalStore(
    subscribeToVisibility,
    () => document.visibilityState === "visible",
    () => true,
  );
  const sendRef = useRef(send);
  const chipsRef = useRef(chips);
  const buttonsRef = useRef(buttons);
  useEffect(() => {
    sendRef.current = send;
    chipsRef.current = chips;
    buttonsRef.current = buttons;
  }, [send, chips, buttons]);

  // A hidden tab neither speaks nor listens.
  const inVoice = language !== null && mode === "voice" && active && visible;
  const lastId = messages.at(-1)?.id ?? null;
  // Worked out while rendering, so the microphone can never open while Tathiq still
  // has something to say.
  const toSay =
    inVoice && !busy ? unspoken(messages, spokenUpTo).join(" ") : "";
  const speaking = toSay !== "";
  // The sound has started. Until then (while the audio is fetched) it's "Thinking".
  const [audibleText, setAudibleText] = useState<string | null>(null);
  const audible = speaking && audibleText === toSay;
  // How many parts of this text were read in full, so leaving the page mid-way and
  // coming back carries on from there instead of reading it all again.
  const readSoFar = useRef<{ text: string; parts: number }>({
    text: "",
    parts: 0,
  });

  useEffect(() => {
    if (!toSay) return;
    let current = true;
    const started = () => {
      if (current) setAudibleText(toSay);
    };
    if (readSoFar.current.text !== toSay) {
      readSoFar.current = { text: toSay, parts: 0 };
    }
    const partRead = () => {
      if (readSoFar.current.text === toSay) readSoFar.current.parts += 1;
    };
    const from = readSoFar.current.parts;
    void speak(toSay, () => current, output, started, from, partRead).then(
      () => {
        if (!current) return;
        setSaid(toSay);
        setSpokenUpTo(lastId);
      },
    );
    return () => {
      current = false;
      stopSpeaking();
    };
  }, [toSay, lastId, output]);

  // Answering by tap while Tathiq talks counts as heard, so it isn't read again.
  // Updated while rendering, React's pattern for state that follows a prop.
  const [wasBusy, setWasBusy] = useState(busy);
  if (busy !== wasBusy) {
    setWasBusy(busy);
    if (busy) setSpokenUpTo(lastId);
  }

  // Stays true while a Wispr turn is being transcribed, so that listener lives on
  // to deliver it. Stopping it (such as switching to typing) drops the turn.
  const listening =
    inVoice && canListen && !muted && !busy && !speaking && problem === null;

  const fallBackToText = useCallback((reason: VoiceProblem) => {
    setProcessing(false);
    setHeard("");
    setProblem(reason);
    setMode("text");
  }, []);

  // Everything on screen that can be answered by saying it.
  const sayable = useCallback(
    (): Chip[] => [
      ...chipsRef.current,
      ...buttonsRef.current.map(({ label }) => ({
        label,
        action: "answer" as const,
      })),
    ],
    [],
  );

  // With a recording service, one microphone stays open through the conversation, so
  // each answer is caught from its first word. It closes when muted, when typing, when
  // the tab is hidden, and before the privacy note is agreed to.
  const warm = inVoice && canListen && !muted && input !== "browser";
  useEffect(() => {
    if (!warm) return;
    void openMicrophone().catch(() => undefined);
    return () => closeMicrophone();
  }, [warm]);

  // The microphone is only open while it's the person's turn to speak.
  useEffect(() => {
    if (!listening || !language) return;
    let pulseTimer: ReturnType<typeof setTimeout> | undefined;
    const listener = createListener(
      input,
      language,
      {
        onHeard: (words) => {
          setHeard(words);
          // The browser's recognition gives words, not loudness, so each new word
          // makes the orb pulse.
          if (input === "browser") {
            voiceLevel.current = WORD_PULSE;
            clearTimeout(pulseTimer);
            pulseTimer = setTimeout(() => {
              voiceLevel.current = 0;
            }, WORD_PULSE_MS);
          }
        },
        onLevel: (loudness) => {
          voiceLevel.current = loudness;
        },
        onProcessing: () => setProcessing(true),
        onTurn: (text) => {
          setProcessing(false);
          setHeard("");
          const answer = cleanSpokenTurn(text);
          const chip = matchChip(answer, sayable());
          const button = buttonsRef.current.find(
            ({ label }) => label === chip?.label,
          );
          if (button) {
            button.run();
            return;
          }
          const sent =
            answer !== "" &&
            sendRef.current(
              chip
                ? { text: chip.label, action: chip.action }
                : { text: answer },
            );
          if (!sent) {
            setRetries((count) => count + 1);
          }
        },
        onProblem: fallBackToText,
      },
      hintsFor(sayable()),
    );
    if (!listener) {
      queueMicrotask(() => fallBackToText("unsupported"));
      return;
    }
    listener.start();
    return () => {
      clearTimeout(pulseTimer);
      listener.stop();
      voiceLevel.current = 0;
      // A turn dropped mid-transcription mustn't leave the orb "Thinking".
      setProcessing(false);
    };
  }, [listening, language, input, fallBackToText, retries, sayable]);

  const phase: VoicePhase =
    language === null
      ? "choose"
      : speaking
        ? audible
          ? "speaking"
          : "thinking"
        : busy || processing
          ? "thinking"
          : !canListen
            ? "tap"
            : muted && !demo
              ? "muted"
              : "listening";

  return {
    language,
    mode,
    transcript,
    muted,
    phase,
    // What Tathiq is saying, the words heard so far, or what Tathiq last said.
    caption: speaking
      ? toSay
      : phase === "listening" && (heard || demoHeard)
        ? heard || demoHeard
        : said,
    problem,
    // The pause ended and the turn is being turned into text.
    processing,
    voiceLevel,
    // Waiting for the browser's microphone permission.
    waitingForMic: listening && micAccess === "prompt",
    // The tap that chooses a language also lets the browser speak, and asks for the
    // microphone at a moment people will notice.
    chooseLanguage: (chosen: SpeechLanguage) => {
      unlockSpeech(output);
      // A blocked microphone is said straight away, not once listening starts.
      void askForMicrophone().then((answer) => {
        if (answer === "blocked") fallBackToText("denied");
      });
      setLanguage(chosen);
    },
    toText: () => setMode("text"),
    // Tathiq is still reading something aloud.
    speaking,
    // Called from the tap that turns on the demo's sound, which lets the browser play
    // it. The microphone is never asked for: the demo's lines come from the page.
    startDemo: () => {
      unlockSpeech(output);
      setDemo(true);
      setMuted(true);
      setProblem(null);
      setMode("voice");
      setLanguage("en");
    },
    // The demo person's line, shown while it plays, and the orb moving with it.
    showDemoLine: (text: string, level: number) => {
      setDemoHeard(text);
      voiceLevel.current = level;
    },
    toVoice: () => {
      // Back in voice, Tathiq repeats its latest line in full, so the person knows where
      // they are.
      readSoFar.current = { text: "", parts: 0 };
      setSpokenUpTo(null);
      setProblem(null);
      setMode("voice");
    },
    toggleMute: () => setMuted((value) => !value),
    toggleTranscript: () => setTranscript((value) => !value),
  };
}
