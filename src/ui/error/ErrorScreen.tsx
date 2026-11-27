import type { ReactNode } from "react";
import { copy } from "@/copy/en";
import { Logo } from "@/ui/components/Logo";
import { LooseLattice } from "./LooseLattice";
import styles from "./ErrorScreen.module.css";

type ErrorScreenProps = {
  eyebrow: string;
  heading: string;
  text: string;
  // The main way on, then anything else.
  actions: ReactNode;
};

// The 404 page and the "something went wrong" page share this calm layout.
export function ErrorScreen({
  eyebrow,
  heading,
  text,
  actions,
}: ErrorScreenProps) {
  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <a href={copy.logo.homeHref} aria-label={copy.logo.homeLabel}>
          <Logo size="header" />
        </a>
      </header>
      <main className={styles.main}>
        <div className={styles.words}>
          <p className={styles.eyebrow}>{eyebrow}</p>
          <h1 className={styles.heading}>{heading}</h1>
          <p className={styles.text}>{text}</p>
          <div className={styles.actions}>{actions}</div>
        </div>
        <div className={styles.toy}>
          <LooseLattice />
        </div>
      </main>
    </div>
  );
}

export function SecondaryLink({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) {
  return (
    <a href={href} className={styles.secondary}>
      {children}
    </a>
  );
}

export const primaryButtonClass = styles.primary;
