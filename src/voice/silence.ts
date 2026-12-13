// Decides when someone has finished speaking: after they've said something, a pause
// this long ends the turn. Kept free of the browser so it can be tested.
export const TURN_SILENCE_MS = 2000;
// Microphones differ a lot in loudness, so speech is judged against the room's own
// background level, never a fixed level. It must be this many times the background,
// and never below a whisper-quiet minimum (RMS, 0–1).
const SPEECH_OVER_BACKGROUND = 3;
const MIN_SPEECH_LEVEL = 0.004;
// The background follows a quieter moment at once, and drifts up only slowly, so
// someone talking without pause doesn't become "background" themselves.
const BACKGROUND_RISE = 0.01;
// How far above the speech level counts as "fully loud" for the orb.
const LOUD_OVER_SPEECH = 4;
// In a busy room, other people's voices keep the level above the background, so a turn
// would never end. Once someone has spoken, sound well below their own typical
// loudness also counts as a pause: a close microphone hears its speaker far louder
// than the room. Judged against their average, so one loud word can't cut them off.
const PAUSE_UNDER_OWN_VOICE = 0.3;
// Frames of their speech needed before their own loudness is trusted.
const OWN_VOICE_FRAMES = 5;

export type SilenceState = "waiting" | "speaking" | "done";

export function createSilenceDetector(silenceMs = TURN_SILENCE_MS) {
  let background: number | null = null;
  let heardSpeech = false;
  let lastSpeechAt = 0;
  let loudness = 0;
  let ownVoiceTotal = 0;
  let ownVoiceFrames = 0;
  return {
    // How loud the latest level was, from 0 (background) to 1 (clearly loud speech),
    // so the page can show that it hears the person.
    loudness: () => loudness,
    // Fed the current level and time; says whether the turn is over.
    feed(level: number, now: number): SilenceState {
      background =
        background === null || level < background
          ? level
          : background + (level - background) * BACKGROUND_RISE;
      const speechLevel = Math.max(
        MIN_SPEECH_LEVEL,
        background * SPEECH_OVER_BACKGROUND,
      );
      loudness = Math.min(
        1,
        Math.max(0, (level - background) / (speechLevel * LOUD_OVER_SPEECH)),
      );
      const ownVoice =
        ownVoiceFrames >= OWN_VOICE_FRAMES ? ownVoiceTotal / ownVoiceFrames : 0;
      const pauseBelow = Math.max(
        speechLevel,
        ownVoice * PAUSE_UNDER_OWN_VOICE,
      );
      if (level >= pauseBelow) {
        heardSpeech = true;
        lastSpeechAt = now;
        ownVoiceTotal += level;
        ownVoiceFrames += 1;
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
