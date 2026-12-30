"use client";

import styles from "./view-switch.module.css";

/** Two or three views of one area, always in sight. `data-tab` is what the Help guides and the tour look for. */
export function ViewSwitch<View extends string>({
  label,
  value,
  options,
  onChange,
  help,
}: {
  label: string;
  value: View;
  options: readonly { value: View; label: string; count?: number }[];
  onChange: (value: View) => void;
  help?: string;
}) {
  return (
    <div className="cms-segmented" role="group" aria-label={label} data-help={help}>
      {options.map(option => (
        <button
          key={option.value}
          type="button"
          data-tab={option.value}
          aria-pressed={option.value === value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
          {Boolean(option.count) && <small className={styles.count}>{option.count}</small>}
        </button>
      ))}
    </div>
  );
}
