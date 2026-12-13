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
  speechParts,
  unspoken,
  withoutNames,
} from "./speakable";
import {
  encodeWav,
  toBase64,
  withoutTrailingBreath,
  withoutTrailingSilence,
  withSilenceAfter,
} from "./wav";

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

  it("ends the turn in a busy room once their own voice stops", () => {
    const detector = createSilenceDetector(2000);
    // Quiet moments, then other people talking nearby, well above the background.
    run(detector, repeat(0.005, 5));
    const chatter = [0.02, 0.035, 0.025, 0.04, 0.03];
    // Their own voice, close to the microphone.
    expect(run(detector, repeat(0.2, 10), 500)).toBe("speaking");
    // Only the room's chatter now: after 2 seconds the turn is over.
    const room = Array.from({ length: 25 }, (_, i) => chatter[i % 5]);
    expect(run(detector, room, 1500)).toBe("done");
  });

  it("doesn't end the turn on a softer word in the middle of speaking", () => {
    const detector = createSilenceDetector(2000);
    run(detector, repeat(0.005, 5));
    const speech = [0.2, 0.25, 0.12, 0.08, 0.22, 0.1, 0.07, 0.2];
    const states = [...speech, ...speech, ...speech].map((level, i) =>
      detector.feed(level, 500 + i * 100),
    );
    expect(states.every((state) => state === "speaking")).toBe(true);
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

  describe("a breath out after the last word", () => {
    const RATE = 22_050;
    const tone = (seconds: number, loudness: number) =>
      Array.from(
        { length: Math.round(RATE * seconds) },
        (_, i) => loudness * Math.sin((2 * Math.PI * 180 * i) / RATE),
      );
    // Deterministic hiss: alternating signs, so it crosses zero constantly.
    const hiss = (seconds: number, loudness: number) =>
      Array.from(
        { length: Math.round(RATE * seconds) },
        (_, i) => loudness * (i % 2 ? 1 : -1) * (0.5 + ((i * 7919) % 50) / 100),
      );
    const clip = (...parts: number[][]) =>
      encodeWav(new Float32Array(parts.flat()), RATE);
    const lastSamples = (wav: Uint8Array) =>
      Array.from(new Int16Array(wav.slice(wav.length - 2000).buffer), Math.abs);

    it("is silenced", () => {
      const wav = clip(tone(1, 0.8), tone(0.3, 0), hiss(0.2, 0.12));
      expect(Math.max(...lastSamples(wav))).toBeGreaterThan(0);
      expect(Math.max(...lastSamples(withoutTrailingBreath(wav)))).toBe(0);
    });

    it("keeps a real last word, loud or soft", () => {
      const loud = clip(tone(1, 0.8), tone(0.3, 0), tone(0.3, 0.8));
      expect(withoutTrailingBreath(loud)).toEqual(loud);
      const soft = clip(tone(1, 0.8), tone(0.3, 0), tone(0.2, 0.12));
      expect(withoutTrailingBreath(soft)).toEqual(soft);
    });

    it("cuts a long quiet ending back to just after the last sound", () => {
      const long = clip(tone(1, 0.8), tone(0.85, 0));
      const cut = withoutTrailingSilence(long);
      const view = new DataView(cut.buffer);
      // 1s of sound plus 60ms, at 2 bytes a sample.
      expect(cut.length).toBe(44 + 2 * Math.round(RATE * 1.06));
      expect(view.getUint32(40, true)).toBe(cut.length - 44);
      expect(view.getUint32(4, true)).toBe(cut.length - 8);
      expect(cut.subarray(44, 44 + 2000)).toEqual(long.subarray(44, 44 + 2000));
      const tight = clip(tone(1, 0.8));
      expect(withoutTrailingSilence(tight)).toEqual(tight);
    });

    it("keeps hiss that's part of a word, with no pause before it", () => {
      const wav = clip(tone(1, 0.8), hiss(0.15, 0.12));
      expect(withoutTrailingBreath(wav)).toEqual(wav);
    });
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

  it("joins a very short sentence to the next, so it isn't drawn out", () => {
    expect(
      speechParts(
        "Now, your forties. You've already told me about BP. Anything else from then, big or small?",
      ),
    ).toEqual([
      "Now, your forties. You've already told me about BP.",
      "Anything else from then, big or small?",
    ]);
    // A short last sentence joins the one before it.
    expect(
      speechParts("I can't predict premiums, sorry about that. Thanks."),
    ).toEqual(["I can't predict premiums, sorry about that. Thanks."]);
    expect(speechParts("Thanks.")).toEqual(["Thanks."]);
    expect(speechParts("Thank you. To begin, how old are you?")).toEqual([
      "Thank you. To begin, how old are you?",
    ]);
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
    expect(readable("It's his health information")).toBe(
      "It is his health information",
    );
    expect(readable("it’s their call, and it's fine")).toBe(
      "it is their call, and it's fine",
    );
    expect(readable("read Tathiq's replies aloud. Tathiq is for adults")).toBe(
      "read Ta-thick's replies aloud. Ta-thick is for adults",
    );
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
