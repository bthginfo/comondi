import type { CSSProperties } from "react";
import type { SectionDesign } from "@/lib/types";
import { sectionMeasures } from "../kit/shell";

/**
 * Colours of a section in design 7: paper or night, one line colour. Colours chosen for a single section in the CMS go
 * first; the button pair always comes from the same two values, so its text can never disappear.
 */
export function surface(d: SectionDesign): CSSProperties {
  const paper = (name: string, line: string) => ({
    surface: `var(--${name})`,
    ink: "var(--paper-ink)",
    line: `var(--${line})`,
    onLine: "var(--line-ink)",
    small: `var(--${name}-small)`,
    hint: `var(--${name}-hint)`,
  });
  const turned = (surface: string, ink: string, hint: string) => ({
    surface: `var(--${surface})`,
    ink: `var(--${surface}-ink)`,
    line: `var(--${ink})`,
    onLine: `var(--${surface})`,
    small: `var(--${ink})`,
    hint: `var(--${hint})`,
  });
  const tone = {
    light: paper("paper", "line"),
    soft: paper("shade", "shade-line"),
    dark: turned("night", "night-line", "night-hint"),
    accent: turned("line", "line-ink", "line-hint"),
  }[d.theme];
  const colours: Record<`--${string}`, string | number> = {
    "--surface": d.background || tone.surface,
    "--ink": d.textColor || tone.ink,
    "--accent": d.accentColor || tone.line,
    "--accent-ink": d.accentColor ? "var(--surface)" : tone.onLine,
    // Small type and example words to write over are measured against the paper. A section with colours of its own takes
    // its text colour and a mixed tone instead.
    ...(d.background || d.accentColor
      ? { "--accent-small": "var(--ink)" }
      : { "--accent-small": tone.small, "--hint": tone.hint }),
    ...sectionMeasures(d),
  };
  return colours as CSSProperties;
}
