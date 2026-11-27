"use client";

import { useEffect, useRef, useState, type PointerEvent } from "react";
import styles from "./LooseLattice.module.css";

// The thinking lattice, come loose. The dots start scattered and gather into place, and
// any dot can be dragged away; let go and it eases back. Decorative only.

type Offset = { x: number; y: number };

// Where each dot starts, in dot-widths from its place in the 3×3 grid. Kept close, so
// on a slow phone they never sit on the words before they gather.
const SCATTER: Offset[] = [
  { x: -1.2, y: -0.9 },
  { x: 0.4, y: -1.4 },
  { x: 1.4, y: -0.6 },
  { x: -1.5, y: 0.5 },
  { x: 0, y: 0 },
  { x: 1.2, y: 1.1 },
  { x: -0.8, y: 1.5 },
  { x: 0.7, y: 1.3 },
  { x: 1.6, y: 0.2 },
];
const HOME: Offset = { x: 0, y: 0 };
const GATHER_DELAY_MS = 400;

// The ring takes the person colours in turn; the centre is the accent, as in the chat.
const colourOf = (cell: number) =>
  cell === 4 ? "var(--accent)" : `var(--person-${cell % 5}-dot)`;

export function LooseLattice() {
  const [offsets, setOffsets] = useState<Offset[]>(SCATTER);
  const [dragging, setDragging] = useState<number | null>(null);
  const start = useRef<{ pointer: Offset; offset: Offset } | null>(null);
  const dotSize = useRef(28);

  useEffect(() => {
    // Without motion they're simply in place straight away.
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const timer = window.setTimeout(
      () => setOffsets(SCATTER.map(() => HOME)),
      still ? 0 : GATHER_DELAY_MS,
    );
    return () => window.clearTimeout(timer);
  }, []);

  const move = (cell: number, offset: Offset) =>
    setOffsets((current) =>
      current.map((value, index) => (index === cell ? offset : value)),
    );

  const grab = (cell: number) => (event: PointerEvent<HTMLSpanElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dotSize.current = event.currentTarget.offsetWidth || dotSize.current;
    start.current = {
      pointer: { x: event.clientX, y: event.clientY },
      offset: offsets[cell],
    };
    setDragging(cell);
  };

  const drag = (cell: number) => (event: PointerEvent<HTMLSpanElement>) => {
    if (dragging !== cell || !start.current) return;
    const { pointer, offset } = start.current;
    move(cell, {
      x: offset.x + (event.clientX - pointer.x) / dotSize.current,
      y: offset.y + (event.clientY - pointer.y) / dotSize.current,
    });
  };

  const release = (cell: number) => () => {
    start.current = null;
    setDragging(null);
    move(cell, HOME);
  };

  return (
    <div className={styles.lattice} aria-hidden="true">
      {offsets.map((offset, cell) => (
        <span
          key={cell}
          className={dragging === cell ? styles.held : styles.dot}
          style={
            {
              background: colourOf(cell),
              "--x": offset.x,
              "--y": offset.y,
            } as React.CSSProperties
          }
          onPointerDown={grab(cell)}
          onPointerMove={drag(cell)}
          onPointerUp={release(cell)}
          onPointerCancel={release(cell)}
        />
      ))}
    </div>
  );
}
