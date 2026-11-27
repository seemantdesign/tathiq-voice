"use client";

import { useId, useState, type FormEvent } from "react";
import { copy } from "@/copy/en";
import type { FindingDetails } from "@/flow/review";
import {
  FINDING_STATUSES,
  HOSPITAL_STAYS,
  MAX_DETAIL_LENGTH,
  type FindingStatus,
  type HospitalStay,
} from "@/flow/types";
import { ChatButton } from "@/ui/chat/ChatButton";
import styles from "./Review.module.css";

const { form } = copy.review;
const words = copy.finding;

export type FormField = "condition" | "stayLength";

type FindingFormProps = {
  initial: FindingDetails;
  submitLabel: string;
  focus?: FormField;
  // Only when adding: which of the person's periods it belongs to.
  periods?: { key: string; label: string }[];
  onSubmit: (details: FindingDetails, periodKey?: string) => Promise<boolean>;
  onCancel: () => void;
  onRemove?: () => void;
};

// The same fields for editing a line and for adding one that was missed.
export function FindingForm({
  initial,
  submitLabel,
  focus = "condition",
  periods,
  onSubmit,
  onCancel,
  onRemove,
}: FindingFormProps) {
  const id = useId();
  const [details, setDetails] = useState(initial);
  const [periodKey, setPeriodKey] = useState(periods?.[0]?.key);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const set = (change: Partial<FindingDetails>) =>
    setDetails((current) => ({ ...current, ...change }));

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!details.condition.trim()) {
      setMissing(true);
      document.getElementById(`${id}-condition`)?.focus();
      return;
    }
    setBusy(true);
    const saved = await onSubmit(details, periodKey);
    // A failed save keeps the form open, and the banner above says what happened.
    if (!saved) setBusy(false);
  };

  const text = (
    field: "when" | "stayLength" | "procedure" | "medication" | "notes",
    label: string,
    hint?: string,
  ) => (
    <div className={styles.field}>
      <label htmlFor={`${id}-${field}`}>{label}</label>
      <input
        id={`${id}-${field}`}
        value={details[field] ?? ""}
        placeholder={hint}
        autoComplete="off"
        maxLength={MAX_DETAIL_LENGTH}
        autoFocus={focus === field}
        onChange={(event) => set({ [field]: event.target.value })}
      />
    </div>
  );

  return (
    <form className={styles.form} noValidate onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor={`${id}-condition`}>{form.condition}</label>
        <input
          id={`${id}-condition`}
          value={details.condition}
          autoComplete="off"
          maxLength={MAX_DETAIL_LENGTH}
          autoFocus={focus === "condition"}
          aria-invalid={missing}
          aria-describedby={missing ? `${id}-missing` : undefined}
          onChange={(event) => {
            set({ condition: event.target.value });
            setMissing(false);
          }}
        />
        {missing && (
          <p className={styles.error} id={`${id}-missing`}>
            {form.conditionMissing}
          </p>
        )}
      </div>
      <div className={styles.two}>
        {periods && (
          <div className={styles.field}>
            <label htmlFor={`${id}-period`}>{form.whenInLife}</label>
            <select
              id={`${id}-period`}
              value={periodKey}
              onChange={(event) => setPeriodKey(event.target.value)}
            >
              {periods.map(({ key, label }) => (
                <option key={key} value={key}>
                  {label}
                </option>
              ))}
            </select>
          </div>
        )}
        {text("when", form.when, form.whenHint)}
        <div className={styles.field}>
          <label htmlFor={`${id}-status`}>{form.now}</label>
          <select
            id={`${id}-status`}
            value={details.status ?? ""}
            onChange={(event) =>
              set({
                status: (event.target.value || undefined) as
                  FindingStatus | undefined,
              })
            }
          >
            <option value="">{form.notSaid}</option>
            {FINDING_STATUSES.map((status) => (
              <option key={status} value={status}>
                {words.statuses[status]}
              </option>
            ))}
          </select>
        </div>
      </div>
      <div className={styles.field}>
        <span className={styles.label} id={`${id}-hospital`}>
          {form.hospital}
        </span>
        <div
          className={styles.chips}
          role="group"
          aria-labelledby={`${id}-hospital`}
        >
          {HOSPITAL_STAYS.map((stay: HospitalStay) => (
            <button
              key={stay}
              type="button"
              className={styles.chip}
              aria-pressed={details.hospitalised === stay}
              onClick={() =>
                set({
                  hospitalised:
                    details.hospitalised === stay ? undefined : stay,
                })
              }
            >
              {words.hospitalChoices[stay]}
            </button>
          ))}
        </div>
      </div>
      {details.hospitalised === "yes" &&
        text("stayLength", form.stayLength, form.stayHint)}
      <div className={styles.two}>
        {text("procedure", form.procedure, form.ifAny)}
        {text("medication", form.medication, form.ifAny)}
      </div>
      {text("notes", form.notes, form.ifAny)}
      <div className={styles.formRow}>
        <ChatButton type="submit" disabled={busy}>
          {submitLabel}
        </ChatButton>
        <ChatButton variant="text" onClick={onCancel}>
          {form.cancel}
        </ChatButton>
        {onRemove && (
          <ChatButton
            variant="danger"
            className={styles.remove}
            onClick={onRemove}
          >
            {form.remove}
          </ChatButton>
        )}
      </div>
    </form>
  );
}
