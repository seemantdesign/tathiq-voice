import styles from "./Label.module.css";

type LabelProps = {
  children: string;
  as?: "div" | "h2";
  className?: string;
};

export function Label({ children, as: Tag = "div", className }: LabelProps) {
  return (
    <Tag
      className={[styles.label, className].filter(Boolean).join(" ")}
      data-reveal
    >
      {children}
    </Tag>
  );
}
