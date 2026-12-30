"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { dialogReturn } from "@/lib/dialog-focus";
import styles from "./stage-dialog.module.css";

/**
 * A dialog that takes the whole window and lays out its own content: the section library for posts, the look before
 * publishing. The Escape key and the back button of a phone close it; the focus returns to where it came from.
 */
export function StageDialog({
  labelledBy,
  help,
  className = "",
  onClose,
  children,
}: {
  labelledBy: string;
  help?: string;
  className?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(
    typeof document === "undefined" ? null : (document.activeElement as HTMLElement),
  );
  useEffect(() => {
    const element = dialog.current;
    const returnTo = opener.current;
    if (element && !element.open) {
      // What the content focuses while it mounts keeps the focus.
      const wished = element.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
      element.showModal();
      (element.querySelector<HTMLElement>("[data-autofocus]") ?? wished ?? element).focus({ preventScroll: true });
    }
    return () => {
      if (element?.open) element.close();
      queueMicrotask(() => {
        if (document.activeElement && document.activeElement !== document.body) return;
        dialogReturn(returnTo, document.getElementById("cms-main"))?.focus({ preventScroll: true });
      });
    };
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`${styles.stage} ${className}`}
      aria-labelledby={labelledBy}
      tabIndex={-1}
      data-help={help}
      onCancel={event => {
        event.preventDefault();
        onClose();
      }}
      onClose={event => {
        // Browsers end a dialog on a repeated Escape without asking.
        if (event.target === dialog.current && !dialog.current.open) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
