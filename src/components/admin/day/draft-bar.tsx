"use client";

import type { ReactNode } from "react";
import styles from "./draft-bar.module.css";

/** Stands at the lower edge as long as the website does not show yet what is written here. */
export function DraftBar({
  shown,
  title,
  text,
  problem,
  help,
  steps,
  children,
}: {
  shown: boolean;
  title: string;
  text: string;
  /** The text says why it cannot be saved. */
  problem?: boolean;
  help: string;
  /** Undo and redo, where the view has them. */
  steps?: ReactNode;
  children: ReactNode;
}) {
  return (
    <>
      {shown && <div className={styles.room} aria-hidden="true" />}
      <div className={styles.place}>
        <div className={styles.bar} data-help={help} data-shown={shown || undefined} inert={!shown}>
          <p role="status" data-problem={problem || undefined}>
            <strong>{title}</strong>
            <span>{text}</span>
          </p>
          {steps && <span className={styles.steps}>{steps}</span>}
          {children}
        </div>
      </div>
    </>
  );
}

/** Lifts the hint with "Rückgängig" above the bar, so that neither covers the other. */
export function AboveBar({ lifted, children }: { lifted: boolean; children: ReactNode }) {
  return (
    <div className={styles.above} data-lifted={lifted || undefined}>
      {children}
    </div>
  );
}
