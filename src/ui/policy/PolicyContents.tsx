"use client";

import { useEffect, useState } from "react";
import styles from "./Policy.module.css";

type PolicyContentsProps = {
  label: string;
  sections: { id: string; heading: string }[];
};

// The desktop "On this page" list, marking the section being read.
export function PolicyContents({ label, sections }: PolicyContentsProps) {
  // The first section is being read until the page scrolls.
  const [current, setCurrent] = useState(sections[0]?.id ?? null);

  useEffect(() => {
    const inView = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) inView.add(entry.target.id);
          else inView.delete(entry.target.id);
        }
        // When two sections share the band, the higher one is the one being read.
        const first = sections.find(({ id }) => inView.has(id));
        if (first) setCurrent(first.id);
      },
      // A section counts as being read once it reaches the upper third of the screen.
      { rootMargin: "-30% 0px -60% 0px" },
    );
    document
      .querySelectorAll("[data-policy-section]")
      .forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [sections]);

  return (
    <nav className={styles.contents} aria-labelledby="policy-contents">
      <p id="policy-contents" className={styles.contentsLabel}>
        {label}
      </p>
      <ol>
        {sections.map(({ id, heading }) => (
          <li key={id}>
            <a
              href={`#${id}`}
              aria-current={current === id ? "location" : undefined}
              // A short last section may never reach the band above, so a click
              // marks it straight away.
              onClick={() => setCurrent(id)}
            >
              {heading}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
