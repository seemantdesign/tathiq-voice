"use client";

import { useId, useState, type FormEvent } from "react";
import { copy } from "@/copy/en";
import { ChatButton } from "./ChatButton";
import { TickIcon } from "./Icons";
import { Modal } from "./Modal";
import styles from "./Dialog.module.css";

const { emailDialog: text } = copy.chat;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type EmailLinkDialogProps = {
  initialEmail: string | null;
  busy: boolean;
  onSend: (email: string) => Promise<{ ok: boolean; problem?: string }>;
  onClose: () => void;
};

export function EmailLinkDialog({
  initialEmail,
  busy,
  onSend,
  onClose,
}: EmailLinkDialogProps) {
  const titleId = useId();
  const inputId = useId();
  const errorId = useId();
  const [email, setEmail] = useState(initialEmail ?? "");
  const [invalid, setInvalid] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL.test(value)) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    setSending(true);
    setSendError(null);
    const result = await onSend(value);
    setSending(false);
    if (result.ok) setSentTo(value);
    else
      setSendError(
        result.problem === "limit"
          ? text.tooMany
          : result.problem === "key-not-set"
            ? text.keyNotSet
            : text.sendFailed,
      );
  };

  return (
    <Modal className={styles.dialog} labelledBy={titleId} onClose={onClose}>
      <div className={styles.content}>
        <h2 id={titleId} className={styles.title}>
          {text.title}
        </h2>
        {sentTo ? (
          <>
            <div className={styles.sentRow} role="status">
              <span className={styles.sent}>
                <TickIcon />
                {text.sent(sentTo)}
              </span>
              <ChatButton variant="text" onClick={() => setSentTo(null)}>
                {text.change}
              </ChatButton>
            </div>
            <div className={styles.row}>
              <ChatButton onClick={onClose}>{text.done}</ChatButton>
            </div>
          </>
        ) : (
          <form onSubmit={submit} noValidate>
            <p className={styles.text}>{text.intro}</p>
            <label className={styles.label} htmlFor={inputId}>
              {text.label}
            </label>
            <input
              id={inputId}
              className={styles.input}
              type="email"
              autoComplete="email"
              placeholder={text.placeholder}
              value={email}
              aria-invalid={invalid}
              aria-describedby={invalid ? errorId : undefined}
              onChange={(event) => setEmail(event.target.value)}
            />
            {invalid && (
              <p id={errorId} className={styles.error}>
                {text.invalid}
              </p>
            )}
            {sendError && (
              <p className={styles.error} role="alert">
                {sendError}
              </p>
            )}
            <p className={styles.fine}>
              {text.onlyLink} {text.code} {text.noLink}{" "}
              <a
                href={copy.links.privacy}
                className={styles.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                {text.privacyLink}
                <span className="sr-only"> {copy.links.opensInNewTab}</span>
              </a>
            </p>
            <div className={styles.row}>
              <ChatButton variant="text" onClick={onClose}>
                {text.cancel}
              </ChatButton>
              <ChatButton type="submit" disabled={busy || sending}>
                {text.send}
              </ChatButton>
            </div>
          </form>
        )}
      </div>
    </Modal>
  );
}
