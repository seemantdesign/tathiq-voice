"use client";

import { copy } from "@/copy/en";
import styles from "./Review.module.css";

export type Toast = { text: string; undo?: () => void };

export const TOAST_MS = 2400;
// Long enough to reach Undo.
export const UNDO_TOAST_MS = 6000;

// "Saved", "Copied", "Removed · Undo", announced politely to screen readers.
export function StatusToast({ toast }: { toast: Toast | null }) {
  return (
    <div aria-live="polite" className={styles.live}>
      {toast && (
        <div className={styles.toast} role="status">
          {toast.text}
          {toast.undo && (
            <button type="button" onClick={toast.undo}>
              {copy.review.undo}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
