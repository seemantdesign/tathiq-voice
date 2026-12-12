"use client";

import { useEffect, useRef, useState } from "react";
import { copy } from "@/copy/en";
import { checkLines, formatIsoDate } from "@/flow/document";
import {
  addingFor,
  pillLabel,
  possessive,
  reviewDetails,
  reviewHeading,
  reviewPeriodLabel,
} from "@/flow/people-labels";
import {
  allChecked,
  dateInIndia,
  openQuestions,
  type DetailAnswer,
  type FindingDetails,
} from "@/flow/review";
import type { Finding, FlowState, GroupBy, Person } from "@/flow/types";
import { ChatButton } from "@/ui/chat/ChatButton";
import { BackIcon, PersonIcon, TickIcon } from "@/ui/chat/Icons";
import { personColour } from "@/ui/chat/person-colour";
import { FindingForm, type FormField } from "./FindingForm";
import { NameForm } from "./NameForm";
import { ReviewItem } from "./ReviewItem";
import {
  StatusToast,
  TOAST_MS,
  UNDO_TOAST_MS,
  type Toast,
} from "./StatusToast";
import styles from "./Review.module.css";

const { review } = copy;

export type ReviewActions = {
  revise: (id: string, details: FindingDetails) => Promise<boolean>;
  add: (
    personId: string,
    periodKey: string,
    details: FindingDetails,
  ) => Promise<boolean>;
  answer: (id: string, answer: DetailAnswer) => Promise<boolean>;
  check: (personId: string) => Promise<boolean>;
  name: (personId: string, name: string) => Promise<boolean>;
  groupBy: (groupBy: GroupBy) => Promise<boolean>;
  create: () => Promise<boolean>;
};

type ReviewScreenProps = {
  state: FlowState;
  review: ReviewActions;
  onRemove: (finding: Finding) => Promise<boolean>;
  onRestore: (finding: Finding, index: number) => Promise<boolean>;
  onBack: () => void;
  onCreated: () => void;
};

type Editing = { id: string; focus: FormField; hospitalYes?: boolean } | null;

const detailsOf = (finding: Finding): FindingDetails => ({
  condition: finding.condition,
  when: finding.when,
  status: finding.status,
  hospitalised: finding.hospitalised,
  stayLength: finding.stayLength,
  procedure: finding.procedure,
  medication: finding.medication,
  notes: finding.notes,
});

const blank: FindingDetails = { condition: "", when: "", notes: "" };

function Avatar({
  person,
  index,
  size,
}: {
  person: Person;
  index: number;
  size: "step" | "person";
}) {
  return (
    <span
      className={size === "step" ? styles.avatarStep : styles.avatarPerson}
      style={{ background: personColour(index).surface }}
      aria-hidden="true"
    >
      {person.name ? person.name.charAt(0).toUpperCase() : <PersonIcon />}
    </span>
  );
}

export function ReviewScreen({
  state,
  review: actions,
  onRemove,
  onRestore,
  onBack,
  onCreated,
}: ReviewScreenProps) {
  const { people } = state;
  const firstUnchecked = people.findIndex(({ checked }) => !checked);
  const [current, setCurrent] = useState(Math.max(firstUnchecked, 0));
  const [editing, setEditing] = useState<Editing>(null);
  const [adding, setAdding] = useState(false);
  const [naming, setNaming] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [busy, setBusy] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const confirmRef = useRef<HTMLDivElement>(null);

  // A person can be removed in the chat while this screen is closed.
  const index = Math.min(current, people.length - 1);
  const person = people[index];
  const questions = openQuestions(state, person.id);
  const whose = possessive(person, people, "yours");
  const everyone = allChecked(state);
  const nextUnchecked = people.find(({ checked }) => !checked);
  const subject = review.subject(person.relationship);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(
      () => setToast(null),
      toast.undo ? UNDO_TOAST_MS : TOAST_MS,
    );
    return () => window.clearTimeout(timer);
  }, [toast]);

  const openPerson = (next: number) => {
    setCurrent(next);
    setEditing(null);
    setAdding(false);
    setNaming(false);
    scrollRef.current?.scrollTo(0, 0);
    // After the new person renders, so a screen reader hears who it is.
    requestAnimationFrame(() => headingRef.current?.focus());
  };

  // A short message never pushes away an Undo that's still showing.
  const say = (text: string) =>
    setToast((current) => (current?.undo ? current : { text }));

  // When a form closes, focus goes back to where the person was, not to the page.
  const focusAfterRender = (selector: string) =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(selector)?.focus(),
    );
  const focusLine = (id: string) =>
    focusAfterRender(`#line-${id} button[aria-label]`);
  const focusAdd = () => focusAfterRender("[data-add]");

  const saving = async (work: () => Promise<boolean>) => {
    setBusy(true);
    const ok = await work();
    setBusy(false);
    return ok;
  };

  const remove = async (finding: Finding) => {
    const position = state.findings.findIndex(({ id }) => id === finding.id);
    if (!(await saving(() => onRemove(finding)))) return;
    setEditing(null);
    focusAdd();
    setToast({
      text: review.removed(finding.condition),
      undo: () => {
        setToast(null);
        void onRestore(finding, position);
      },
    });
  };

  const check = async () => {
    if (busy) return;
    if (questions.length) {
      const first = document.getElementById(`line-${questions[0].id}`);
      first?.scrollIntoView({ block: "center" });
      first
        ?.querySelector<HTMLButtonElement>("[data-question] button")
        ?.focus();
      return;
    }
    if (!(await saving(() => actions.check(person.id)))) return;
    say(review.checkedNote(whose));
    const next = people.findIndex(
      ({ id, checked }) => id !== person.id && !checked,
    );
    if (next >= 0) openPerson(next);
    else requestAnimationFrame(() => confirmRef.current?.focus());
  };

  const create = async () => {
    if (await saving(actions.create)) onCreated();
  };

  const periods = person.periods.map((period) => ({
    key: period.key,
    label: reviewPeriodLabel(person, period),
  }));
  const details = reviewDetails(person);

  return (
    <div className={styles.scroll} ref={scrollRef}>
      <main className={styles.page}>
        <button type="button" className={styles.back} onClick={onBack}>
          <BackIcon />
          {review.back}
        </button>
        <h1 className={styles.title}>{review.title}</h1>
        <p className={styles.lede}>{review.lede}</p>

        <ol className={styles.steps} aria-label={review.people}>
          {people.map((someone, position) => {
            const label = pillLabel(someone, people);
            return (
              <li key={someone.id}>
                <button
                  type="button"
                  className={styles.step}
                  aria-current={position === index ? "step" : undefined}
                  onClick={() => openPerson(position)}
                >
                  <Avatar person={someone} index={position} size="step" />
                  <span className={styles.stepName}>
                    {label.name}
                    {label.age && (
                      <span className={styles.stepAge}> {label.age}</span>
                    )}
                  </span>
                  {someone.checked && (
                    <span className={styles.tick}>
                      <TickIcon />
                      <span className="sr-only">{review.checked}</span>
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ol>

        <div className={styles.who}>
          <Avatar person={person} index={index} size="person" />
          <div>
            <h2 tabIndex={-1} ref={headingRef}>
              {reviewHeading(person)}
            </h2>
            <p>
              {details.join(" · ")}
              {!person.name && !naming && (
                <>
                  {details.length > 0 && " · "}
                  <button
                    type="button"
                    className={styles.inlineLink}
                    onClick={() => setNaming(true)}
                  >
                    {review.addName}
                  </button>
                </>
              )}
            </p>
          </div>
        </div>
        {naming && (
          <NameForm
            label={person.relationship ? review.theirName : review.yourName}
            onSave={async (name) => {
              const ok = await saving(() => actions.name(person.id, name));
              if (ok) {
                setNaming(false);
                say(review.nameAdded);
              }
              return ok;
            }}
            onCancel={() => setNaming(false)}
          />
        )}

        {person.periods.map((period) => {
          const lines = state.findings.filter(
            (f) => f.personId === person.id && f.periodKey === period.key,
          );
          return (
            <section key={period.key} className={styles.period}>
              <h3
                className={styles.periodLabel}
                style={{ ["--dot" as string]: personColour(index).dot }}
              >
                {reviewPeriodLabel(person, period)}
              </h3>
              {lines.length === 0 && (
                <p className={styles.nothing}>{review.nothing}</p>
              )}
              {lines.map((finding) =>
                editing?.id === finding.id ? (
                  <article
                    key={finding.id}
                    className={styles.item}
                    id={`line-${finding.id}`}
                  >
                    <FindingForm
                      initial={{
                        ...detailsOf(finding),
                        ...(editing.hospitalYes
                          ? { hospitalised: "yes" as const }
                          : {}),
                      }}
                      submitLabel={review.form.save}
                      focus={editing.focus}
                      onSubmit={async (changed) => {
                        const ok = await actions.revise(finding.id, changed);
                        if (ok) {
                          setEditing(null);
                          say(review.saved);
                          focusLine(finding.id);
                        }
                        return ok;
                      }}
                      onCancel={() => {
                        setEditing(null);
                        focusLine(finding.id);
                      }}
                      onRemove={() => void remove(finding)}
                    />
                  </article>
                ) : (
                  <ReviewItem
                    key={finding.id}
                    finding={finding}
                    subject={subject}
                    disabled={busy}
                    onEdit={() => {
                      setAdding(false);
                      setEditing({ id: finding.id, focus: "condition" });
                    }}
                    onYes={() => {
                      setAdding(false);
                      setEditing({
                        id: finding.id,
                        focus: "stayLength",
                        hospitalYes: true,
                      });
                    }}
                    onAnswer={(answer) =>
                      void saving(() => actions.answer(finding.id, answer))
                    }
                  />
                ),
              )}
            </section>
          );
        })}

        {checkLines(state, person).length > 0 && (
          <section className={styles.period}>
            <h3
              className={styles.periodLabel}
              style={{ ["--dot" as string]: personColour(index).dot }}
            >
              {copy.declaration.checks.title}
            </h3>
            {checkLines(state, person).map((check) => (
              <p key={check.text} className={styles.nothing}>
                {check.text}
              </p>
            ))}
          </section>
        )}

        {adding ? (
          <div className={styles.addCard}>
            <h3>{review.addFor(addingFor(person))}</h3>
            <FindingForm
              initial={blank}
              submitLabel={review.form.add}
              periods={periods}
              onSubmit={async (details, periodKey) => {
                const ok = await actions.add(
                  person.id,
                  periodKey ?? periods[0].key,
                  details,
                );
                if (ok) {
                  setAdding(false);
                  say(review.added);
                  focusAdd();
                }
                return ok;
              }}
              onCancel={() => {
                setAdding(false);
                focusAdd();
              }}
            />
          </div>
        ) : (
          <button
            type="button"
            className={styles.add}
            data-add
            onClick={() => {
              setEditing(null);
              setAdding(true);
            }}
          >
            {review.addButton}
          </button>
        )}

        <div className={styles.confirm} ref={confirmRef} tabIndex={-1}>
          {everyone ? (
            <>
              <h2 className={styles.allSet}>{review.allSet}</h2>
              <p>{review.allSetText(formatIsoDate(dateInIndia(new Date())))}</p>
              <ChatButton
                className={styles.large}
                disabled={busy}
                onClick={() => void create()}
              >
                {review.create}
              </ChatButton>
            </>
          ) : person.checked ? (
            <>
              <p className={styles.checkedNote}>
                <TickIcon />
                {review.alreadyChecked(whose)}
              </p>
              {nextUnchecked && (
                <ChatButton
                  onClick={() => openPerson(people.indexOf(nextUnchecked))}
                >
                  {review.next(reviewHeading(nextUnchecked))}
                </ChatButton>
              )}
            </>
          ) : (
            <>
              <p>{review.confirm}</p>
              {questions.length > 0 && (
                <p className={styles.why} id="check-why">
                  {review.answerFirst(questions.length)}
                </p>
              )}
              <ChatButton
                className={styles.large}
                aria-disabled={questions.length > 0 || busy}
                aria-describedby={questions.length ? "check-why" : undefined}
                onClick={() => void check()}
              >
                {review.checkButton(possessive(person, people, "mine"))}
              </ChatButton>
            </>
          )}
        </div>
      </main>
      <StatusToast toast={toast} />
    </div>
  );
}
