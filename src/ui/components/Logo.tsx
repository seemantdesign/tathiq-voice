import { copy } from "@/copy/en";
import { LOGO_HEIGHT, LOGO_SHAPES, LOGO_WIDTH } from "@/brand/logo";
import styles from "./Logo.module.css";

type LogoProps = { size: "header" | "footer" | "document" };

export function Logo({ size }: LogoProps) {
  return (
    <svg
      className={`${styles.logo} ${styles[size]}`}
      viewBox={`0 0 ${LOGO_WIDTH} ${LOGO_HEIGHT}`}
      role="img"
      aria-label={copy.logo.name}
    >
      {LOGO_SHAPES.map(({ accent, d }) => (
        <path
          key={d}
          className={accent ? styles.accent : styles.letter}
          d={d}
        />
      ))}
    </svg>
  );
}
