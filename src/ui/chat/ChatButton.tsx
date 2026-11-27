import type { ButtonHTMLAttributes, Ref } from "react";
import styles from "./ChatButton.module.css";

type ChatButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "ghost" | "white" | "text" | "danger";
  ref?: Ref<HTMLButtonElement>;
};

export function ChatButton({
  variant = "primary",
  className,
  type = "button",
  ...props
}: ChatButtonProps) {
  return (
    <button
      type={type}
      className={[styles.button, styles[variant], className]
        .filter(Boolean)
        .join(" ")}
      {...props}
    />
  );
}
