"use client";

import { useEffect, useRef, useState } from "react";
import { copy, type DemoExample } from "@/copy/en";
import styles from "./DemoPanel.module.css";

const { demo } = copy;
const SWAP_MS = 220;

export function DemoPanel() {
  const [selected, setSelected] = useState(0);
  const [shown, setShown] = useState(0);
  const swapTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(swapTimer.current), []);

  const choose = (index: number) => {
    setSelected(index);
    clearTimeout(swapTimer.current);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(index);
      return;
    }
    swapTimer.current = setTimeout(() => setShown(index), SWAP_MS);
  };

  return (
    <div className={styles.demo} data-reveal>
      <div
        className={styles.prompts}
        role="group"
        aria-label={demo.examplesLabel}
      >
        <div className={styles.trySaying}>{demo.trySaying}</div>
        {demo.examples.map((example, index) => (
          <button
            key={example.question}
            type="button"
            className={styles.prompt}
            aria-pressed={index === selected}
            onClick={() => choose(index)}
          >
            <span>{example.question}</span>
            <span className={styles.promptArrow} aria-hidden="true">
              →
            </span>
          </button>
        ))}
      </div>
      <div className={styles.chat} aria-live="polite">
        <div className={styles.chatTop}>
          <span className={styles.chatName}>
            <i />
            {demo.chatName}
          </span>
          <span className={styles.chatPrivate}>
            {demo.privateShort}
            <span className={styles.chatPrivateLong}>{demo.privateLong}</span>
          </span>
        </div>
        <div
          className={`${styles.chatBody} ${shown === selected ? "" : styles.swapping}`}
        >
          <Conversation example={demo.examples[shown]} />
        </div>
      </div>
    </div>
  );
}

function Conversation({ example }: { example: DemoExample }) {
  return (
    <>
      <div className={styles.userMessage}>{example.question}</div>
      <div className={styles.meta}>{example.meta}</div>
      <p className={styles.reply}>{example.answer}</p>
      {example.rows.length > 0 && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th>{demo.tableHeadings.person}</th>
              <th>{demo.tableHeadings.detail}</th>
              <th className={styles.wideOnly}>{demo.tableHeadings.when}</th>
              <th className={styles.wideOnly}>{demo.tableHeadings.notes}</th>
            </tr>
          </thead>
          <tbody>
            {example.rows.map((row) => (
              <tr
                key={row.detail}
                className={row.needsDetail ? styles.flagged : undefined}
              >
                <td>
                  <span className={styles.person} data-person={row.person}>
                    <i />
                    {demo.people[row.person]}
                  </span>
                </td>
                <td>
                  {row.detail}
                  <span className={styles.whenNarrow}>{row.when}</span>
                  {row.needsDetail && (
                    <span className={styles.tag}>{demo.needsDetail}</span>
                  )}
                </td>
                <td className={styles.wideOnly}>{row.when}</td>
                <td className={styles.wideOnly}>{row.notes}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className={styles.nudge}>
        <span>{example.nudge}</span>
        {example.choices && (
          // Pictures of the real choices: this is a demo, so they aren't controls.
          <span className={styles.choices}>
            <span className={styles.choice}>{example.choices[0]}</span>
            <span className={styles.choicePrimary}>{example.choices[1]}</span>
          </span>
        )}
      </div>
    </>
  );
}
