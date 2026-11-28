import type { SpeechLanguage } from "@/voice/language";

export type { SpeechLanguage };

// Why listening stopped, so the page can explain it and offer to try again.
export type VoiceProblem =
  "denied" | "unsupported" | "failed" | "key-not-set" | "limit";

export type ListenerEvents = {
  // Words heard so far in this turn, shown as the caption.
  onHeard: (text: string) => void;
  // The finished turn, after about 2 seconds of quiet. Sent like a typed answer.
  // It can be empty (nothing understood), and the page then listens again.
  onTurn: (text: string) => void;
  // A turn is being turned into text (recorded turns only).
  onProcessing: () => void;
  // How loud the person is right now, 0 to 1 (recorded turns only).
  onLevel: (loudness: number) => void;
  onProblem: (problem: VoiceProblem) => void;
};

export type Listener = { start: () => void; stop: () => void };

export const RECOGNITION_LANG: Record<SpeechLanguage, string> = {
  en: "en-IN",
  hi: "hi-IN",
};
