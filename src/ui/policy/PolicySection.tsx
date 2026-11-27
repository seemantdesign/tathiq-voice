import type { PolicyBlock, PolicySection as Section } from "@/copy/policy";
import { PolicyText } from "./PolicyText";
import styles from "./Policy.module.css";

function Block({ block }: { block: PolicyBlock }) {
  if (block.kind === "paragraph") {
    return (
      <p>
        <PolicyText text={block.text} />
      </p>
    );
  }
  if (block.kind === "list") {
    return (
      <ul>
        {block.items.map((item, index) => (
          <li key={index}>
            <PolicyText text={item} />
          </li>
        ))}
      </ul>
    );
  }
  return (
    // Scrolls sideways inside its card on a phone, so the page itself never does.
    <div
      className={styles.table}
      role="region"
      tabIndex={0}
      aria-label={block.label}
    >
      <table>
        <thead>
          <tr>
            {block.head.map((cell, index) => (
              <th key={index} scope="col">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {block.rows.map(([first, ...rest], row) => (
            <tr key={row}>
              <th scope="row">{first}</th>
              {rest.map((cell, index) => (
                <td key={index}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function PolicySection({
  section,
  short = false,
}: {
  section: Section;
  short?: boolean;
}) {
  return (
    <section
      id={section.id}
      className={short ? styles.short : styles.section}
      data-policy-section
    >
      <h2>{section.heading}</h2>
      {section.blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </section>
  );
}
