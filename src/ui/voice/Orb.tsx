"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import MagicRings, { type MagicRingsProps } from "./MagicRings";
import { speakingLevel } from "./speaker";
import type { VoicePhase } from "./use-voice";
import styles from "./Voice.module.css";

type OrbProps = {
  phase: VoicePhase;
  small: boolean;
  muted: boolean;
  // How loud the person is, 0 to 1, when a recording service is listening.
  level: RefObject<number>;
};

// The rings need WebGL2. Checked once: each check would otherwise make a new context.
let webgl2: boolean | null = null;
const hasWebgl2 = () =>
  (webgl2 ??= Boolean(document.createElement("canvas").getContext("webgl2")));
const subscribeNever = () => () => undefined;

// The rings are drawn on a canvas larger than the orb (see .ringFrame), sized so each
// wave fades out well before the canvas edge, so nothing looks cut off. Always
// rippling outward at a steady size and brightness: no pulsing.
const BASE: MagicRingsProps = {
  motion: "ripple",
  ringCount: 4,
  baseRadius: 0.13,
  radiusStep: 0.06,
  expansion: 0.06,
  lineThickness: 2,
  glow: 1,
  taper: 1.5,
  theme: "light",
  followMouse: false,
  clickBurst: false,
  // No fade-in: the orb reappears each time voice view comes back.
  intro: false,
};

// Only the speed of the waves changes. `pace` is how actively someone is speaking,
// averaged over about half a second: Tathiq while it speaks, the person while
// listening. Words flowing make the waves travel faster; pauses slow them down.
function speedFor(phase: VoicePhase, muted: boolean, pace: number) {
  if (muted) return 0;
  switch (phase) {
    case "speaking":
      return 0.5 + pace * 1.1;
    case "listening":
      return 0.4 + pace * 1.1;
    case "thinking":
      return 0.45;
    default:
      return 0.2;
  }
}

// How quickly the pace follows the voice (per frame, about half a second to settle),
// and how often the rings are given the new speed.
const PACE_FOLLOW = 0.04;
const RING_UPDATES_MS = 100;

const reducedMotion = "(prefers-reduced-motion: reduce)";
const subscribeToMotion = (onChange: () => void) => {
  const query = matchMedia(reducedMotion);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

// The voice orb: React Bits' Magic Rings, rippling outward at a speed that follows
// the voice. Where WebGL2
// isn't available, three soft circles take their place. Decorative: the state is also
// written out next to it.
export function Orb({ phase, small, muted, level }: OrbProps) {
  const orbRef = useRef<HTMLDivElement>(null);
  const rings = useSyncExternalStore(subscribeNever, hasWebgl2, () => false);
  const [colors, setColors] = useState<[string, string] | null>(null);
  const [pace, setPace] = useState(0);
  const still = useSyncExternalStore(
    subscribeToMotion,
    () => matchMedia(reducedMotion).matches,
    () => true,
  );

  // The colours live in the design tokens; the rings need them as values.
  useEffect(() => {
    const orb = orbRef.current;
    if (!orb) return;
    const style = getComputedStyle(orb);
    const token = (name: string) => style.getPropertyValue(name).trim();
    const found: [string, string] = [
      token("--orb-ring-color"),
      token("--orb-ring-color-two"),
    ];
    queueMicrotask(() => setColors(found));
  }, []);

  // While speaking or listening, the waves' speed follows the voice.
  useEffect(() => {
    const voiced = phase === "speaking" || phase === "listening";
    if (!voiced || muted || still) return;
    let frame = 0;
    let current = 0;
    let lastUpdate = 0;
    const follow = (now: number) => {
      const target =
        phase === "speaking" ? speakingLevel() : (level.current ?? 0);
      current += (target - current) * PACE_FOLLOW;
      if (now - lastUpdate > RING_UPDATES_MS) {
        lastUpdate = now;
        setPace(current);
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      setPace(0);
    };
  }, [phase, muted, still, level]);

  const drawn = rings && colors !== null;
  return (
    <div
      ref={orbRef}
      className={styles.orb}
      data-phase={phase}
      data-small={small}
      data-muted={muted}
      data-rings={drawn}
      aria-hidden="true"
    >
      {drawn ? (
        <div className={styles.ringFrame}>
          <MagicRings
            {...BASE}
            speed={speedFor(phase, muted, pace)}
            opacity={muted ? 0.5 : 1}
            color={colors[0]}
            colorTwo={colors[1]}
          />
        </div>
      ) : rings ? null : (
        <>
          <i className={styles.ringOuter} />
          <i className={styles.ringMid} />
          <i className={styles.ringCore} />
        </>
      )}
    </div>
  );
}
