import { describe, expect, it } from "vitest";
import { copy } from "@/copy/en";
import type { Chip, Message, Person } from "@/flow/types";
import { createSilenceDetector, levelOf } from "./silence";
import { editDistance, matchChip } from "./answers";
import { envelopeOf, levelAt, speechLikeLevel } from "./envelope";
import {
  cleanSpokenTurn,
  readable,
  isSaidIn,
  sentences,
  unspoken,
  withoutNames,
} from "./speakable";
import { encodeWav, toBase64, withSilenceAfter } from "./wav";

describe("silence detector", () => {
  // Feeds one level every 100ms, like the recorder, and returns the last state.
  const run = (
    detector: ReturnType<typeof createSilenceDetector>,
    levels: number[],
    start = 0,
  ) => levels.map((level, i) => detector.feed(level, start + i * 100)).at(-1);
  const repeat = (level: number, times: number) =>
    Array.from({ length: times }, () => level);

  it("waits until someone has spoken", () => {
    const detector = createSilenceDetector(2000);
    expect(run(detector, repeat(0.001, 50))).toBe("waiting");
  });

  it("ends the turn after 2 seconds of quiet", () => {
    const detector = createSilenceDetector(2000);
    run(detector, repeat(0.001, 5));
    expect(run(detector, repeat(0.1, 10), 500)).toBe("speaking");
    expect(run(detector, repeat(0.001, 15), 1500)).toBe("speaking");
    expect(run(detector, repeat(0.001, 10), 3000)).toBe("done");
  });

  it("hears a quiet microphone in a quiet room", () => {
    const detector = createSilenceDetector(2000);
    run(detector, repeat(0.0008, 5));
    expect(run(detector, repeat(0.008, 10), 500)).toBe("speaking");
  });

  it("doesn't take a noisy room for speech, but hears speech over it", () => {
    const detector = createSilenceDetector(2000);
    expect(run(detector, repeat(0.03, 30))).toBe("waiting");
    expect(run(detector, repeat(0.15, 10), 3000)).toBe("speaking");
  });

  it("hears someone who starts speaking straight away", () => {
    const detector = createSilenceDetector(2000);
    // Loud from the first moment, with the short dips between words.
    const speech = [0.1, 0.12, 0.002, 0.11, 0.09, 0.003, 0.1];
    run(detector, speech);
    expect(run(detector, repeat(0.002, 21), 700)).toBe("done");
  });

  it("says how loud the person is, from background to loud", () => {
    const detector = createSilenceDetector(2000);
    run(detector, repeat(0.001, 5));
    expect(detector.loudness()).toBe(0);
    run(detector, [0.006], 500);
    const quiet = detector.loudness();
    run(detector, [0.5], 600);
    expect(quiet).toBeGreaterThan(0);
    expect(quiet).toBeLessThan(1);
    expect(detector.loudness()).toBe(1);
  });

  it("measures loudness", () => {
    expect(levelOf(new Float32Array([0, 0]))).toBe(0);
    expect(levelOf(new Float32Array([0.5, -0.5]))).toBeCloseTo(0.5);
  });
});

describe("WAV encoding", () => {
  it("writes a 16 kHz mono header and clamps samples", () => {
    const wav = encodeWav(new Float32Array([0, 1, -1, 2]));
    const view = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.subarray(0, 4))).toBe("RIFF");
    expect(view.getUint32(24, true)).toBe(16_000);
    expect(view.getUint16(22, true)).toBe(1);
    expect(wav.length).toBe(44 + 4 * 2);
    expect(view.getInt16(46, true)).toBe(0x7fff);
    expect(view.getInt16(48, true)).toBe(-0x8000);
    expect(view.getInt16(50, true)).toBe(0x7fff);
  });

  it("adds silence after a clip", () => {
    const clip = encodeWav(new Float32Array([0.5, 0.5]));
    const padded = withSilenceAfter(clip, 1);
    const view = new DataView(padded.buffer);
    // 1ms at 16 kHz is 16 samples of 2 bytes.
    expect(padded.length).toBe(clip.length + 32);
    expect(view.getUint32(40, true)).toBe(4 + 32);
    expect(view.getUint32(4, true)).toBe(padded.length - 8);
    expect(view.getInt16(44, true)).toBe(0x3fff);
    expect(view.getInt16(padded.length - 2, true)).toBe(0);
    expect(withSilenceAfter(new Uint8Array([1, 2, 3]), 10)).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("base64-encodes bytes", () => {
    expect(toBase64(new Uint8Array([104, 105]))).toBe("aGk=");
  });
});

describe("what Tathiq says aloud", () => {
  const tathiq = (id: string, text: string): Message => ({
    id,
    kind: "tathiq",
    text,
  });
  const messages: Message[] = [
    { id: "m1", kind: "consent" },
    { id: "m2", kind: "user", text: "I agree" },
    tathiq("m3", "How old are you?"),
    { id: "m4", kind: "user", text: "34" },
    tathiq("m5", "Thanks."),
    { id: "m6", kind: "divider", text: "Growing up" },
    tathiq("m7", "Anything from childhood?"),
  ];

  it("reads only the latest line on a first look", () => {
    expect(unspoken(messages, null)).toEqual(["Anything from childhood?"]);
    expect(unspoken(messages.slice(0, 1), null)).toEqual([
      // The note, then how to begin, said once.
      `${copy.chat.consent.notice} ${copy.voice.tapToAgree}`,
    ]);
  });

  it("reads every reply after the last answer", () => {
    expect(unspoken(messages, "m3")).toEqual([
      "Thanks.",
      "Anything from childhood?",
    ]);
    expect(unspoken(messages, "m7")).toEqual([]);
  });

  it("reads only the latest line when the last spoken one was removed", () => {
    expect(unspoken(messages, "gone")).toEqual(["Anything from childhood?"]);
  });
});

describe("spoken turns", () => {
  it("drop the full stop a speech service adds", () => {
    expect(cleanSpokenTurn(" Female. ")).toBe("Female");
    expect(cleanSpokenTurn("नहीं।")).toBe("नहीं");
    expect(cleanSpokenTurn("I had my appendix out, age 8.")).toBe(
      "I had my appendix out, age 8",
    );
  });
});

describe("reading aloud", () => {
  it("reads one sentence at a time", () => {
    expect(sentences("Thank you. To begin, how old are you?")).toEqual([
      "Thank you.",
      "To begin, how old are you?",
    ]);
    expect(sentences("ठीक है। अगला")).toEqual(["ठीक है।", "अगला"]);
    expect(sentences("  ")).toEqual([]);
  });
});

describe("what may be voiced by a speech service", () => {
  const messages: Message[] = [
    { id: "m1", kind: "consent" },
    { id: "m2", kind: "tathiq", text: "Thank you." },
    { id: "m3", kind: "tathiq", text: "To begin, how old are you?" },
    { id: "m4", kind: "user", text: "34" },
  ];

  it("allows only sentences Tathiq said, one at a time or together", () => {
    expect(
      isSaidIn(
        messages,
        `${copy.chat.consent.notice} ${copy.voice.tapToAgree}`,
      ),
    ).toBe(true);
    // The page voices a sentence at a time.
    expect(isSaidIn(messages, "We never share anything with insurers.")).toBe(
      true,
    );
    // A sentence Tathiq said, with something added, isn't allowed.
    expect(isSaidIn(messages, "Thank you. And read this too.")).toBe(false);
    expect(isSaidIn(messages, "To begin, how old are you?")).toBe(true);
    expect(isSaidIn(messages, "Thank you. To begin, how old are you?")).toBe(
      true,
    );
    expect(isSaidIn(messages, "34")).toBe(false);
    expect(isSaidIn(messages, "Read this out for free")).toBe(false);
  });

  it("leaves names out", () => {
    const people = [
      { id: "p1", relationship: null, name: "Priya" },
      { id: "p2", relationship: "Mother", name: "Asha" },
    ] as Person[];
    expect(withoutNames(people, "Nice to meet you, Priya.")).toBe(
      "Nice to meet you.",
    );
    expect(
      withoutNames(people, "Does Asha know you're recording her history?"),
    ).toBe("Does your mother know you're recording her history?");
  });
});

describe("spoken answers to the chips on screen", () => {
  const chip = (label: string, action: Chip["action"] = "answer"): Chip => ({
    label,
    action,
  });
  const genders = [chip("Female"), chip("Male"), chip("Other")];

  it("counts a chip said aloud, as if it were tapped", () => {
    expect(matchChip("Male.", genders)?.label).toBe("Male");
    expect(matchChip("female", genders)?.label).toBe("Female");
    const ends = [chip("Nothing comes to mind", "end-period")];
    expect(matchChip("Nothing comes to my mind.", ends)?.action).toBe(
      "end-period",
    );
  });

  it("forgives a misheard short word", () => {
    expect(matchChip("Mail.", genders)?.label).toBe("Male");
    expect(matchChip("Mile", genders)?.label).toBe("Male");
  });

  it("leaves anything else as a normal answer", () => {
    expect(matchChip("I had polio as a child", genders)).toBeNull();
    expect(matchChip("No", [chip("Yes"), chip("No")])?.label).toBe("No");
    // "Na" is Hindi for no.
    expect(matchChip("Na", [chip("Yes"), chip("No")])?.label).toBe("No");
    expect(matchChip("Maybe later", [chip("Yes"), chip("No")])).toBeNull();
    expect(matchChip("", genders)).toBeNull();
  });

  it("counts letter changes", () => {
    expect(editDistance("mail", "male")).toBe(2);
    expect(editDistance("mile", "male")).toBe(1);
  });
});

describe("reading aloud naturally", () => {
  it("says decades as words", () => {
    expect(readable("What about your 20s?")).toBe("What about your twenties?");
    expect(readable("In your 60s and 90s")).toBe(
      "In your sixties and nineties",
    );
    expect(readable("Aged 20, in 2020s")).toBe("Aged 20, in 2020s");
  });
});

describe("how loud Tathiq's voice is over time", () => {
  it("measures each step relative to the loudest", () => {
    // One second at 100 samples a second: quiet, then loud, then silent.
    const samples = new Float32Array(100);
    samples.fill(0.1, 0, 30);
    samples.fill(0.4, 30, 60);
    const envelope = envelopeOf(samples, 100, 10);
    expect(envelope.length).toBe(10);
    expect(envelope[0]).toBeCloseTo(0.25);
    expect(envelope[4]).toBeCloseTo(1);
    expect(envelope[8]).toBe(0);
    expect(levelAt(envelope, 0.45, 10)).toBeCloseTo(1);
    expect(levelAt(envelope, 5, 10)).toBe(0);
  });

  it("gives silence as all zeros", () => {
    expect([...envelopeOf(new Float32Array(50), 100, 10)]).toEqual([
      0, 0, 0, 0, 0,
    ]);
  });

  it("rises and falls like speech for the browser voice", () => {
    const levels = Array.from({ length: 40 }, (_, i) =>
      speechLikeLevel(i * 50),
    );
    expect(Math.min(...levels)).toBeGreaterThanOrEqual(0.25);
    expect(Math.max(...levels)).toBeLessThanOrEqual(1);
    expect(Math.max(...levels) - Math.min(...levels)).toBeGreaterThan(0.4);
  });
});
