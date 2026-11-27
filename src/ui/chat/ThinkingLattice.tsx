"use client";

import { useEffect, useState } from "react";
import { copy } from "@/copy/en";
import styles from "./ThinkingLattice.module.css";

const { thinking } = copy.chat;
const STILL_THINKING_MS = 8_000;
const OFFER_RETRY_MS = 20_000;
const RING_ORDER = [0, 1, 2, 5, 8, 7, 6, 3];

type ThinkingLatticeProps = { onRetry: () => void };

export function ThinkingLattice({ onRetry }: ThinkingLatticeProps) {
  const [stage, setStage] = useState<"thinking" | "still" | "retry">(
    "thinking",
  );

  useEffect(() => {
    const still = setTimeout(() => setStage("still"), STILL_THINKING_MS);
    const retry = setTimeout(() => setStage("retry"), OFFER_RETRY_MS);
    return () => {
      clearTimeout(still);
      clearTimeout(retry);
    };
  }, []);

  return (
    <div className={styles.thinking}>
      <span className={styles.lattice} aria-hidden="true">
        {Array.from({ length: 9 }, (_, cell) =>
          cell === 4 ? (
            <i key={cell} className={styles.centre} />
          ) : (
            <i
              key={cell}
              style={
                {
                  "--ring-step": RING_ORDER.indexOf(cell),
                } as React.CSSProperties
              }
            />
          ),
        )}
      </span>
      <span role="status">
        <span aria-hidden="true">
          {stage === "thinking" ? thinking.label : thinking.still}
        </span>
        <span className="sr-only">{thinking.announce}</span>
      </span>
      {stage === "retry" && (
        <button type="button" className={styles.retry} onClick={onRetry}>
          {thinking.tryAgain}
        </button>
      )}
    </div>
  );
}

// The same grid frozen into a check. It marks everything Tathiq has saved.
export function LatticeTick() {
  const on = [2, 3, 5, 7];
  return (
    <span className={styles.tick} aria-hidden="true">
      {Array.from({ length: 9 }, (_, cell) => (
        <i
          key={cell}
          className={on.includes(cell) ? styles.tickOn : undefined}
        />
      ))}
    </span>
  );
}
