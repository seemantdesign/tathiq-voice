import { sentences } from "@/voice/speakable";

// Tathiq's replies are read aloud by the browser's own voice. Replies are in English
// for now, so an Indian English voice is used whichever language was chosen.
const SPEECH_LANG = "en-IN";
// If a reading never starts (no voice, or blocked), give up after this long.
const START_WAIT_MS = 3000;
// Some browsers never say a reading has ended. Once it has run this long it's
// cancelled, never just assumed over, so the mic can't open while it still talks.
const MS_PER_CHARACTER = 90;
const MIN_WAIT_MS = 1500;

const available = () =>
  typeof window !== "undefined" && "speechSynthesis" in window;

function voiceFor(lang: string) {
  const voices = speechSynthesis.getVoices();
  return (
    voices.find((voice) => voice.lang === lang) ??
    voices.find((voice) => voice.lang.startsWith(lang.slice(0, 2))) ??
    null
  );
}

// Browsers only allow speech that starts from a tap, so the language tap says nothing,
// quietly, to unlock it for the rest of the visit.
export function unlockSpeech() {
  if (!available()) return;
  const silent = new SpeechSynthesisUtterance(" ");
  silent.volume = 0;
  speechSynthesis.speak(silent);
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

export async function speak(text: string, stillWanted: () => boolean) {
  if (!available()) return;
  // Chrome stops long readings part-way without saying so, so each sentence is read
  // on its own.
  for (const sentence of sentences(text)) {
    if (!stillWanted()) return;
    await speakOne(sentence);
  }
}

export function stopSpeaking() {
  if (available()) speechSynthesis.cancel();
}
