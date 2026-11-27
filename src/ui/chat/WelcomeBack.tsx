"use client";

import { useEffect, useRef } from "react";
import { copy } from "@/copy/en";
import type { SavedSummary } from "@/server/chat/service";
import { ChatButton } from "./ChatButton";
import styles from "./WelcomeBack.module.css";

const { welcome } = copy.chat;

type WelcomeBackProps = {
  saved: SavedSummary;
  busy: boolean;
  onContinue: () => void;
  onStartNew: () => void;
  onDelete: () => void;
};

export function WelcomeBack({
  saved,
  busy,
  onContinue,
  onStartNew,
  onDelete,
}: WelcomeBackProps) {
  const continueRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    continueRef.current?.focus();
  }, []);

  return (
    <div className={styles.gate}>
      <h1 className={styles.title}>{welcome.title}</h1>
      <p className={styles.text}>
        {welcome.summary(saved.people, saved.daysAgo)} {welcome.hidden}
      </p>
      <div className={styles.actions}>
        <ChatButton ref={continueRef} disabled={busy} onClick={onContinue}>
          {welcome.continue}
        </ChatButton>
        <ChatButton variant="text" disabled={busy} onClick={onStartNew}>
          {welcome.startNew}
        </ChatButton>
        <ChatButton variant="danger" disabled={busy} onClick={onDelete}>
          {welcome.delete}
        </ChatButton>
      </div>
    </div>
  );
}
