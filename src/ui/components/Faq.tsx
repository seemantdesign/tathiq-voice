import { copy } from "@/copy/en";
import styles from "./Faq.module.css";

const { faq } = copy;

export function Faq() {
  return (
    <section className={styles.faq} id="faq">
      <div className="wrap">
        <div className={styles.grid}>
          <div data-reveal>
            <h2 className={styles.title}>{faq.title}</h2>
            <p className={styles.intro}>{faq.intro}</p>
          </div>
          <div data-reveal>
            <div className={styles.items}>
              {faq.items.map((item, index) => (
                <details key={item.question} open={index === 0}>
                  <summary>
                    {item.question}
                    <span className={styles.icon} aria-hidden="true" />
                  </summary>
                  <p>{item.answer}</p>
                </details>
              ))}
            </div>
            <a href={faq.ask.href} className={styles.ask}>
              {faq.ask.question}
              <span className={styles.askAction}>
                {faq.ask.action}{" "}
                <span className={styles.askArrow} aria-hidden="true">
                  →
                </span>
              </span>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
