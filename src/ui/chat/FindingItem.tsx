"use client";

import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { copy } from "@/copy/en";
import type { FindingEdit } from "@/flow/engine";
import type { Finding } from "@/flow/types";
import { ChatButton } from "./ChatButton";
import styles from "./DeclarationPanel.module.css";

const { panel } = copy.chat;

type FindingItemProps = {
  finding: Finding;
  fresh: boolean;
  flashColour: string;
  disabled: boolean;
  onEdit: (id: string, edit: FindingEdit) => Promise<boolean>;
  onRemove: (finding: Finding) => void;
};

export function FindingItem({
  finding,
  fresh,
  flashColour,
  disabled,
  onEdit,
  onRemove,
}: FindingItemProps) {
  const [editing, setEditing] = useState(false);
  const editRef = useRef<HTMLButtonElement>(null);
  const wasEditing = useRef(false);

  // Keeps keyboard users in place when the form closes.
  useEffect(() => {
    if (wasEditing.current && !editing) editRef.current?.focus();
    wasEditing.current = editing;
  }, [editing]);

  if (editing) {
    return (
      <FindingEditForm
        finding={finding}
        disabled={disabled}
        onCancel={() => setEditing(false)}
        onSave={async (edit) => {
          // Stays open if it couldn't be saved, so nothing typed is lost.
          if (await onEdit(finding.id, edit)) setEditing(false);
        }}
      />
    );
  }

  const meta = [finding.when, finding.notes].filter(Boolean).join(" · ");
  return (
    <div
      className={fresh ? `${styles.item} ${styles.fresh}` : styles.item}
      style={
        fresh ? ({ "--flash": flashColour } as React.CSSProperties) : undefined
      }
    >
      <div className={styles.itemText}>
        <div className={styles.condition}>{finding.condition}</div>
        {meta && <div className={styles.meta}>{meta}</div>}
        {finding.needsDetail && (
          <span className={styles.tag}>{panel.needsDetail}</span>
        )}
      </div>
      <div className={styles.itemActions}>
        <button
          ref={editRef}
          type="button"
          disabled={disabled}
          aria-label={panel.itemLabel(panel.edit, finding.condition)}
          onClick={() => setEditing(true)}
        >
          {panel.edit}
        </button>
        <button
          type="button"
          disabled={disabled}
          aria-label={panel.itemLabel(panel.remove, finding.condition)}
          onClick={() => onRemove(finding)}
        >
          {panel.remove}
        </button>
      </div>
    </div>
  );
}

type FindingEditFormProps = {
  finding: Finding;
  disabled: boolean;
  onCancel: () => void;
  onSave: (edit: FindingEdit) => void;
};

function FindingEditForm({
  finding,
  disabled,
  onCancel,
  onSave,
}: FindingEditFormProps) {
  const id = useId();
  const [condition, setCondition] = useState(finding.condition);
  const [when, setWhen] = useState(finding.when);
  const [notes, setNotes] = useState(finding.notes);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!condition.trim()) return;
    onSave({
      condition: condition.trim(),
      when: when.trim(),
      notes: notes.trim(),
    });
  };

  const fields = [
    {
      key: "condition",
      label: panel.form.condition,
      value: condition,
      set: setCondition,
    },
    { key: "when", label: panel.form.when, value: when, set: setWhen },
    { key: "notes", label: panel.form.notes, value: notes, set: setNotes },
  ];

  return (
    <form className={styles.editForm} onSubmit={submit}>
      {fields.map((field) => (
        <div key={field.key}>
          <label htmlFor={`${id}-${field.key}`}>{field.label}</label>
          <input
            id={`${id}-${field.key}`}
            value={field.value}
            required={field.key === "condition"}
            autoFocus={field.key === "condition"}
            onChange={(event) => field.set(event.target.value)}
          />
        </div>
      ))}
      <div className={styles.editActions}>
        <ChatButton type="submit" disabled={disabled || !condition.trim()}>
          {panel.form.save}
        </ChatButton>
        <ChatButton variant="text" onClick={onCancel}>
          {panel.form.cancel}
        </ChatButton>
      </div>
    </form>
  );
}
