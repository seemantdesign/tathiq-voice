"use client";

import { copy } from "@/copy/en";
import { Logo } from "@/ui/components/Logo";
import { ChatButton } from "./ChatButton";
import { DocumentIcon, EnvelopeIcon } from "./Icons";
import { OverflowMenu } from "./OverflowMenu";
import { TextSizeControl } from "./TextSizeControl";
import styles from "./ChatHeader.module.css";

const { header } = copy.chat;

type ChatHeaderProps = {
  showDeclaration: boolean;
  showEmail: boolean;
  panelOpen: boolean;
  onTogglePanel: () => void;
  onEmailLink: () => void;
  onStartOver: () => void;
  onDelete: () => void;
};

export function ChatHeader({
  showDeclaration,
  showEmail,
  panelOpen,
  onTogglePanel,
  onEmailLink,
  onStartOver,
  onDelete,
}: ChatHeaderProps) {
  return (
    <header className={styles.header}>
      <Logo size="header" />
      <div className={styles.tools}>
        <TextSizeControl />
        {showDeclaration && (
          <button
            type="button"
            className={styles.declaration}
            data-panel-toggle
            aria-label={header.declaration}
            title={header.declaration}
            aria-expanded={panelOpen}
            onClick={onTogglePanel}
          >
            <DocumentIcon />
          </button>
        )}
        {showEmail && (
          <>
            <ChatButton
              variant="ghost"
              className={styles.emailWide}
              onClick={onEmailLink}
            >
              {header.emailLink}
            </ChatButton>
            <button
              type="button"
              className={`${styles.icon} ${styles.emailNarrow}`}
              aria-label={header.emailLink}
              onClick={onEmailLink}
            >
              <EnvelopeIcon />
            </button>
          </>
        )}
        <OverflowMenu onStartOver={onStartOver} onDelete={onDelete} />
      </div>
    </header>
  );
}
