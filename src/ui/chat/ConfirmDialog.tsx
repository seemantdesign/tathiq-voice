"use client";

import { useId } from "react";
import { copy } from "@/copy/en";
import { ChatButton } from "./ChatButton";
import { Modal } from "./Modal";
import styles from "./Dialog.module.css";

type ConfirmDialogProps = {
  title: string;
  text: string;
  confirmLabel: string;
  danger?: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

export function ConfirmDialog({
  title,
  text,
  confirmLabel,
  danger,
  onConfirm,
  onClose,
}: ConfirmDialogProps) {
  const titleId = useId();
  return (
    <Modal className={styles.dialog} labelledBy={titleId} onClose={onClose}>
      <div className={styles.content}>
        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>
        <p className={styles.text}>{text}</p>
        <div className={styles.row}>
          <ChatButton variant="text" onClick={onClose}>
            {copy.chat.confirm.cancel}
          </ChatButton>
          <ChatButton
            variant={danger ? "danger" : "primary"}
            onClick={onConfirm}
          >
            {confirmLabel}
          </ChatButton>
        </div>
      </div>
    </Modal>
  );
}
