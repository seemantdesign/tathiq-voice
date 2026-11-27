import type { ReactNode } from "react";
import { copy } from "@/copy/en";
import { markFeedbackSeen } from "./feedback-seen";

type FeedbackLinkProps = {
  className?: string;
  onClick?: () => void;
  children: ReactNode;
};

// Opens the feedback form in a new tab, and stops the popup from asking again.
export function FeedbackLink({
  className,
  onClick,
  children,
}: FeedbackLinkProps) {
  return (
    <a
      className={className}
      href={copy.chat.feedback.href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={() => {
        markFeedbackSeen();
        onClick?.();
      }}
    >
      {children}
      <span className="sr-only"> {copy.chat.feedback.newTab}</span>
    </a>
  );
}
