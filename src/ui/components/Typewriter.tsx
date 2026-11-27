"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Typewriter.module.css";

const TYPE_MS = 90;
const DELETE_MS = 45;
const HOLD_MS = 2200;
const BETWEEN_WORDS_MS = 350;

type TypewriterProps = { words: string[] };
type Position = { word: number; chars: number; deleting: boolean };

function delayBefore({ word, chars, deleting }: Position, words: string[]) {
  if (deleting) return chars === words[word].length ? HOLD_MS : DELETE_MS;
  return chars === 0 ? BETWEEN_WORDS_MS : TYPE_MS;
}

function nextPosition(position: Position, words: string[]): Position {
  const { word, chars, deleting } = position;
  if (deleting) {
    return chars === 1
      ? { word: (word + 1) % words.length, chars: 0, deleting: false }
      : { word, chars: chars - 1, deleting: true };
  }
  return { word, chars: chars + 1, deleting: chars + 1 === words[word].length };
}

// Without JavaScript or with reduced motion, the first word simply stays on screen.
export function Typewriter({ words }: TypewriterProps) {
  const [position, setPosition] = useState<Position>({
    word: 0,
    chars: words[0].length,
    deleting: true,
  });
  const [started, setStarted] = useState(false);
  const rootRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        setStarted(true);
      },
      { threshold: 0.6 },
    );
    observer.observe(root);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!started) return;
    const timer = setTimeout(
      () => setPosition(nextPosition(position, words)),
      delayBefore(position, words),
    );
    return () => clearTimeout(timer);
  }, [started, position, words]);

  return (
    <span ref={rootRef}>
      {words[position.word].slice(0, position.chars)}
      {started && <span className={styles.caret} />}
    </span>
  );
}
