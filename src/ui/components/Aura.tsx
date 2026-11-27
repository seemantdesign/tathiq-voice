import styles from "./Aura.module.css";

// Member pastels blending together: many people's histories in one place. Radial
// gradients and transforms only, because a CSS blur filter is too slow on budget phones.
export function Aura() {
  return (
    <div className={styles.aura} aria-hidden="true" data-aura>
      <span />
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}
