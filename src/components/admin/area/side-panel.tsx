"use client";

import { useEffect, useId, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Modal } from "../admin-ui";
import { SINGLE_PANE, useMedia } from "./area";
import styles from "./side-panel.module.css";

/**
 * Settings beside the thing they belong to. On a wide screen the panel stands at the right edge and leaves the rest
 * usable, so every change can be seen at once; on a narrow one it comes up as a sheet.
 */
export function SidePanel({
  title,
  onClose,
  children,
  help,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  help?: string;
}) {
  const { t } = useAdminLanguage();
  const id = useId();
  const narrow = useMedia(SINGLE_PANE);
  const panel = useRef<HTMLElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    if (narrow) return;
    const opener = document.activeElement as HTMLElement | null;
    const element = panel.current;
    element?.focus({ preventScroll: true });
    return () => {
      // Back to where the panel was asked for, unless the person has gone on somewhere else.
      if (element?.contains(document.activeElement) || document.activeElement === document.body)
        opener?.focus?.({ preventScroll: true });
    };
  }, [narrow]);
  if (narrow)
    return (
      <Modal title={title} onClose={onClose} drawer help={help}>
        <div className={styles.sheet}>{children}</div>
      </Modal>
    );
  return (
    <aside
      ref={panel}
      className={styles.panel}
      aria-labelledby={id}
      tabIndex={-1}
      data-help={help}
      onKeyDown={event => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.stopPropagation();
        close.current();
      }}
    >
      <header className={styles.head}>
        <h2 id={id}>{title}</h2>
        <button type="button" className="cms-icon-button" aria-label={t("Schließen")} onClick={onClose}>
          <X size={18} strokeWidth={1.8} aria-hidden="true" />
        </button>
      </header>
      <div className={styles.body}>{children}</div>
    </aside>
  );
}
