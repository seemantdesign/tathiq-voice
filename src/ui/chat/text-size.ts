import { useEffect, useSyncExternalStore } from "react";

const STORAGE_KEY = "tathiq-text-size";
const SCALES = [0.9, 1, 1.15, 1.3];
const DEFAULT_STEP = 1;

const listeners = new Set<() => void>();
let step: number | undefined;

function readStep() {
  if (step === undefined) {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch {
      // Storage can be blocked. The control still works for this visit.
    }
    const parsed = Number(stored);
    step = stored !== null && SCALES[parsed] ? parsed : DEFAULT_STEP;
  }
  return step;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function setStep(next: number) {
  step = next;
  try {
    localStorage.setItem(STORAGE_KEY, String(next));
  } catch {
    // Not remembered next visit, but the size still changes now.
  }
  listeners.forEach((listener) => listener());
}

// Every size is in rem, so changing the root size scales the whole screen together.
export function useTextSize() {
  const current = useSyncExternalStore(subscribe, readStep, () => DEFAULT_STEP);

  useEffect(() => {
    const root = document.documentElement;
    root.style.fontSize = `${SCALES[current] * 100}%`;
    return () => {
      root.style.removeProperty("font-size");
    };
  }, [current]);

  return {
    canShrink: current > 0,
    canGrow: current < SCALES.length - 1,
    shrink: () => setStep(Math.max(current - 1, 0)),
    grow: () => setStep(Math.min(current + 1, SCALES.length - 1)),
  };
}
