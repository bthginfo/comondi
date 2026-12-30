"use client";

import type { CSSProperties } from "react";
import { useSiteLanguage } from "../../site-language";
import { useBindings } from "../kit/bindings";
import { sectionMeasures, SectionShell } from "../kit/shell";
import type { VariantSectionProps } from "../types";
import styles from "./showcase.module.css";

/** Cord lengths of the lamps in px; they repeat so that neighbours always differ. */
const drops = [44, 104, 66, 124, 52, 88];

/** How a job runs, from left to right on one cable: every station hangs from it as a lamp that lights its text. */
export function ShowcaseLine(props: VariantSectionProps) {
  const { section } = props;
  const b = useBindings(props);
  const { say } = useSiteLanguage();
  const d = section.design;
  const colors: Record<string, [background: string, text: string, beam: string]> = {
    light: ["var(--ws-paper)", "var(--ws-palette-text)", "var(--lamplight)"],
    soft: ["var(--ws-palette-surface)", "var(--ws-palette-text)", "var(--lamplight)"],
    dark: ["var(--wall)", "var(--wall-ink)", "color-mix(in oklab, var(--glow) 24%, var(--wall))"],
    accent: ["var(--glow)", "var(--glow-ink)", "color-mix(in oklab, #fff 42%, var(--glow))"],
  };
  const [background, text, beam] = colors[d.theme];
  // Up to five lamps hang on one cable, more share several.
  const rows = b.items.length > 5 ? Math.ceil(b.items.length / 4) : 1;
  return (
    <SectionShell
      {...props}
      className={styles.line}
      style={
        {
          "--surface": d.background || background,
          "--ink": d.textColor || text,
          "--light": d.accentColor || (d.theme === "accent" ? "#fff" : "var(--glow)"),
          "--beam": d.background || d.accentColor ? "color-mix(in oklab, var(--light) 30%, var(--surface))" : beam,
          ...sectionMeasures(d),
        } as CSSProperties
      }
    >
      <header className={styles.lineHead}>
        {b.heading(styles.quiet)}
        <div>
          {b.text("subheading", "p", styles.lead)}
          {b.text("text", "p", styles.text)}
        </div>
      </header>
      <ol
        className={styles.stations}
        data-rows={rows}
        style={{ "--cols": Math.ceil(b.items.length / rows) } as CSSProperties}
      >
        {b.items.map((item, index) => (
          <li
            key={item.id}
            data-item-id={item.id}
            style={{ "--drop": `${drops[index % drops.length]}px`, "--i": index } as CSSProperties}
          >
            <span className={styles.lamp} aria-hidden="true" />
            {b.itemText(item, index, "title", "h3")}
            {b.itemText(item, index, "text", "p", styles.text)}
            {b.details(item, index, styles.details)}
            {b.itemLink(item, index, say("Mehr dazu", "Read more"), "ws-text-button")}
          </li>
        ))}
      </ol>
      {b.actions(styles.lineActions)}
    </SectionShell>
  );
}
