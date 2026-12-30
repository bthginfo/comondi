import type { CSSProperties } from "react";
import type { DocumentDesign } from "@/lib/business/design";
import type { SheetKind } from "./sheets";
import styles from "./papers.module.css";

/** A sheet from a distance: paper, accent, logo and lines in the colours of the settings. Too small to be read. */
export function MiniSheet({ kind, design }: { kind: SheetKind; design: DocumentDesign }) {
  const letter = kind !== "document";
  const colours = {
    "--paper": design.paper,
    "--accent": design.accent,
    "--ink": design.ink,
    "--around": letter ? design.emailBackground : design.paper,
    "--round": `${Math.min(8, design.buttonRadius / 2.4)}px`,
    "--logo": `${design.logoWidth / 5.4}px`,
  } as CSSProperties;
  return (
    <span
      className={styles.mini}
      data-letter={letter || undefined}
      data-layout={design.layout}
      style={colours}
      aria-hidden="true"
    >
      <span>
        {design.logoDataUrl ? (
          <img src={design.logoDataUrl} alt="" data-align={design.logoAlign} />
        ) : (
          <b>{design.brandName}</b>
        )}
        <i data-title="" />
        <i data-lines="" />
        {letter ? <i data-button="" /> : <i data-table="" />}
        <i data-foot="" />
      </span>
    </span>
  );
}
