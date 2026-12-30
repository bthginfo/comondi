"use client";

import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { appointmentWallTime } from "@/lib/consultations/format";
import { useAdminLanguage } from "../admin-language";
import { Button, Field, Input } from "../admin-ui";
import type { PlannedSlot } from "./appointments";
import styles from "./add-time.module.css";

/** One more time. After it is open, the next one is already suggested in the same field. */
export function AddTime({
  suggestion,
  minutes,
  busy,
  problem,
  timeInput,
  onAdd,
  onEdit,
}: {
  /** "2027-01-15T14:00" */
  suggestion: string;
  minutes: number;
  busy?: boolean;
  problem?: string;
  timeInput: RefObject<HTMLInputElement | null>;
  onAdd: (slot: PlannedSlot) => void;
  onEdit: () => void;
}) {
  const { t } = useAdminLanguage();
  const problemId = useId();
  const [time, setTime] = useState(suggestion),
    [length, setLength] = useState(String(minutes));
  // A time that is being typed stays when the suggestion moves on with the clock; another day brings its own.
  const typed = useRef(false),
    day = useRef(suggestion.slice(0, 10));
  useEffect(() => {
    const other = suggestion.slice(0, 10) !== day.current;
    day.current = suggestion.slice(0, 10);
    if (typed.current && !other) return;
    typed.current = false;
    setTime(suggestion);
  }, [suggestion]);
  useEffect(() => setLength(String(minutes)), [minutes]);
  return (
    <form
      className={styles.add}
      data-help="appointments-form"
      onSubmit={event => {
        event.preventDefault();
        if (busy) return;
        typed.current = false;
        onAdd({ time, minutes: Number(length) });
      }}
    >
      <Field label={t("Einzelne Zeit")}>
        <input
          ref={timeInput}
          className="cms-input"
          type="datetime-local"
          name="time"
          min={appointmentWallTime(Date.now())}
          required
          value={time}
          aria-invalid={problem ? true : undefined}
          aria-errormessage={problem ? problemId : undefined}
          onChange={event => {
            typed.current = true;
            setTime(event.target.value);
            onEdit();
          }}
        />
      </Field>
      <Field label={t("Dauer in Minuten")}>
        <Input
          type="number"
          name="minutes"
          inputMode="numeric"
          min={15}
          max={90}
          step={5}
          required
          value={length}
          onChange={event => {
            setLength(event.target.value);
            onEdit();
          }}
        />
      </Field>
      <Button type="submit" busy={busy}>
        {t("Freigeben")}
      </Button>
      {problem && (
        <p id={problemId} className={styles.problem} role="alert">
          {problem}
        </p>
      )}
    </form>
  );
}
