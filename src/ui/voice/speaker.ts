// Tathiq's replies are read aloud by the browser's own voice. Replies are in English
// for now, so an Indian English voice is used whichever language was chosen.
const SPEECH_LANG = "en-IN";
// Some browsers never say a reading has ended, so it's assumed after this long.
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

export function speak(text: string): Promise<void> {
  if (!available()) return Promise.resolve();
  return new Promise((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = SPEECH_LANG;
    utterance.voice = voiceFor(SPEECH_LANG);
    const fallback = setTimeout(
      done,
      MIN_WAIT_MS + text.length * MS_PER_CHARACTER,
    );
    function done() {
      clearTimeout(fallback);
      resolve();
    }
    utterance.onend = done;
    utterance.onerror = done;
    speechSynthesis.speak(utterance);
  });
}

export function stopSpeaking() {
  if (available()) speechSynthesis.cancel();
}
