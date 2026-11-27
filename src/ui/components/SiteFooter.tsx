import { copy } from "@/copy/en";
import { FooterWordmark } from "./FooterWordmark";
import { Logo } from "./Logo";
import styles from "./SiteFooter.module.css";

const { footer } = copy;

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className="wrap">
        <div className={styles.top}>
          <div className={styles.brand}>
            <Logo size="footer" />
            <p>{footer.tagline}</p>
          </div>
          <nav className={styles.columns} aria-label={footer.navLabel}>
            {footer.columns.map((column) => (
              <div key={column.title}>
                <h2>{column.title}</h2>
                {column.links.map((link) =>
                  "newTab" in link ? (
                    <a
                      key={link.label}
                      href={link.href}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {link.label}
                      <span className="sr-only">
                        {" "}
                        {copy.links.opensInNewTab}
                      </span>
                    </a>
                  ) : (
                    <a key={link.label} href={link.href}>
                      {link.label}
                    </a>
                  ),
                )}
              </div>
            ))}
          </nav>
        </div>
        <div className={styles.bar}>
          <span>{footer.copyright}</span>
          {footer.legal.map((link) => (
            <a key={link.label} href={link.href}>
              {link.label}
            </a>
          ))}
          <span className={styles.disclaimer}>{footer.disclaimer}</span>
        </div>
        <FooterWordmark />
      </div>
    </footer>
  );
}
