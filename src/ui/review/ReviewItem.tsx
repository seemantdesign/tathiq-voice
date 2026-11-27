"use client";

import { copy } from "@/copy/en";
import { findingDetails, statusLabel } from "@/flow/document";
import { detailQuestion, type DetailAnswer } from "@/flow/review";
import type { Finding } from "@/flow/types";
import styles from "./Review.module.css";

const { review } = copy;

type ReviewItemProps = {
  finding: Finding;
  // "you", "she", "he" or "they", for the hospital question.
  subject: string;
  disabled: boolean;
  onEdit: () => void;
  onYes: () => void;
  onAnswer: (answer: DetailAnswer) => void;
};

export function ReviewItem({
  finding,
  subject,
  disabled,
  onEdit,
  onYes,
  onAnswer,
}: ReviewItemProps) {
  const question = detailQuestion(finding);
  const status = statusLabel(finding);
  const facts = findingDetails(finding, "review")
    .map(({ text }) => text)
    .join(" · ");
  const chips: { label: string; onClick: () => void }[] =
    question === "hospital"
      ? [
          {
            label: copy.finding.hospitalChoices.no,
            onClick: () => onAnswer("no"),
          },
          { label: copy.finding.hospitalChoices.yes, onClick: onYes },
          { label: review.questions.unsure, onClick: () => onAnswer("unsure") },
        ]
      : question === "when"
        ? [
            { label: review.questions.addWhen, onClick: onEdit },
            {
              label: review.questions.unsure,
              onClick: () => onAnswer("unsure"),
            },
          ]
        : [
            {
              label: review.questions.complete,
              onClick: () => onAnswer("complete"),
            },
            { label: review.edit, onClick: onEdit },
          ];
  const asked =
    question === "hospital"
      ? review.questions.hospital(subject)
      : question === "when"
        ? review.questions.when
        : review.questions.other;

  return (
    <article
      className={question ? styles.itemFlagged : styles.item}
      id={`line-${finding.id}`}
    >
      {question && <span className={styles.tag}>{review.needsDetail}</span>}
      <div className={styles.itemRow}>
        <div>
          <h4 className={styles.condition}>
            {finding.condition}{" "}
            {status && <span className={styles.status}>{status}</span>}
          </h4>
          {facts && <p className={styles.facts}>{facts}</p>}
        </div>
        <button
          type="button"
          className={styles.textButton}
          aria-label={review.editLabel(finding.condition)}
          disabled={disabled}
          onClick={onEdit}
        >
          {review.edit}
        </button>
      </div>
      {question && (
        <div className={styles.ask}>
          <p>{asked}</p>
          <div className={styles.chips} data-question>
            {chips.map((chip) => (
              <button
                key={chip.label}
                type="button"
                className={styles.chip}
                disabled={disabled}
                onClick={chip.onClick}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}
