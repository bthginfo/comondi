"use client";

import { useEffect, useRef } from "react";
import { useAdminLanguage } from "../admin-language";
import { HOLD_MS } from "./use-held";
import styles from "./held-mark.module.css";

/**
 * Stands where the two buttons were: what was decided, and the way back while the decision still waits. The ring runs
 * out with it.
 */
export function HeldMark({
  text,
  hint,
  sending,
  onUndo,
}: {
  text: string;
  /** What happens when the time is up. */
  hint?: string;
  sending?: boolean;
  onUndo: () => void;
}) {
  const { t } = useAdminLanguage();
  const back = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // The pressed button is gone; its place in the keyboard order is taken by the way back.
    if (document.activeElement === document.body || !document.activeElement)
      back.current?.focus({ preventScroll: true });
  }, []);
  return (
    <div className={styles.held} role="status">
      <p>
        <strong>{text}</strong>
        {hint && <span>{hint}</span>}
      </p>
      {sending ? (
        <span className={styles.sending}>{t("Wird gespeichert …")}</span>
      ) : (
        <button ref={back} type="button" className="cms-button cms-button--default" onClick={onUndo}>
          <svg
            className={styles.ring}
            viewBox="0 0 20 20"
            aria-hidden="true"
            style={{ animationDuration: HOLD_MS + "ms" }}
          >
            <circle cx="10" cy="10" r="8" />
            <circle cx="10" cy="10" r="8" pathLength={100} style={{ animationDuration: HOLD_MS + "ms" }} />
          </svg>
          {t("Rückgängig")}
        </button>
      )}
    </div>
  );
}
