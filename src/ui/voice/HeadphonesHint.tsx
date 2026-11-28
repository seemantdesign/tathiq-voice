"use client";

import { useEffect, useState } from "react";
import { copy } from "@/copy/en";
import { CloseIcon } from "@/ui/chat/Icons";
import styles from "./Voice.module.css";

const SEEN_KEY = "tathiq-headphones-hint";
const SHOW_MS = 7000;

// A convenience only, so a browser that blocks storage simply shows it again.
function seenBefore() {
  try {
    return localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // Nothing to do: it shows again next time.
  }
}

// Shown once, the first time voice starts. It fades on its own after 7 seconds.
export function HeadphonesHint() {
  const [shown, setShown] = useState(() => !seenBefore());

  useEffect(() => {
    if (!shown) return;
    markSeen();
    const timer = setTimeout(() => setShown(false), SHOW_MS);
    return () => clearTimeout(timer);
  }, [shown]);

  return (
    <div className={styles.hint} data-shown={shown} role="status">
      {shown && (
        <>
          <span>{copy.voice.hint.text}</span>
          <button
            type="button"
            className={styles.hintClose}
            aria-label={copy.voice.hint.dismiss}
            onClick={() => setShown(false)}
          >
            <CloseIcon />
          </button>
        </>
      )}
    </div>
  );
}
