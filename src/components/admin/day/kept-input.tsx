"use client";

import { useEffect, useRef, useState, type InputHTMLAttributes } from "react";
import { Input } from "../admin-ui";

/**
 * A field whose text is taken apart while it is typed ("S, M, L", "12"). What was typed stays as it is until the field
 * is left, otherwise nobody could write a comma. `kept` holds it even longer: the text could not be read.
 */
export function KeptInput({
  value,
  kept = false,
  onText,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange"> & {
  value: string;
  kept?: boolean;
  onText: (text: string) => void;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const focused = useRef(false);
  useEffect(() => {
    if (!kept && !focused.current) setDraft(null);
  }, [kept, value]);
  return (
    <Input
      {...props}
      value={draft ?? value}
      onFocus={() => {
        focused.current = true;
      }}
      onChange={event => {
        setDraft(event.target.value);
        onText(event.target.value);
      }}
      onBlur={() => {
        focused.current = false;
        if (!kept) setDraft(null);
      }}
    />
  );
}
