"use client";

import { useId, useState, type FormEvent } from "react";
import { copy } from "@/copy/en";
import { ChatButton } from "@/ui/chat/ChatButton";
import styles from "./Review.module.css";

const { review } = copy;

type NameFormProps = {
  label: string;
  onSave: (name: string) => Promise<boolean>;
  onCancel: () => void;
};

// Names stay optional: saving an empty name just closes the card.
export function NameForm({ label, onSave, onCancel }: NameFormProps) {
  const id = useId();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) {
      onCancel();
      return;
    }
    setBusy(true);
    if (!(await onSave(name))) setBusy(false);
  };

  return (
    <form className={styles.nameForm} noValidate onSubmit={submit}>
      <div className={styles.field}>
        <label htmlFor={`${id}-name`}>{label}</label>
        <input
          id={`${id}-name`}
          value={name}
          maxLength={80}
          autoComplete="off"
          autoFocus
          aria-describedby={`${id}-hint`}
          onChange={(event) => setName(event.target.value)}
        />
      </div>
      <p className={styles.hint} id={`${id}-hint`}>
        {review.nameHint}
      </p>
      <div className={styles.formRow}>
        <ChatButton type="submit" disabled={busy}>
          {review.form.save}
        </ChatButton>
        <ChatButton variant="text" onClick={onCancel}>
          {review.form.cancel}
        </ChatButton>
      </div>
    </form>
  );
}
