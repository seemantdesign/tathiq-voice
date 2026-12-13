import { copy } from "@/copy/en";
import { ArrowLink } from "./ArrowLink";
import { Aura } from "./Aura";
import { Button } from "./Button";
import { Label } from "./Label";
import styles from "./Hero.module.css";

export function Hero() {
  return (
    <section className={styles.hero} data-hero>
      <Aura />
      <div className="wrap">
        <div className={styles.body}>
          <Label className={styles.label}>{copy.hero.label}</Label>
          <h1 className={styles.statement} data-reveal>
            {copy.hero.title}
          </h1>
          <p className={`${styles.statement} ${styles.subtle}`} data-reveal>
            {copy.hero.statement}
          </p>
          <div className={styles.actions} data-reveal>
            <Button href={copy.cta.href} size="lg" className={styles.button}>
              {copy.cta.label}
            </Button>
            <span className={styles.note}>{copy.hero.note}</span>
            <ArrowLink
              href={copy.hero.demo.href}
              label={copy.hero.demo.label}
              size="sm"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
