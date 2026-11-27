import { copy } from "@/copy/en";
import { EnvelopeIcon, QMark } from "./Icons";
import styles from "./StartScreen.module.css";

const { start } = copy.chat;

export function StartScreen() {
  return (
    <div className={styles.hello}>
      <QMark className={styles.mark} />
      <h1 className={styles.title}>{start.hello}</h1>
      <p className={styles.intro}>{start.intro}</p>
      <p className={styles.later}>
        <EnvelopeIcon size={16} />
        <span>{start.later}</span>
      </p>
    </div>
  );
}
