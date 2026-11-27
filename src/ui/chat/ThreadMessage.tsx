"use client";

import { copy } from "@/copy/en";
import type { Message } from "@/flow/types";
import { ChatButton } from "./ChatButton";
import { LatticeTick } from "./ThinkingLattice";
import { personColour } from "./person-colour";
import styles from "./Thread.module.css";

const { chat } = copy;

type ThreadMessageProps = {
  message: Message;
  colourIndexOf: (personId: string) => number;
  titleOf: (message: Message) => string;
  onEmailLink: () => void;
  onReview: () => void;
  onAddPerson: () => void;
};

export function ThreadMessage({
  message,
  colourIndexOf,
  titleOf,
  onEmailLink,
  onReview,
  onAddPerson,
}: ThreadMessageProps) {
  switch (message.kind) {
    case "consent":
      return (
        <p className={styles.tathiq}>
          {chat.consent.notice}{" "}
          <a
            href={copy.links.privacy}
            className={styles.inlineLink}
            target="_blank"
            rel="noopener noreferrer"
          >
            {chat.consent.policyLink}
            <span className="sr-only"> {copy.links.opensInNewTab}</span>
          </a>
        </p>
      );
    case "tathiq":
      return <p className={styles.tathiq}>{message.text}</p>;
    case "user":
      return <div className={styles.user}>{message.text}</div>;
    case "divider":
      return (
        <div className={styles.divider}>
          {message.personId && (
            <i
              aria-hidden="true"
              style={{
                background: personColour(colourIndexOf(message.personId)).dot,
              }}
            />
          )}
          {titleOf(message)}
        </div>
      );
    case "saved":
      return (
        <div
          className={styles.saved}
          style={{
            background: personColour(colourIndexOf(message.personId)).surface,
          }}
        >
          <LatticeTick />
          {message.text}
        </div>
      );
    case "email-card":
      return (
        <div className={styles.emailCard} data-sent={Boolean(message.sentTo)}>
          <p>
            {message.sentTo
              ? chat.emailCard.sent(message.sentTo)
              : chat.emailCard.text}
          </p>
          <ChatButton variant="white" onClick={onEmailLink}>
            {message.sentTo ? chat.emailCard.sendAgain : chat.emailCard.button}
          </ChatButton>
        </div>
      );
    case "review":
      return (
        <div className={styles.review}>
          <ChatButton onClick={onReview}>{chat.review.button}</ChatButton>
          <ChatButton variant="ghost" onClick={onAddPerson}>
            {chat.review.addSomeone}
          </ChatButton>
        </div>
      );
  }
}
