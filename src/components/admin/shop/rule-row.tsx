"use client";

import type { ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import styles from "./rules.module.css";

/** One rule as a line that says what it does. It opens in place, only one at a time. */
export function RuleRow({
  id,
  title,
  detail,
  value,
  quiet,
  open,
  onToggle,
  children,
}: {
  id: string;
  title: string;
  detail?: string;
  value: string;
  /** Switched off: it stays in the list, but nobody meets it. */
  quiet?: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  return (
    <li className={styles.rule} data-open={open || undefined} data-quiet={quiet || undefined}>
      <button type="button" aria-expanded={open} aria-controls={`rule-${id}`} onClick={onToggle}>
        <span>
          <strong>{title}</strong>
          {detail && <small>{detail}</small>}
        </span>
        <span>{value}</span>
        <ChevronDown size={18} strokeWidth={1.8} aria-hidden="true" />
      </button>
      {open && (
        <div id={`rule-${id}`} className={styles.form}>
          {children}
        </div>
      )}
    </li>
  );
}
