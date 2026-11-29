// Wispr Flow takes 16 kHz WAV, so a recording is resampled and wrapped before sending.
export const WAV_RATE = 16_000;

const BYTES_PER_SAMPLE = 2;
const HEADER_BYTES = 44;

// 16-bit mono PCM in a WAV container.
export function encodeWav(samples: Float32Array, sampleRate = WAV_RATE) {
  const dataBytes = samples.length * BYTES_PER_SAMPLE;
  const buffer = new ArrayBuffer(HEADER_BYTES + dataBytes);
  const view = new DataView(buffer);
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };
  text(0, "RIFF");
  view.setUint32(4, 36 + dataBytes, true);
  text(8, "WAVE");
  text(12, "fmt ");
  view.setUint32(16, 16, true); // size of the format block
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * BYTES_PER_SAMPLE, true);
  view.setUint16(32, BYTES_PER_SAMPLE, true);
  view.setUint16(34, 8 * BYTES_PER_SAMPLE, true);
  text(36, "data");
  view.setUint32(40, dataBytes, true);
  samples.forEach((sample, i) => {
    const clamped = Math.max(-1, Math.min(1, sample));
    view.setInt16(
      HEADER_BYTES + i * BYTES_PER_SAMPLE,
      clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff,
      true,
    );
  });
  return new Uint8Array(buffer);
}

export function toBase64(bytes: Uint8Array) {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

// Where the audio is in a WAV clip, or null if it isn't a WAV this can read.
function audioIn(wav: Uint8Array) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const text = (offset: number) =>
    String.fromCharCode(...wav.subarray(offset, offset + 4));
  if (wav.length < 12 || text(0) !== "RIFF" || text(8) !== "WAVE") return null;
  let blockAlign = 0;
  let sampleRate = 0;
  let bits = 0;
  // Walk the chunks to the audio data, reading the format on the way.
  for (let offset = 12; offset + 8 <= wav.length;) {
    const size = view.getUint32(offset + 4, true);
    if (text(offset) === "fmt ") {
      sampleRate = view.getUint32(offset + 12, true);
      blockAlign = view.getUint16(offset + 20, true);
      bits = view.getUint16(offset + 22, true);
    }
    if (text(offset) === "data") {
      if (!blockAlign || !sampleRate) return null;
      const start = offset + 8;
      return {
        view,
        sizeAt: offset + 4,
        start,
        end: Math.min(wav.length, start + size),
        size,
        sampleRate,
        blockAlign,
        bits,
      };
    }
    offset += 8 + size + (size % 2);
  }
  return null;
}

// Adds silence after a WAV clip. Speech services end right on the last syllable, and
// players can trim the very end, so the last word sounded cut off.
export function withSilenceAfter(wav: Uint8Array, silenceMs: number) {
  const audio = audioIn(wav);
  if (!audio) return wav;
  const extra =
    Math.round((audio.sampleRate * silenceMs) / 1000) * audio.blockAlign;
  const padded = new Uint8Array(audio.end + extra);
  padded.set(wav.subarray(0, audio.end));
  const out = new DataView(padded.buffer);
  out.setUint32(audio.sizeAt, audio.size + extra, true);
  out.setUint32(4, padded.length - 8, true);
  return padded;
}

// The voice sometimes ends a sentence with an audible breath out, about one clip in a
// hundred, which can sound like a small laugh. It's a short, soft, hiss-like sound
// after a pause. Words are voiced (a steady tone) and a soft last word is never this
// noisy, so only a sound like that, right at the end, is silenced.
const FRAME_MS = 20;
// Gaps shorter than this are within speech.
const WORD_GAP_MS = 200;
const BREATH = {
  minPauseMs: 150,
  maxLengthMs: 500,
  // Loudness against the loudest moment of the clip.
  maxLoudness: 0.35,
  // Share of samples that cross zero: high for hiss, low for a voice.
  minNoisiness: 0.18,
};
const SOUND_LEVEL = 0.05;

type Audio = NonNullable<ReturnType<typeof audioIn>>;

// The clip in 20ms frames: how loud each is, and how noisy (hiss crosses zero far
// more often than a voice). Only plain 16-bit mono, which is what the voice services
// send; null for anything else.
function framesOf(audio: Audio | null) {
  if (!audio || audio.bits !== 16 || audio.blockAlign !== 2) return null;
  const size = Math.round((audio.sampleRate * FRAME_MS) / 1000);
  const samples = (audio.end - audio.start) >> 1;
  const sample = (index: number) =>
    audio.view.getInt16(audio.start + 2 * index, true);
  const frames: { level: number; noisiness: number }[] = [];
  for (let from = 0; from + size <= samples; from += size) {
    let sum = 0;
    let crossings = 0;
    for (let k = from; k < from + size; k++) {
      const value = sample(k);
      sum += value * value;
      if (k > from && value >= 0 !== sample(k - 1) >= 0) crossings++;
    }
    frames.push({
      level: Math.sqrt(sum / size),
      noisiness: crossings / size,
    });
  }
  const peak = Math.max(0, ...frames.map(({ level }) => level));
  return peak ? { frames, size, peak } : null;
}

export function withoutTrailingBreath(wav: Uint8Array) {
  const audio = audioIn(wav);
  const measured = framesOf(audio);
  if (!audio || !measured) return wav;
  const { frames, size, peak } = measured;
  const runs: { from: number; to: number; loudest: number; noise: number }[] =
    [];
  frames.forEach(({ level, noisiness }, index) => {
    if (level <= peak * SOUND_LEVEL) return;
    const last = runs.at(-1);
    if (last && (index - last.to) * FRAME_MS <= WORD_GAP_MS) {
      last.to = index;
      last.loudest = Math.max(last.loudest, level);
      last.noise += noisiness;
    } else
      runs.push({ from: index, to: index, loudest: level, noise: noisiness });
  });
  const last = runs.at(-1);
  const before = runs.at(-2);
  if (!last || !before) return wav;
  const frameCount = last.to - last.from + 1;
  const isBreath =
    (last.from - before.to) * FRAME_MS >= BREATH.minPauseMs &&
    frameCount * FRAME_MS <= BREATH.maxLengthMs &&
    last.loudest <= peak * BREATH.maxLoudness &&
    last.noise / frameCount >= BREATH.minNoisiness;
  if (!isBreath) return wav;
  const quiet = new Uint8Array(wav);
  quiet.fill(0, audio.start + 2 * last.from * size, audio.end);
  return quiet;
}

// Some voices end a clip with most of a second of silence. With the pause added
// after each clip, that left long gaps between the parts of a reply, so the quiet end
// is cut back to just after the last sound first.
const KEEP_AFTER_LAST_SOUND_MS = 60;

export function withoutTrailingSilence(wav: Uint8Array) {
  const audio = audioIn(wav);
  const measured = framesOf(audio);
  if (!audio || !measured) return wav;
  const { frames, size, peak } = measured;
  let last = frames.length - 1;
  while (last >= 0 && frames[last].level <= peak * SOUND_LEVEL) last--;
  const keep = Math.round((audio.sampleRate * KEEP_AFTER_LAST_SOUND_MS) / 1000);
  const end = Math.min(audio.end, audio.start + 2 * ((last + 1) * size + keep));
  if (end >= audio.end) return wav;
  const cut = new Uint8Array(wav.subarray(0, end));
  const view = new DataView(cut.buffer);
  view.setUint32(audio.sizeAt, end - audio.start, true);
  view.setUint32(4, cut.length - 8, true);
  return cut;
}
