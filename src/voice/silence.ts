// Decides when someone has finished speaking: after they've said something, a pause
// this long ends the turn. Kept free of the browser so it can be tested.
export const TURN_SILENCE_MS = 2000;
// Microphone level (RMS, 0–1) above which we count it as speech, not room noise.
export const SPEECH_LEVEL = 0.02;

export type SilenceState = "waiting" | "speaking" | "done";

export function createSilenceDetector(
  silenceMs = TURN_SILENCE_MS,
  speechLevel = SPEECH_LEVEL,
) {
  let heardSpeech = false;
  let lastSpeechAt = 0;
  return {
    // Fed the current level and time; says whether the turn is over.
    feed(level: number, now: number): SilenceState {
      if (level >= speechLevel) {
        heardSpeech = true;
        lastSpeechAt = now;
        return "speaking";
      }
      if (!heardSpeech) return "waiting";
      return now - lastSpeechAt >= silenceMs ? "done" : "speaking";
    },
  };
}

// Root mean square of one frame of samples: how loud it is.
export function levelOf(samples: Float32Array) {
  let sum = 0;
  for (const sample of samples) sum += sample * sample;
  return samples.length ? Math.sqrt(sum / samples.length) : 0;
}
