"use client";

// The controls inside the panels of the Social Studio: numbers, colours, sliders, choices.

import { useEffect, useId, useRef, type ReactNode } from "react";
import { numericDraft } from "@/lib/social/numeric-input";
import { useAdminLanguage } from "@/components/admin/admin-language";
import styles from "./social.module.css";

export function NumberBox({
  label,
  value,
  min = -10000,
  max = 10000,
  step = 1,
  unit,
  onChange,
}: {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const editing = useRef(false);
  const display = (number: number) => String(Math.round(number * 100) / 100);
  useEffect(() => {
    if (input.current && !editing.current) input.current.value = display(value);
  }, [value]);
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <span className={styles.unit}>
        <input
          ref={input}
          className={styles.input}
          type="number"
          inputMode="decimal"
          defaultValue={display(value)}
          min={min}
          max={max}
          step={step}
          onFocus={event => {
            editing.current = true;
            event.currentTarget.select();
          }}
          onChange={event => {
            const next = numericDraft(event.currentTarget.value, min, max);
            if (next !== null) onChange(next);
          }}
          onBlur={event => {
            const next = numericDraft(event.currentTarget.value, min, max, true);
            editing.current = false;
            event.currentTarget.value = display(next ?? value);
            if (next !== null && next !== value) onChange(next);
          }}
          onKeyDown={event => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
        />
        {unit && <em aria-hidden="true">{unit}</em>}
      </span>
    </label>
  );
}

/** The colours of the design as round samples, any other colour through the wheel at the end. */
export function ColorRow({
  label,
  value,
  onChange,
  palette,
  transparent = false,
  quiet = false,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  palette: string[];
  transparent?: boolean;
  /** The panel already carries the name: it is only read out. */
  quiet?: boolean;
}) {
  const { t } = useAdminLanguage();
  const id = useId();
  const colors = [...new Set(palette.map(color => color.toLowerCase()))];
  const own = value !== "transparent" && !colors.includes(value.toLowerCase());
  return (
    <div className={styles.field} role="group" aria-labelledby={id}>
      <span id={id} className={quiet ? styles.srOnly : undefined}>
        {label}
      </span>
      <span className={styles.swatches}>
        {colors.map(color => (
          <button
            key={color}
            type="button"
            className={styles.swatch}
            style={{ background: color }}
            aria-label={`${label}: ${color}`}
            title={color}
            aria-pressed={color === value.toLowerCase()}
            onClick={() => onChange(color)}
          />
        ))}
        {transparent && (
          <button
            type="button"
            className={`${styles.swatch} ${styles.swatchNone}`}
            title={t("Durchsichtig")}
            aria-label={t("{0}: durchsichtig", { 0: label })}
            aria-pressed={value === "transparent"}
            onClick={() => onChange("transparent")}
          />
        )}
        <label className={styles.wheel} data-on={own || undefined} title={t("Eigene Farbe")}>
          <input
            type="color"
            aria-label={t("{0}: eigene Farbe", { 0: label })}
            value={/^#[\da-f]{6}$/i.test(value) ? value : "#142b27"}
            onChange={event => onChange(event.target.value)}
          />
          {own && <i style={{ background: value }} />}
        </label>
      </span>
    </div>
  );
}

export function RangeRow({
  label,
  value,
  min,
  max,
  step,
  text,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  text: string;
  onChange: (value: number) => void;
}) {
  return (
    <label className={styles.range}>
      <span>{label}</span>
      <output>{text}</output>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        onChange={event => onChange(Number(event.target.value))}
      />
    </label>
  );
}

export function PickRow({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className={styles.field}>
      <span>{label}</span>
      <select className={styles.input} value={value} onChange={event => onChange(event.target.value)}>
        {children}
      </select>
    </label>
  );
}

/** Buttons that belong together: alignment, order, bold and italic. */
export function ButtonRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={styles.buttons} role="group" aria-label={label}>
      {children}
    </div>
  );
}
export function MiniButton({
  label,
  text,
  pressed,
  disabled,
  onClick,
  children,
}: {
  label: string;
  /** Written beside the icon. */
  text?: boolean;
  pressed?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children?: ReactNode;
}) {
  return (
    <button
      type="button"
      className={styles.mini}
      aria-label={text ? undefined : label}
      title={text ? undefined : label}
      aria-pressed={pressed}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
      {text && <span>{label}</span>}
    </button>
  );
}
