"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { copy } from "@/copy/en";
import type { Chip, Message } from "@/flow/types";
import { DownIcon } from "./Icons";
import { ThinkingLattice } from "./ThinkingLattice";
import { ThreadMessage } from "./ThreadMessage";
import type { Pending, UnsavedMessages } from "./use-chat";
import styles from "./Thread.module.css";

const { chat } = copy;
const STICK_WITHIN_PX = 120;
const SHOW_LATEST_BEYOND_PX = 160;

type ThreadProps = {
  greeting: ReactNode;
  messages: Message[];
  unsaved: UnsavedMessages[];
  chips: Chip[];
  pending: Pending | null;
  colourIndexOf: (personId: string) => number;
  titleOf: (message: Message) => string;
  onChip: (chip: Chip) => void;
  onRetry: () => void;
  onEmailLink: () => void;
  onReview: () => void;
  onAddPerson: () => void;
};

export function Thread({
  greeting,
  messages,
  unsaved,
  chips,
  pending,
  colourIndexOf,
  titleOf,
  onChip,
  onRetry,
  onEmailLink,
  onReview,
  onAddPerson,
}: ThreadProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const nearBottom = useRef(true);
  const [showLatest, setShowLatest] = useState(false);

  const toBottom = useCallback(() => {
    const scroller = scrollerRef.current;
    if (scroller) scroller.scrollTop = scroller.scrollHeight;
  }, []);

  // Sending always brings you to the bottom. A reply only follows if you're already
  // there, so scrolling up to reread is never interrupted.
  const sending = pending?.status === "sending";
  useLayoutEffect(() => {
    if (sending) {
      nearBottom.current = true;
    }
    if (nearBottom.current) toBottom();
  }, [messages, chips, sending, toBottom]);

  // Text size changes, the panel opening and the keyboard all resize the view.
  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const observer = new ResizeObserver(() => {
      if (nearBottom.current) toBottom();
    });
    observer.observe(scroller);
    if (contentRef.current) observer.observe(contentRef.current);
    return () => observer.disconnect();
  }, [toBottom]);

  const onScroll = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const distance =
      scroller.scrollHeight - scroller.clientHeight - scroller.scrollTop;
    nearBottom.current = distance < STICK_WITHIN_PX;
    setShowLatest(distance > SHOW_LATEST_BEYOND_PX);
  };

  const jumpToLatest = () => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    scrollerRef.current?.scrollTo({
      top: scrollerRef.current.scrollHeight,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  return (
    <div className={styles.area}>
      <div className={styles.scroller} ref={scrollerRef} onScroll={onScroll}>
        {greeting}
        <div
          className={styles.thread}
          ref={contentRef}
          role="log"
          aria-live="polite"
        >
          {messages.map((message) => (
            <Fragment key={message.id}>
              <ThreadMessage
                message={message}
                colourIndexOf={colourIndexOf}
                titleOf={titleOf}
                onEmailLink={onEmailLink}
                onReview={onReview}
                onAddPerson={onAddPerson}
              />
              {unsaved
                .filter(({ afterId }) => afterId === message.id)
                .flatMap(({ messages: shown }) => shown)
                .map((shown) => (
                  <ThreadMessage
                    key={`unsaved-${shown.id}`}
                    message={shown}
                    colourIndexOf={colourIndexOf}
                    titleOf={titleOf}
                    onEmailLink={onEmailLink}
                    onReview={onReview}
                    onAddPerson={onAddPerson}
                  />
                ))}
            </Fragment>
          ))}
          {pending && (
            <>
              {/* Hidden from the log so the answer is announced once, when it's recorded. */}
              <div className={styles.userSending} aria-hidden="true">
                {pending.answer.text}
              </div>
              {pending.status === "sending" && (
                <ThinkingLattice key={pending.attempt} onRetry={onRetry} />
              )}
              {pending.status === "not-sent" && (
                <div className={styles.failedRow}>
                  {chat.thinking.notSent} ·{" "}
                  <button type="button" onClick={onRetry}>
                    {chat.thinking.tryAgain}
                  </button>
                </div>
              )}
              {pending.status === "no-reply" && (
                <div className={styles.errorRow} role="status">
                  <p>{chat.thinking.noReply}</p>
                  <button
                    type="button"
                    className={styles.chip}
                    onClick={onRetry}
                  >
                    {chat.thinking.tryAgain}
                  </button>
                </div>
              )}
            </>
          )}
          {!pending && chips.length > 0 && (
            <div className={styles.chips}>
              {chips.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  className={styles.chip}
                  onClick={() => onChip(chip)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
      {showLatest && (
        <button type="button" className={styles.latest} onClick={jumpToLatest}>
          <DownIcon />
          {chat.latest}
        </button>
      )}
    </div>
  );
}
