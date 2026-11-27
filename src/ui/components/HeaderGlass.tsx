import styles from "./HeaderGlass.module.css";

// Progressive blur: five stacked layers, strongest at the top, fading to nothing at
// the bottom edge. One heavy blur would leave a hard line where the header ends.
export function HeaderGlass() {
  return (
    <div className={styles.glass} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
      <i />
    </div>
  );
}
