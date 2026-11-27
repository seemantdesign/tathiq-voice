import { copy } from "@/copy/en";
import { ArrowLink } from "./ArrowLink";
import { Button } from "./Button";
import { DemoPanel } from "./DemoPanel";
import styles from "./ConversationDemo.module.css";

const { demo } = copy;

export function ConversationDemo() {
  return (
    <section className={styles.section}>
      <div className="wrap">
        <div className={styles.head}>
          <h2 className={styles.title} data-reveal>
            {demo.title}
            <br />
            <span className={styles.titleSecond}>{demo.titleSecond}</span>
          </h2>
          <div className={styles.intro} data-reveal>
            <p>{demo.text}</p>
            <div className={styles.links}>
              <Button href={copy.cta.href}>{copy.cta.label}</Button>
              <ArrowLink
                href={copy.sampleLink.href}
                label={copy.sampleLink.label}
                newTab
              />
            </div>
          </div>
        </div>
        <DemoPanel />
        <div className={styles.points}>
          {demo.points.map((point) => (
            <div className={styles.point} key={point.title} data-reveal>
              <strong>{point.title}</strong>
              <p>{point.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
