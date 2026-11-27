"use client";

import { useEffect, useRef, useState } from "react";
import { copy } from "@/copy/en";
import { FeedbackLink } from "./FeedbackLink";
import { MoreIcon } from "./Icons";
import styles from "./ChatHeader.module.css";

type OverflowMenuProps = {
  onStartOver: () => void;
  onDelete: () => void;
};

export function OverflowMenu({ onStartOver, onDelete }: OverflowMenuProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  const choose = (action: () => void) => {
    setOpen(false);
    // The dialog returns focus to whatever had it, and the menu item is about to go.
    toggleRef.current?.focus();
    action();
  };

  return (
    <div className={styles.more} ref={rootRef}>
      <button
        ref={toggleRef}
        type="button"
        className={styles.icon}
        aria-label={copy.chat.header.more}
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <MoreIcon />
      </button>
      {open && (
        <div className={styles.menu}>
          <button type="button" onClick={() => choose(onStartOver)}>
            {copy.chat.startOver}
          </button>
          <FeedbackLink onClick={() => setOpen(false)}>
            {copy.chat.feedback.label}
          </FeedbackLink>
          <button
            type="button"
            className={styles.menuDanger}
            onClick={() => choose(onDelete)}
          >
            {copy.chat.deleteMyData}
          </button>
        </div>
      )}
    </div>
  );
}
