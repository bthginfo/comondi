import styles from "./safety.module.css";

/**
 * A ring that closes: whole and ticked when a check is passed, half when one of two steps is missing, open when nothing
 * is known, with an exclamation mark when something has to be done. While a check runs it turns.
 */
export type MarkState = "whole" | "half" | "open" | "problem" | "busy";

export function Mark({ state }: { state: MarkState }) {
  return (
    <svg className={styles.mark} data-state={state} viewBox="0 0 36 36" aria-hidden="true">
      <circle cx="18" cy="18" r="15" />
      <circle cx="18" cy="18" r="15" pathLength="100" transform="rotate(-90 18 18)" />
      {state === "whole" && <path d="m11.8 18.6 4.4 4.3 8.2-9.3" />}
      {state === "problem" && <path d="M18 11.2v8.4m0 4.6v.1" />}
    </svg>
  );
}
