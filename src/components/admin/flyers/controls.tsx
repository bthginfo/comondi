"use client";

// Small inspector controls: number fields with units, colour swatches, segmented choices.

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { NEUTRAL_SWATCHES, type SwatchColor } from "@/lib/flyers/brand";
import { useFlyerText } from "./i18n";
import { rememberColor, useDocColors, useRecentColors } from "./doc-colors";
import { paletteGroupsOf } from "@/lib/flyers/palettes";
import { useAllPalettes } from "./use-bausteine";
import { enteredNumber } from "@/lib/flyers/units";
import { displayFactor, useDisplayUnit } from "./unit-context";
import styles from "./flyers.module.css";

export function NumberField({
  label,
  value,
  unit,
  min,
  max,
  step = 1,
  onChange,
  mixed = false,
  disabled = false,
}: {
  label: string;
  value: number;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  onChange: (value: number) => void;
  mixed?: boolean;
  disabled?: boolean;
}) {
  const { t, language } = useFlyerText();
  // Digitale Formate zeigen px statt mm/pt; gespeichert wird weiter in mm/pt.
  const display = displayFactor(unit, useDisplayUnit());
  const k = display.factor;
  if (k !== 1) {
    const inner = onChange;
    value = value * k;
    min = min === undefined ? undefined : min * k;
    max = max === undefined ? undefined : max * k;
    step = step * k >= 1 ? Math.round(step * k) : step * k;
    onChange = next => inner(next / k);
  }
  unit = display.label;
  // Converted values (pt or mm shown as px) keep one decimal at most, so 36 pt reads as 48 px, not 47.98.
  const digits = k !== 1 ? 10 : 100;
  const format = (input: number) =>
    language === "en"
      ? String(Math.round(input * digits) / digits)
      : String(Math.round(input * digits) / digits).replace(".", ",");
  const shown = mixed ? "" : format(value);
  const [draft, setDraft] = useState(shown);
  // Also after a change of unit or language, where only the way the value is written differs.
  useEffect(() => {
    setDraft(shown);
  }, [value, shown]);
  const commit = (text: string) => {
    const next = enteredNumber(text, shown, min, max);
    if (next === null) {
      setDraft(shown);
      return;
    }
    setDraft(format(next));
    if (next !== value || mixed) onChange(next);
  };
  return (
    <label className={styles.field}>
      <span>{t(label)}</span>
      <span className={styles.unitInput}>
        <input
          className={styles.input}
          inputMode="decimal"
          value={draft}
          placeholder={mixed ? t("gemischt") : undefined}
          disabled={disabled}
          onChange={event => setDraft(event.target.value)}
          onBlur={event => commit(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit((event.target as HTMLInputElement).value);
            }
            if (event.key === "ArrowUp" || event.key === "ArrowDown") {
              event.preventDefault();
              event.stopPropagation();
              const delta = (event.key === "ArrowUp" ? 1 : -1) * step * (event.shiftKey ? 10 : 1);
              const next = Math.min(
                max ?? Infinity,
                Math.max(
                  min ?? -Infinity,
                  Math.round(((Number(draft.replace(",", ".")) || value) + delta) * 100) / 100,
                ),
              );
              setDraft(format(next));
              onChange(next);
            }
          }}
        />
        {unit && <em aria-hidden="true">{unit}</em>}
      </span>
    </label>
  );
}

export function ColorField({
  label,
  value,
  onChange: change,
  extra = [],
  allowNone = false,
  mixed = false,
}: {
  label: string;
  value: string | null;
  onChange: (value: string | null) => void;
  extra?: SwatchColor[];
  allowNone?: boolean;
  mixed?: boolean;
}) {
  const id = useId();
  const { t } = useFlyerText();
  const docColors = useDocColors();
  const recentColors = useRecentColors();
  const palettes = useAllPalettes();
  const [hex, setHex] = useState(value ?? "");
  useEffect(() => setHex(value ?? ""), [value]);
  const onChange = (next: string | null) => {
    if (next) rememberColor(next);
    change(next);
  };
  // While the pointer moves in the browser's colour picker the colour follows; only the final one counts as used.
  const picker = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const input = picker.current;
    const chosen = () => input && rememberColor(input.value);
    input?.addEventListener("change", chosen);
    return () => input?.removeEventListener("change", chosen);
  }, []);
  const swatches = [...extra, ...NEUTRAL_SWATCHES];
  const known = new Set(swatches.map(swatch => swatch.value.toLowerCase()));
  const inDoc = docColors.filter(color => !known.has(color)).slice(0, 10);
  const recent = recentColors.filter(color => !known.has(color) && !inDoc.includes(color)).slice(0, 8);
  const pick = (color: string, title: string) => (
    <button
      key={title + color}
      type="button"
      className={styles.swatch}
      style={{ background: color }}
      aria-pressed={!mixed && value?.toLowerCase() === color}
      aria-label={`${title} ${color}`}
      title={`${title} (${color})`}
      onClick={() => onChange(color)}
    />
  );
  return (
    <div className={styles.field} role="group" aria-labelledby={id}>
      <span id={id}>
        {t(label)}
        {mixed ? ` (${t("gemischt")})` : ""}
      </span>
      <div className={styles.swatches}>
        {allowNone && (
          <button
            type="button"
            className={`${styles.swatch} ${styles.swatchNone}`}
            aria-pressed={value === null}
            aria-label={t("Keine Farbe")}
            title={t("Keine Farbe")}
            onClick={() => onChange(null)}
          />
        )}
        {swatches.map(swatch => (
          <button
            key={swatch.value + swatch.label}
            type="button"
            className={styles.swatch}
            style={{ background: swatch.value }}
            aria-pressed={!mixed && value?.toLowerCase() === swatch.value}
            aria-label={t(swatch.label)}
            title={`${t(swatch.label)} (${swatch.value})`}
            onClick={() => onChange(swatch.value)}
          />
        ))}
        <input
          ref={picker}
          type="color"
          className={styles.colorInput}
          aria-label={t("{label}: eigene Farbe", { label: t(label) })}
          title={t("Eigene Farbe wählen")}
          value={value ?? "#ffffff"}
          onChange={event => change(event.target.value.toLowerCase())}
        />
      </div>
      {inDoc.length > 0 && (
        <div className={styles.swatchRow}>
          <small>{t("Im Design")}</small>
          <div className={styles.swatches}>{inDoc.map(color => pick(color, t("Im Design")))}</div>
        </div>
      )}
      {recent.length > 0 && (
        <div className={styles.swatchRow}>
          <small>{t("Zuletzt")}</small>
          <div className={styles.swatches}>{recent.map(color => pick(color, t("Zuletzt benutzt")))}</div>
        </div>
      )}
      <details className={styles.moreColors}>
        <summary>{t("Mehr Farben & Paletten")}</summary>
        <label className={styles.hexField}>
          <span>Hex</span>
          <input
            className={styles.input}
            value={hex}
            placeholder="#1f3a5f"
            spellCheck={false}
            onChange={event => {
              const next = event.target.value.trim();
              setHex(next);
              const full = /^#?[0-9a-f]{6}$/i.test(next) ? (next.startsWith("#") ? next : `#${next}`) : null;
              if (full) onChange(full.toLowerCase());
            }}
          />
        </label>
        {paletteGroupsOf(palettes).map(group => (
          <div key={group} className={styles.swatchRow}>
            <small>{t(group)}</small>
            <div className={styles.paletteList}>
              {palettes
                .filter(entry => entry.group === group)
                .map(entry => (
                  <div key={entry.id} className={styles.paletteSwatches} title={t(entry.name)}>
                    {entry.colors.map(color => pick(color, t(entry.name)))}
                  </div>
                ))}
            </div>
          </div>
        ))}
      </details>
    </div>
  );
}

export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
}: {
  label: string;
  value: T | undefined;
  options: { value: T; label: string; icon?: ReactNode; disabled?: boolean }[];
  onChange: (value: T) => void;
  hideLabel?: boolean;
}) {
  const id = useId();
  const { t } = useFlyerText();
  return (
    <div className={styles.field}>
      <span id={id} className={hideLabel ? styles.srOnly : undefined}>
        {t(label)}
      </span>
      <div className={styles.segmented} role="group" aria-labelledby={id}>
        {options.map(option => (
          <button
            key={option.value}
            type="button"
            aria-pressed={value === option.value}
            aria-label={option.icon ? t(option.label) : undefined}
            title={t(option.label)}
            disabled={option.disabled}
            onClick={() => onChange(option.value)}
          >
            {option.icon ?? t(option.label)}
          </button>
        ))}
      </div>
    </div>
  );
}

export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  mixed = false,
}: {
  label: string;
  value: T;
  options: { value: T; label: string }[];
  onChange: (value: T) => void;
  mixed?: boolean;
}) {
  const { t } = useFlyerText();
  return (
    <label className={styles.field}>
      <span>{t(label)}</span>
      <select className={styles.input} value={mixed ? "" : value} onChange={event => onChange(event.target.value as T)}>
        {mixed && (
          <option value="" disabled>
            {t("gemischt")}
          </option>
        )}
        {options.map(option => (
          <option key={option.value} value={option.value}>
            {t(option.label)}
          </option>
        ))}
      </select>
    </label>
  );
}

export function SliderField({
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format: (value: number) => string;
  onChange: (value: number) => void;
}) {
  const { t } = useFlyerText();
  return (
    <label className={styles.field}>
      <span>
        {t(label)}: {format(value)}
      </span>
      <input
        type="range"
        className={styles.slider}
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={event => onChange(Number(event.target.value))}
      />
    </label>
  );
}
