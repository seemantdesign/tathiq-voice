"use client";

import { useId } from "react";
import { copy } from "@/copy/en";
import { ChatButton } from "./ChatButton";
import buttonStyles from "./ChatButton.module.css";
import { FeedbackLink } from "./FeedbackLink";
import { Modal } from "./Modal";
import styles from "./Dialog.module.css";

const { prompt } = copy.chat.feedback;

export function FeedbackPrompt({ onClose }: { onClose: () => void }) {
  const titleId = useId();
  return (
    <Modal className={styles.dialog} labelledBy={titleId} onClose={onClose}>
      <div className={styles.content}>
        <h2 id={titleId} className={styles.title}>
          {prompt.title}
        </h2>
        <p className={styles.text}>{prompt.text}</p>
        <div className={styles.row}>
          <ChatButton variant="text" onClick={onClose}>
            {prompt.notNow}
          </ChatButton>
          <FeedbackLink
            className={`${buttonStyles.button} ${buttonStyles.primary}`}
            onClick={onClose}
          >
            {prompt.go}
          </FeedbackLink>
        </div>
      </div>
    </Modal>
  );
}
