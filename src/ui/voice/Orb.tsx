"use client";

import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
} from "react";
import CrystalizedBall, { type CrystalizedBallProps } from "./CrystalizedBall";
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

// The ball needs WebGL2. Checked once: each check would otherwise make a new context.
let webgl2: boolean | null = null;
const hasWebgl2 = () =>
  (webgl2 ??= Boolean(document.createElement("canvas").getContext("webgl2")));
const subscribeNever = () => () => undefined;

// Seemant chose the light theme: a deeper, clearer orange on Tathiq's light page.
const BALL_THEME = "light";

// Seemant's settings for the ball (preset plasma), then how each state changes them.
// `activity` is how loud the voice is right now (Tathiq's while speaking, the
// person's while listening), so the ball visibly swells and flares with each word.
const BASE: CrystalizedBallProps = {
  preset: "plasma",
  size: 0.7,
  crackle: 0.85,
  fill: 0.5,
  interactive: true,
  hoverStrength: 0.7,
};

function ballFor(phase: VoicePhase, muted: boolean, activity: number) {
  if (muted) return { speed: 0.3, glow: 0.4, sparks: 0, crackle: 0.3 };
  switch (phase) {
    case "listening":
      return {
        size: 0.66 + activity * 0.12,
        speed: 0.9 + activity * 1.2,
        glow: 0.8 + activity * 1.2,
        sparks: 0.3 + activity * 0.7,
        crackle: 0.5 + activity * 0.5,
        flares: 0.4 + activity * 0.6,
      };
    case "speaking":
      return {
        size: 0.66 + activity * 0.12,
        speed: 1.1 + activity * 0.9,
        glow: 0.9 + activity * 1.3,
        sparks: 0.4 + activity * 0.6,
        crackle: 0.6 + activity * 0.4,
        flares: 0.5 + activity * 0.5,
      };
    case "thinking":
      return { speed: 1.8, glow: 1, sparks: 0.9, crackle: 1, flares: 0.9 };
    default:
      return { speed: 0.6, glow: 0.8, sparks: 0.3, crackle: 0.5 };
  }
}

// How quickly the orb follows a change in loudness (0–1 per frame), and how often
// the ball is redrawn with new settings.
const FOLLOW = 0.3;
const BALL_UPDATES_MS = 50;

const reducedMotion = "(prefers-reduced-motion: reduce)";
const subscribeToMotion = (onChange: () => void) => {
  const query = matchMedia(reducedMotion);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
};

// The voice orb: React Bits' crystal ball, which changes with each state. Where WebGL2
// isn't available, three soft circles take its place. Decorative: the state is also
// written out next to it.
export function Orb({ phase, small, muted, level }: OrbProps) {
  const orbRef = useRef<HTMLDivElement>(null);
  const ball = useSyncExternalStore(subscribeNever, hasWebgl2, () => false);
  const [color, setColor] = useState<string | null>(null);
  const [activity, setActivity] = useState(0);
  const still = useSyncExternalStore(
    subscribeToMotion,
    () => matchMedia(reducedMotion).matches,
    () => true,
  );

  // The colour lives in the design tokens; the ball needs it as a value.
  useEffect(() => {
    const orb = orbRef.current;
    if (!orb) return;
    const token = getComputedStyle(orb)
      .getPropertyValue("--orb-ball-color")
      .trim();
    queueMicrotask(() => setColor(token));
  }, []);

  // While speaking or listening, the orb moves with the voice, every frame.
  useEffect(() => {
    const orb = orbRef.current;
    const moving = phase === "speaking" || phase === "listening";
    if (!orb || !moving || muted || still) return;
    let frame = 0;
    let current = 0;
    let lastBallUpdate = 0;
    const follow = (now: number) => {
      const target =
        phase === "speaking" ? speakingLevel() : (level.current ?? 0);
      current += (target - current) * FOLLOW;
      orb.style.setProperty("--orb-voice", current.toFixed(3));
      if (now - lastBallUpdate > BALL_UPDATES_MS) {
        lastBallUpdate = now;
        setActivity(current);
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      orb.style.setProperty("--orb-voice", "0");
      setActivity(0);
    };
  }, [phase, muted, still, level]);

  return (
    <div
      ref={orbRef}
      className={styles.orb}
      data-phase={phase}
      data-small={small}
      data-muted={muted}
      data-ball={ball && color !== null}
      aria-hidden="true"
    >
      {ball && color !== null ? (
        <div className={styles.ballFrame}>
          <CrystalizedBall
            {...BASE}
            {...ballFor(phase, muted, activity)}
            color={color}
            theme={BALL_THEME}
          />
        </div>
      ) : (
        <>
          <i className={styles.ringOuter} />
          <i className={styles.ringMid} />
          <i className={styles.ringCore} />
        </>
      )}
    </div>
  );
}
