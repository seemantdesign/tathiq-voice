"use client";

import { useEffect, useRef, useState } from "react";
import { feedbackSeen, markFeedbackSeen } from "./feedback-seen";

// Long enough that someone thinking back over a decade isn't interrupted.
export const IDLE_MS = 3 * 60 * 1000;
const CHECK_MS = 15 * 1000;
const ACTIVITY = ["pointerdown", "keydown", "input", "scroll", "touchstart"];

// Asks once, part-way through, for feedback: after a long pause, or when the pointer
// leaves the top of the window as if to close the tab. Browsers don't allow a custom
// message when a page is actually closing, so this is the closest polite moment.
export function useFeedbackPrompt(active: boolean, busy: boolean) {
  const [open, setOpen] = useState(false);
  // Waiting on Tathiq's reply isn't the person being away.
  const busyRef = useRef(busy);
  useEffect(() => {
    busyRef.current = busy;
  }, [busy]);

  useEffect(() => {
    if (!active || feedbackSeen()) return;
    let last = Date.now();
    const onActivity = () => {
      last = Date.now();
    };
    const show = () => {
      stop();
      // They may have opened the form from the menu since this started waiting.
      if (feedbackSeen()) return;
      markFeedbackSeen();
      setOpen(true);
    };
    const checkIdle = () => {
      if (busyRef.current) last = Date.now();
      if (document.visibilityState !== "visible") return;
      if (Date.now() - last >= IDLE_MS) show();
    };
    const onLeave = (event: MouseEvent) => {
      if (!event.relatedTarget && event.clientY <= 0) show();
    };
    // Only a mouse can head for the close button. On a phone, the pause covers it.
    const mouse = window.matchMedia("(pointer: fine)").matches;

    const timer = window.setInterval(checkIdle, CHECK_MS);
    ACTIVITY.forEach((name) =>
      window.addEventListener(name, onActivity, {
        capture: true,
        passive: true,
      }),
    );
    document.addEventListener("visibilitychange", checkIdle);
    if (mouse) document.addEventListener("mouseout", onLeave);
    function stop() {
      window.clearInterval(timer);
      ACTIVITY.forEach((name) =>
        window.removeEventListener(name, onActivity, { capture: true }),
      );
      document.removeEventListener("visibilitychange", checkIdle);
      document.removeEventListener("mouseout", onLeave);
    }
    return stop;
  }, [active]);

  return { open, close: () => setOpen(false) };
}
