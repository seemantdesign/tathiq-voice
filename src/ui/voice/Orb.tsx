import type { VoicePhase } from "./use-voice";
import styles from "./Voice.module.css";

// Three soft circles that breathe while listening, pulse while speaking and dim while
// thinking. Decorative: the state is also written out next to it.
type OrbProps = { phase: VoicePhase; small: boolean; muted: boolean };

export function Orb({ phase, small, muted }: OrbProps) {
  return (
    <div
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
