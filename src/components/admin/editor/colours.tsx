"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Pipette } from "lucide-react";
import { contrastRatio } from "@/lib/theme";
import type { Section } from "@/lib/types";
import { useAdminLanguage } from "../admin-language";
import { readableShade, sixDigits, type NamedColour, type sectionWorlds } from "./colour-tools";
import { variables } from "./tools";
import styles from "./colours.module.css";

/**
 * Colours of the website first, any other one second. A colour is stored when it is settled on: moving through the
 * picker shows every shade on the page, and one step back takes the whole choice away again.
 */
export function ColourRow({
  label,
  value,
  fallback,
  choices,
  ground,
  large = false,
  onTry,
  onChange,
}: {
  label: string;
  value?: string;
  /** What the design uses while nothing else is chosen. */
  fallback?: string;
  choices: readonly NamedColour[];
  /** The ground the colour has to be read on, if it has a single colour. */
  ground?: string;
  /** Large type needs less contrast. */
  large?: boolean;
  onTry?: (colour: string | undefined) => void;
  onChange: (colour: string | undefined) => void;
}) {
  const { t } = useAdminLanguage();
  const [tried, setTried] = useState<string>();
  const timer = useRef<number | undefined>(undefined);
  const pending = useRef<string | undefined>(undefined);
  const store = useRef(onChange);
  useEffect(() => {
    store.current = onChange;
  });
  useEffect(
    () => () => {
      window.clearTimeout(timer.current);
      if (pending.current) store.current(pending.current);
    },
    [],
  );
  const shown = tried ?? value;
  const own = shown && !choices.some(choice => sixDigits(choice.colour) === sixDigits(shown)) ? shown : undefined;
  const wanted = large ? 3 : 4.5;
  const visible = shown ?? fallback;
  const weak = ground && visible && contrastRatio(sixDigits(visible), ground) < wanted;
  function choose(colour: string | undefined) {
    window.clearTimeout(timer.current);
    pending.current = undefined;
    setTried(undefined);
    onChange(colour);
  }
  function settle(colour: string) {
    setTried(colour);
    onTry?.(colour);
    pending.current = colour;
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => choose(colour), 320);
  }
  return (
    <div className={styles.row}>
      <span className={styles.label}>{label}</span>
      <div className={styles.swatches} role="group" aria-label={label}>
        <button
          type="button"
          className={styles.swatch}
          data-auto=""
          aria-pressed={shown === undefined}
          title={t("Wie im Design")}
          aria-label={t("Wie im Design")}
          style={fallback ? variables({ "--swatch": fallback }) : undefined}
          onClick={() => choose(undefined)}
        />
        {choices.map(choice => {
          const chosen = shown !== undefined && sixDigits(shown) === sixDigits(choice.colour);
          return (
            <button
              key={choice.colour}
              type="button"
              className={styles.swatch}
              aria-pressed={chosen}
              title={t(choice.name)}
              aria-label={t(choice.name)}
              style={variables({
                "--swatch": choice.colour,
                "--on-swatch": contrastRatio(sixDigits(choice.colour), "#ffffff") > 2.6 ? "#fff" : "#111",
              })}
              onClick={() => choose(choice.colour)}
            >
              {chosen && <Check size={15} strokeWidth={2.4} aria-hidden="true" />}
            </button>
          );
        })}
        <label
          className={styles.swatch}
          data-own=""
          data-chosen={own ? "" : undefined}
          title={t("Eigene Farbe")}
          style={
            own
              ? variables({
                  "--swatch": own,
                  "--on-swatch": contrastRatio(sixDigits(own), "#ffffff") > 2.6 ? "#fff" : "#111",
                })
              : undefined
          }
        >
          <input
            type="color"
            aria-label={t("Eigene Farbe")}
            value={sixDigits(visible ?? "#395777")}
            onChange={event => settle(event.target.value)}
          />
          <Pipette size={15} strokeWidth={1.9} aria-hidden="true" />
        </label>
      </div>
      {weak && (
        <p className={styles.weak}>
          {t("Auf diesem Untergrund schwer zu lesen.")}{" "}
          <button type="button" onClick={() => choose(readableShade(visible, ground, wanted))}>
            {t("Lesbar machen")}
          </button>
        </p>
      )}
    </div>
  );
}

/** The four colour worlds of a section, each shown as what it is: its ground with type on it. */
export function WorldChoice({
  value,
  worlds,
  onChange,
}: {
  value: Section["design"]["theme"];
  worlds: ReturnType<typeof sectionWorlds>;
  onChange: (value: Section["design"]["theme"]) => void;
}) {
  const { t } = useAdminLanguage();
  return (
    <div className={styles.worlds} role="group" aria-label={t("Farbwelt des Abschnitts")}>
      {worlds.map(world => (
        <button
          key={world.value}
          type="button"
          aria-pressed={value === world.value}
          style={variables({ "--ground": world.ground, "--ink": world.ink })}
          onClick={() => onChange(world.value)}
        >
          <span aria-hidden="true">Aa</span>
          <small>{t(world.label)}</small>
        </button>
      ))}
    </div>
  );
}
