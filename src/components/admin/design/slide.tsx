"use client";

import { useContext, useState } from "react";
import type { SiteConfig } from "@/lib/types";
import { TryContext } from "./choices";
import styles from "./topics.module.css";

/** A value without steps. The page follows the hand, and letting go keeps it. */
export function Slide({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  text,
  wish,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  text: (value: number) => string;
  wish: (value: number) => SiteConfig;
}) {
  const { show, keep } = useContext(TryContext);
  const [moved, setMoved] = useState<number | null>(null);
  const shown = moved ?? value;
  const settle = () => {
    if (moved === null) return;
    setMoved(null);
    if (moved === value) show(null);
    else keep({ config: wish(moved) });
  };
  return (
    <label className={styles.slide}>
      <span>
        {label}
        <output>{text(shown)}</output>
      </span>
      <input
        type="range"
        className="cms-range"
        min={min}
        max={max}
        step={step}
        value={shown}
        aria-valuetext={text(shown)}
        onChange={event => {
          const next = Number(event.target.value);
          setMoved(next);
          show({ config: wish(next) });
        }}
        onPointerUp={settle}
        // A finger that also scrolls the list ends the pointer without letting it go up.
        onPointerCancel={settle}
        onKeyUp={settle}
        onBlur={settle}
      />
    </label>
  );
}
