"use client";

import { useLayoutEffect, useRef, type ReactNode } from "react";

type ModalProps = {
  className?: string;
  labelledBy: string;
  onClose: () => void;
  children: ReactNode;
};

// Native <dialog> traps focus, closes on Escape, and returns focus when it closes.
export function Modal({
  className,
  labelledBy,
  onClose,
  children,
}: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  // Closes before React removes it from the page, or focus can't return to the opener.
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      className={className}
      aria-labelledby={labelledBy}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        // A click on the dialog element itself is a click on its backdrop.
        if (event.target === ref.current) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
