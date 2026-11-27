import type { PolicyDocument } from "@/copy/policy";
import { Label } from "@/ui/components/Label";
import { SiteFooter } from "@/ui/components/SiteFooter";
import { SiteHeader } from "@/ui/components/SiteHeader";
import { PolicyContents } from "./PolicyContents";
import { PolicySection } from "./PolicySection";
import styles from "./Policy.module.css";

// The privacy policy and the terms of use share this layout.
export function PolicyPage({ document }: { document: PolicyDocument }) {
  const { short, sections } = document;
  return (
    <>
      <SiteHeader />
      <main className={styles.page}>
        <div className="wrap">
          <div className={styles.head}>
            <Label>{document.label}</Label>
            <h1 className={styles.title}>{document.title}</h1>
            <p className={styles.version}>{document.version}</p>
          </div>
          <div className={styles.grid}>
            <PolicyContents
              label={document.contentsLabel}
              sections={[short, ...sections].map(({ id, heading }) => ({
                id,
                heading,
              }))}
            />
            <div className={styles.body}>
              <PolicySection section={short} short />
              {sections.map((section) => (
                <PolicySection key={section.id} section={section} />
              ))}
            </div>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
