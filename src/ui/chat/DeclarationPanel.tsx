"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
} from "react";
import { copy } from "@/copy/en";
import { buildDeclaration } from "@/flow/declaration";
import type { FindingEdit } from "@/flow/engine";
import type { Finding, FlowState } from "@/flow/types";
import { FindingItem } from "./FindingItem";
import { CloseIcon } from "./Icons";
import { Modal } from "./Modal";
import { personColour } from "./person-colour";
import styles from "./DeclarationPanel.module.css";

const { chat } = copy;
const { panel } = chat;
const COLUMN_WIDTH = "(min-width: 960px)";
const UNDO_MS = 6_000;

function subscribeToWidth(listener: () => void) {
  const query = matchMedia(COLUMN_WIDTH);
  query.addEventListener("change", listener);
  return () => query.removeEventListener("change", listener);
}

type RemovedFinding = { finding: Finding; index: number };

type DeclarationPanelProps = {
  state: FlowState;
  disabled: boolean;
  onClose: () => void;
  onEdit: (id: string, edit: FindingEdit) => Promise<boolean>;
  onRemove: (finding: Finding) => Promise<boolean>;
  onRestore: (finding: Finding, index: number) => Promise<boolean>;
};

export function DeclarationPanel(props: DeclarationPanelProps) {
  const isColumn = useSyncExternalStore(
    subscribeToWidth,
    () => matchMedia(COLUMN_WIDTH).matches,
    () => false,
  );
  const titleId = useId();

  if (isColumn) {
    return (
      <aside className={styles.column} aria-labelledby={titleId}>
        <PanelContent {...props} titleId={titleId} focusOnOpen />
      </aside>
    );
  }
  return (
    <Modal
      className={styles.overlay}
      labelledBy={titleId}
      onClose={props.onClose}
    >
      <div className={styles.overlayInner}>
        <div className={styles.grab} aria-hidden="true" />
        <PanelContent {...props} titleId={titleId} />
      </div>
    </Modal>
  );
}

function PanelContent({
  state,
  disabled,
  onClose,
  onEdit,
  onRemove,
  onRestore,
  titleId,
  focusOnOpen,
}: DeclarationPanelProps & { titleId: string; focusOnOpen?: boolean }) {
  const declaration = buildDeclaration(state);
  const closeRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const tabPanelId = useId();

  // Follows the person being discussed, until someone picks a tab during that person.
  const currentId = state.people[state.currentPerson]?.id;
  const [picked, setPicked] = useState<{ during?: string; id: string } | null>(
    null,
  );
  const selectedId =
    picked && picked.during === currentId ? picked.id : currentId;
  const person =
    declaration.people.find(({ id }) => id === selectedId) ??
    declaration.people[0];

  const [removed, setRemoved] = useState<RemovedFinding[]>([]);
  const periodsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusOnOpen) closeRef.current?.focus();
  }, [focusOnOpen]);

  const onTabKey = (event: KeyboardEvent, index: number) => {
    const count = declaration.people.length;
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    const nextIndex = (index + step + count) % count;
    setPicked({ during: currentId, id: declaration.people[nextIndex].id });
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <>
      <button
        ref={closeRef}
        type="button"
        className={styles.close}
        aria-label={panel.close}
        onClick={onClose}
      >
        <CloseIcon />
      </button>
      <div className={styles.head}>
        <h2 id={titleId} className={styles.title}>
          {panel.title}
        </h2>
        <p className={styles.status}>
          {panel.status(
            declaration.periodsDone,
            declaration.periodsTotal,
            declaration.itemsRecorded,
            declaration.needsDetail,
          )}
        </p>
      </div>
      <div className={styles.tabs} role="tablist" aria-label={panel.people}>
        {declaration.people.map((tab, index) => (
          <button
            key={tab.id}
            ref={(node) => {
              tabRefs.current[index] = node;
            }}
            type="button"
            role="tab"
            id={`${tabPanelId}-${tab.id}`}
            className={styles.tab}
            aria-selected={tab.id === person.id}
            aria-controls={tabPanelId}
            tabIndex={tab.id === person.id ? 0 : -1}
            onClick={() => setPicked({ during: currentId, id: tab.id })}
            onKeyDown={(event) => onTabKey(event, index)}
          >
            <i
              aria-hidden="true"
              style={{ background: personColour(tab.colourIndex).surface }}
            >
              {tab.name[0]?.toUpperCase()}
            </i>
            {tab.name}
          </button>
        ))}
      </div>
      <div
        className={styles.periods}
        id={tabPanelId}
        role="tabpanel"
        aria-labelledby={`${tabPanelId}-${person.id}`}
        tabIndex={0}
        ref={periodsRef}
      >
        {person.periods.map(({ period, state: periodState, findings }) => (
          <div
            key={period.key}
            className={styles.period}
            data-state={periodState}
          >
            <div className={styles.periodHead}>
              <b>{chat.periodLabel(period)}</b>
              <span className={styles.state} data-state={periodState}>
                {panel.states[periodState]}
              </span>
            </div>
            {findings.length > 0 && (
              <div className={styles.items}>
                {findings.map((finding) => (
                  <FindingItem
                    key={finding.id}
                    finding={finding}
                    fresh={state.freshFindingIds.includes(finding.id)}
                    flashColour={personColour(person.colourIndex).surface}
                    disabled={disabled}
                    onEdit={async (id, edit) => {
                      const saved = await onEdit(id, edit);
                      // A line that moved period takes its Edit button with it.
                      requestAnimationFrame(() => {
                        if (document.activeElement === document.body) {
                          periodsRef.current?.focus();
                        }
                      });
                      return saved;
                    }}
                    onRemove={async (item) => {
                      const index = state.findings.indexOf(item);
                      if (await onRemove(item)) {
                        setRemoved((list) => [
                          ...list,
                          { finding: item, index },
                        ]);
                      }
                    }}
                  />
                ))}
              </div>
            )}
            {periodState === "done" && findings.length === 0 && (
              <p className={styles.nothing}>{panel.nothing}</p>
            )}
          </div>
        ))}
      </div>
      {removed.map(({ finding, index }) => (
        <UndoRow
          key={finding.id}
          condition={finding.condition}
          disabled={disabled}
          onExpire={() =>
            setRemoved((list) =>
              list.filter((item) => item.finding.id !== finding.id),
            )
          }
          onUndo={async () => {
            if (!(await onRestore(finding, index))) return;
            setRemoved((list) =>
              list.filter((item) => item.finding.id !== finding.id),
            );
            periodsRef.current?.focus();
          }}
        />
      ))}
      <div className={styles.footer}>{panel.footer}</div>
    </>
  );
}

type UndoRowProps = {
  condition: string;
  disabled: boolean;
  onExpire: () => void;
  onUndo: () => void;
};

function UndoRow({ condition, disabled, onExpire, onUndo }: UndoRowProps) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const expire = useRef(onExpire);

  useEffect(() => {
    expire.current = onExpire;
  });

  // The row replaces the button that was just pressed, so focus moves here.
  useEffect(() => {
    buttonRef.current?.focus();
    const timer = setTimeout(() => expire.current(), UNDO_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={styles.undo} role="status">
      <span>{panel.removed(condition)}</span>
      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        onClick={onUndo}
      >
        {panel.undo}
      </button>
    </div>
  );
}
