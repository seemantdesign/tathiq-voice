"use client";

import { copy } from "@/copy/en";
import { useTextSize } from "./text-size";
import styles from "./ChatHeader.module.css";

const { header } = copy.chat;

export function TextSizeControl() {
  const { canShrink, canGrow, shrink, grow } = useTextSize();
  return (
    <div className={styles.textSize} role="group" aria-label={header.textSize}>
      <button
        type="button"
        className={styles.smaller}
        aria-label={header.smaller}
        disabled={!canShrink}
        onClick={shrink}
      >
        {header.textSizeGlyph}
      </button>
      <button
        type="button"
        aria-label={header.larger}
        disabled={!canGrow}
        onClick={grow}
      >
        {header.textSizeGlyph}
      </button>
    </div>
  );
}
