import { Logo } from "@/ui/components/Logo";
import styles from "./ChatHeader.module.css";

// Holds the logo in place while this browser's saved session is looked up.
export function ChatLoading() {
  return (
    <header className={styles.header}>
      <Logo size="header" />
    </header>
  );
}
