import type { ReactNode } from "react";
import styles from "./Button.module.css";

type ButtonProps = {
  href: string;
  children: ReactNode;
  size?: "md" | "lg";
  className?: string;
};

export function Button({
  href,
  children,
  size = "md",
  className,
}: ButtonProps) {
  const classes = [styles.button, styles[size], className]
    .filter(Boolean)
    .join(" ");
  return (
    <a href={href} className={classes}>
      {children}
    </a>
  );
}
