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

// Adds silence after a WAV clip. Speech services end right on the last syllable, and
// players can trim the very end, so the last word sounded cut off.
export function withSilenceAfter(wav: Uint8Array, silenceMs: number) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.byteLength);
  const text = (offset: number) =>
    String.fromCharCode(...wav.subarray(offset, offset + 4));
  if (text(0) !== "RIFF" || text(8) !== "WAVE") return wav;
  let blockAlign = 0;
  let sampleRate = 0;
  // Walk the chunks to the audio data, reading the format on the way.
  for (let offset = 12; offset + 8 <= wav.length;) {
    const size = view.getUint32(offset + 4, true);
    if (text(offset) === "fmt ") {
      sampleRate = view.getUint32(offset + 12, true);
      blockAlign = view.getUint16(offset + 20, true);
    }
    if (text(offset) === "data") {
      if (!blockAlign || !sampleRate) return wav;
      const extra = Math.round((sampleRate * silenceMs) / 1000) * blockAlign;
      const dataEnd = Math.min(wav.length, offset + 8 + size);
      const padded = new Uint8Array(dataEnd + extra);
      padded.set(wav.subarray(0, dataEnd));
      const out = new DataView(padded.buffer);
      out.setUint32(offset + 4, size + extra, true);
      out.setUint32(4, padded.length - 8, true);
      return padded;
    }
    offset += 8 + size + (size % 2);
  }
  return wav;
}
