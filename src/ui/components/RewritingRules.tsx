import { copy } from "@/copy/en";
import { Typewriter } from "./Typewriter";
import styles from "./RewritingRules.module.css";

const { rules } = copy;

export function RewritingRules() {
  return (
    <section className={styles.rules}>
      <div className="wrap">
        <div className={styles.head}>
          <div
            className={`${styles.fragment} ${styles.fragmentLeft}`}
            aria-hidden="true"
            data-reveal
          >
            <div className={styles.fragmentTitle}>
              {rules.formFragment.title}
            </div>
            {rules.formFragment.questions.map((question) => (
              <div className={styles.question} key={question}>
                {question}
                <span>{rules.formFragment.answer}</span>
              </div>
            ))}
          </div>
          <h2 className={styles.title}>
            <span className="sr-only">
              {rules.titleStart} {rules.words[0]}
            </span>
            <span aria-hidden="true">
              {rules.titleStart} <Typewriter words={rules.words} />
            </span>
          </h2>
          <div
            className={`${styles.fragment} ${styles.fragmentRight}`}
            aria-hidden="true"
            data-reveal
          >
            <div className={styles.fragmentTitle}>
              {rules.declarationFragment.title}
            </div>
            <div className={styles.declaration}>
              {rules.declarationFragment.text}
            </div>
            <div className={styles.signature}>
              {rules.declarationFragment.signature}
            </div>
          </div>
        </div>
        <div className={styles.columns}>
          <div data-reveal>
            {rules.problem.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
          <div data-reveal>
            <p className={styles.lede}>{rules.lede}</p>
            <p>{rules.solution}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
