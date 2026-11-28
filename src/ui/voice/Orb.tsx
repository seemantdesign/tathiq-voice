"use client";

import { useEffect, useRef, type RefObject } from "react";
import type { VoicePhase } from "./use-voice";
import styles from "./Voice.module.css";

type OrbProps = {
  phase: VoicePhase;
  small: boolean;
  muted: boolean;
  // How loud the person is, 0 to 1, when a recording service is listening.
  level: RefObject<number>;
};

// Three soft circles that breathe while listening, pulse while speaking and dim while
// thinking. While listening it also grows a little with the person's voice, so they
// can see they're being heard. Decorative: the state is also written out next to it.
export function Orb({ phase, small, muted, level }: OrbProps) {
  const orbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const orb = orbRef.current;
    if (!orb || phase !== "listening") return;
    let frame = 0;
    const follow = () => {
      orb.style.setProperty("--orb-voice", String(level.current));
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => {
      cancelAnimationFrame(frame);
      orb.style.setProperty("--orb-voice", "0");
    };
  }, [phase, level]);

  return (
    <div
      ref={orbRef}
      className={styles.orb}
      data-phase={phase}
      data-small={small}
      data-muted={muted}
      aria-hidden="true"
    >
      <i className={styles.ringOuter} />
      <i className={styles.ringMid} />
      <i className={styles.ringCore} />
    </div>
  );
}
