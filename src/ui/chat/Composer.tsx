"use client";

import {
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type Ref,
} from "react";
import { copy } from "@/copy/en";
import { MAX_ANSWER_LENGTH } from "@/flow/types";
import { LockIcon, MicIcon, SendIcon } from "./Icons";
import styles from "./Composer.module.css";

const { composer: text, deleteMyData } = copy.chat;
const DESKTOP_WIDTH = "(min-width: 820px)";

export type ComposerHandle = { focus: () => void };

type ComposerProps = {
  ref: Ref<ComposerHandle>;
  placeholder: string;
  busy: boolean;
  locked: boolean;
  onSend: (text: string) => boolean;
  onDelete: () => void;
  // Back to talking, when voice mode is on.
  onVoice?: () => void;
};

export function Composer({
  ref,
  placeholder,
  busy,
  locked,
  onSend,
  onDelete,
  onVoice,
}: ComposerProps) {
  const [value, setValue] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useImperativeHandle(ref, () => ({
    focus: () => inputRef.current?.focus(),
  }));

  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = "auto";
    input.style.height = `${input.scrollHeight}px`;
  }, [value]);

  // Anything typed before the composer locked is dropped, not kept for later.
  if (locked && value) setValue("");
  const tooLong = value.trim().length > MAX_ANSWER_LENGTH;
  const ready = value.trim().length > 0 && !busy && !tooLong && !locked;

  const submit = (event?: FormEvent) => {
    event?.preventDefault();
    if (!ready) return;
    if (onSend(value.trim())) setValue("");
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    // On phones, Enter adds a line and the button sends.
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      matchMedia(DESKTOP_WIDTH).matches
    ) {
      event.preventDefault();
      submit();
    }
  };

  return (
    <div className={styles.wrap}>
      <div className={styles.box}>
        <div className={styles.strip}>
          <span className={styles.privacy}>
            <LockIcon />
            {text.privacy}
          </span>
          <button type="button" className={styles.delete} onClick={onDelete}>
            {deleteMyData}
          </button>
        </div>
        <form className={styles.composer} onSubmit={submit}>
          <label htmlFor="chat-answer" className="sr-only">
            {text.label}
          </label>
          <textarea
            ref={inputRef}
            id="chat-answer"
            className={styles.input}
            rows={1}
            placeholder={placeholder}
            disabled={locked}
            value={value}
            onChange={(event) => setValue(event.target.value)}
            onKeyDown={onKeyDown}
          />
          {onVoice && (
            <button
              type="button"
              className={styles.voice}
              aria-label={copy.voice.backToVoice}
              title={copy.voice.backToVoice}
              onClick={onVoice}
            >
              <MicIcon />
            </button>
          )}
          <button
            type="submit"
            className={styles.send}
            aria-label={text.send}
            aria-disabled={!ready}
          >
            <SendIcon />
          </button>
        </form>
      </div>
      <p className={styles.note} role={tooLong ? "alert" : undefined}>
        {tooLong ? text.tooLong(MAX_ANSWER_LENGTH) : text.note}
      </p>
    </div>
  );
}
