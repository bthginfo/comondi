"use client";

// Zeitfeld (Sekunden) der Untertitel: Beim Tippen bleibt der Text stehen, erst beim Verlassen wird er begrenzt.

import { useState } from "react";
import { enteredSeconds } from "@/lib/flyers/video";

export function SecondsInput({
  value,
  min,
  max,
  label,
  onChange,
}: {
  value: number;
  min: number;
  max?: number;
  label?: string;
  onChange: (value: number) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const apply = (text: string, done: boolean) => {
    const next = enteredSeconds(text, min, max, done);
    if (next !== null && next !== value) onChange(next);
    setDraft(done ? null : text);
  };
  return (
    <input
      type="number"
      step={0.1}
      min={0}
      aria-label={label}
      value={draft ?? value}
      onChange={event => apply(event.target.value, false)}
      onBlur={() => draft !== null && apply(draft, true)}
      onKeyDown={event => {
        if (event.key === "Enter" && draft !== null) apply(draft, true);
      }}
    />
  );
}
