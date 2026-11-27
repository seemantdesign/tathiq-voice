import { copy } from "@/copy/en";
import styles from "./ArrowLink.module.css";

type ArrowLinkProps = {
  href: string;
  label: string;
  size?: "sm" | "md";
  newTab?: boolean;
};

export function ArrowLink({
  href,
  label,
  size = "md",
  newTab = false,
}: ArrowLinkProps) {
  return (
    <a
      href={href}
      className={`${styles.link} ${styles[size]}`}
      {...(newTab && { target: "_blank", rel: "noopener noreferrer" })}
    >
      {label}
      {newTab && (
        <span className="sr-only"> {copy.links.opensInNewTab}</span>
      )}{" "}
      <span className={styles.arrow} aria-hidden="true">
        →
      </span>
    </a>
  );
}
