"use client";

import { DEMO_LINES, type DemoLine } from "@/flow/demo";

// The orb moves while the demo person speaks: two levels, swapped this often.
const PULSE_MS = 180;
const PULSE_LEVELS = [0.7, 0.25];

function asBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function play(blob: Blob, onPulse: (level: number) => void): Promise<void> {
  const url = URL.createObjectURL(blob);
  const audio = new Audio(url);
  let beat = 0;
  const pulse = window.setInterval(() => {
    onPulse(PULSE_LEVELS[beat++ % PULSE_LEVELS.length]);
  }, PULSE_MS);
  return new Promise<void>((resolve) => {
    const done = () => {
      window.clearInterval(pulse);
      onPulse(0);
      URL.revokeObjectURL(url);
      resolve();
    };
    audio.onended = done;
    audio.onerror = done;
    audio.play().catch(done);
  });
}

// Plays the demo person's line in a second Indian voice, then sends that same audio
// through the real listening, as a microphone turn would be. Returns what was heard,
// or the line as written if speaking or listening failed, so the demo carries on.
export async function sayDemoLine(
  line: DemoLine,
  hints: string[],
  show: (text: string, level: number) => void,
): Promise<string> {
  const written = DEMO_LINES[line];
  try {
    const voiced = await fetch("/api/demo-voice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ line }),
    });
    if (!voiced.ok) return written;
    const audio = await voiced.blob();
    await play(audio, (level) => show("", level));
    const heard = await fetch("/api/transcribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        audio: await asBase64(audio),
        language: "en",
        hints,
      }),
    });
    if (!heard.ok) return written;
    const { text } = (await heard.json()) as { text?: string };
    return text?.trim() || written;
  } catch {
    return written;
  } finally {
    show("", 0);
  }
}
