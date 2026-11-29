// How loud a voice is over time, so the orb can move with Tathiq as it speaks.

export const ENVELOPE_STEPS_PER_SECOND = 30;

// Loudness of each step of a clip, from 0 to 1, relative to its loudest moment, so a
// quiet recording moves the orb as much as a loud one.
export function envelopeOf(
  samples: Float32Array,
  sampleRate: number,
  stepsPerSecond = ENVELOPE_STEPS_PER_SECOND,
) {
  const step = Math.max(1, Math.floor(sampleRate / stepsPerSecond));
  const steps = new Float32Array(Math.ceil(samples.length / step));
  let loudest = 0;
  for (let i = 0; i < steps.length; i++) {
    let sum = 0;
    const end = Math.min(samples.length, (i + 1) * step);
    for (let j = i * step; j < end; j++) sum += samples[j] * samples[j];
    steps[i] = Math.sqrt(sum / Math.max(1, end - i * step));
    loudest = Math.max(loudest, steps[i]);
  }
  if (loudest > 0) for (let i = 0; i < steps.length; i++) steps[i] /= loudest;
  return steps;
}

// The loudness at a moment of playback.
export function levelAt(
  envelope: Float32Array,
  seconds: number,
  stepsPerSecond = ENVELOPE_STEPS_PER_SECOND,
) {
  return envelope[Math.floor(seconds * stepsPerSecond)] ?? 0;
}

// The browser's own voice gives no sound to measure, so the orb moves in a speech-like
// rhythm instead: about four syllables a second, with phrases rising and falling.
export function speechLikeLevel(ms: number) {
  const syllables = Math.abs(Math.sin((ms / 1000) * Math.PI * 4.2));
  const phrase = 0.6 + 0.4 * Math.sin((ms / 1000) * Math.PI * 0.9);
  return Math.min(1, 0.25 + 0.75 * Math.pow(syllables, 0.7) * phrase);
}
