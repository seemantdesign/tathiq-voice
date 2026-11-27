import { copy } from "@/copy/en";
import { Label } from "./Label";
import styles from "./HowWeWork.module.css";

export function HowWeWork() {
  return (
    <section className={styles.how} id="how">
      <div className="wrap">
        <div className={styles.grid}>
          <Label as="h2" className={styles.label}>
            {copy.how.label}
          </Label>
          <div className={styles.rows}>
            {copy.how.rows.map((row) => (
              <div
                className={styles.row}
                id={row.id}
                key={row.title}
                data-reveal
              >
                <div className={styles.title}>{row.title}</div>
                <p className={styles.text}>{row.text}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
