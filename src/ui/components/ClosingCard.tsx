import { copy } from "@/copy/en";
import { ArrowLink } from "./ArrowLink";
import { Button } from "./Button";
import styles from "./ClosingCard.module.css";

export function ClosingCard() {
  return (
    <section className={styles.section}>
      <div className="wrap">
        <div className={styles.card} data-reveal>
          <h2 className={styles.title}>{copy.closing.title}</h2>
          <div>
            <div className={styles.links}>
              <Button href={copy.cta.href}>{copy.cta.label}</Button>
              <ArrowLink
                href={copy.sampleLink.href}
                label={copy.sampleLink.label}
                newTab
              />
            </div>
            <p className={styles.note}>{copy.closing.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
