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

// Sized so the outermost ring stays inside the orb, drawn for Tathiq's light page.
const BASE: MagicRingsProps = {
  ringCount: 4,
  baseRadius: 0.16,
  radiusStep: 0.07,
  lineThickness: 2,
  taper: 1.5,
  theme: "light",
  followMouse: false,
  clickBurst: false,
  // No fade-in: the orb reappears each time voice view comes back.
  intro: false,
};

// `activity` is how loud the voice is right now: Tathiq's while speaking, the
// person's while listening. Speaking sends rings rippling outward like sound;
// listening makes them breathe open with the person's voice; thinking is a steady
// pulse; waiting is a slow breath.
function ringsFor(
  phase: VoicePhase,
  muted: boolean,
  activity: number,
): MagicRingsProps {
  if (muted) return { motion: "breathe", speed: 0, glow: 0.3, opacity: 0.5 };
  switch (phase) {
    case "speaking":
      return {
        motion: "ripple",
        speed: 0.7 + activity * 1.6,
        glow: 0.8 + activity * 1.4,
        expansion: 0.1 + activity * 0.08,
      };
    case "listening":
      return {
        motion: "breathe",
        speed: 0.6 + activity * 1.2,
        glow: 0.6 + activity * 1.4,
        expansion: 0.04 + activity * 0.12,
      };
    case "thinking":
      return { motion: "pulse", speed: 1.2, glow: 1, expansion: 0.08 };
    default:
      return { motion: "breathe", speed: 0.35, glow: 0.6, expansion: 0.05 };
  }
}

// How quickly the rings follow a change in loudness (0–1 per frame), and how often
// they're redrawn with new settings.
const FOLLOW = 0.3;
const RING_UPDATES_MS = 50;

const reducedMotion = "(prefers-reduced-motion: reduce)";
const subscribeToMotion = (onChange: () => void) => {
  const query = matchMedia(reducedMotion);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

// The voice orb: React Bits' Magic Rings, which change with each state. Where WebGL2
// isn't available, three soft circles take their place. Decorative: the state is also
// written out next to it.
export function Orb({ phase, small, muted, level }: OrbProps) {
  const orbRef = useRef<HTMLDivElement>(null);
  const rings = useSyncExternalStore(subscribeNever, hasWebgl2, () => false);
  const [colors, setColors] = useState<[string, string] | null>(null);
  const [activity, setActivity] = useState(0);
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

  // While speaking or listening, the rings follow the voice.
  useEffect(() => {
    const moving = phase === "speaking" || phase === "listening";
    if (!moving || muted || still) return;
    let frame = 0;
    let current = 0;
    let lastUpdate = 0;
    const follow = (now: number) => {
      const target =
        phase === "speaking" ? speakingLevel() : (level.current ?? 0);
      current += (target - current) * FOLLOW;
      if (now - lastUpdate > RING_UPDATES_MS) {
        lastUpdate = now;
        setActivity(current);
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      setActivity(0);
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
        <MagicRings
          {...BASE}
          {...ringsFor(phase, muted, activity)}
          color={colors[0]}
          colorTwo={colors[1]}
        />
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
