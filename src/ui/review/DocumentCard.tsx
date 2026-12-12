import { copy } from "@/copy/en";
import type { DeclarationDocument } from "@/flow/document";
import { Logo } from "@/ui/components/Logo";
import styles from "./Declaration.module.css";

const { declaration } = copy;

// The declaration as it's printed and as the PDF shows it: no tables, no dividers.
export function DocumentCard({ document }: { document: DeclarationDocument }) {
  return (
    <article className={styles.doc} aria-label={declaration.docTitle}>
      <Logo size="document" />
      <h2 className={styles.docTitle}>{declaration.docTitle}</h2>
      <p className={styles.docMeta}>
        {declaration.docMeta(document.people.length, document.date)}
      </p>
      {document.people.map((person) => (
        <section key={person.id} className={styles.person}>
          <h3>{person.heading}</h3>
          {person.details.length > 0 && (
            <p className={styles.personMeta}>{person.details.join(" · ")}</p>
          )}
          {person.groups.length === 0 && person.checks.length === 0 && (
            <p className={styles.nothing}>{declaration.nothing}</p>
          )}
          {person.groups.map((group) => (
            <div key={group.title}>
              <h4 className={styles.group}>{group.title}</h4>
              <ul className={styles.lines}>
                {group.items.map((item) => (
                  <li key={item.id} className={styles.line}>
                    <span className={styles.condition}>{item.condition}</span>
                    {item.status && (
                      <span className={styles.status}>{item.status}</span>
                    )}
                    {item.details.length > 0 && (
                      <span className={styles.facts}>
                        {item.details.map((detail, index) => (
                          // Two details can read the same, so the position is the key.
                          <span key={index}>
                            {index > 0 && " · "}
                            <span
                              className={
                                detail.warning ? styles.unsure : undefined
                              }
                            >
                              {detail.text}
                            </span>
                          </span>
                        ))}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
          {person.checks.length > 0 && (
            <div>
              <h4 className={styles.group}>{declaration.checks.title}</h4>
              <ul className={styles.lines}>
                {person.checks.map((check) => (
                  <li
                    key={check.text}
                    className={`${styles.line} ${styles.facts}`}
                  >
                    <span className={check.warning ? styles.unsure : undefined}>
                      {check.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      ))}
      <div className={styles.foot}>
        <p>
          <strong>{declaration.footStrong}</strong> {declaration.footRest}
        </p>
        <p>{declaration.footNote}</p>
      </div>
    </article>
  );
}
