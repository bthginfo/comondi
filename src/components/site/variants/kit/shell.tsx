"use client";

// Measures of all shared section types in designs 6–8.
import "@/styles/variant-modern.css";
import type { CSSProperties, ReactNode } from "react";
import { useAdminLanguage } from "@/components/admin/admin-language";
import type { SectionDesign } from "@/lib/types";
import type { VariantSectionProps } from "../types";

/**
 * The outer element of a section in designs 6–8: anchor, selection on the CMS canvas and the settings a section has in
 * every design. Same attributes as the shared renderer (site-view.tsx), so canvas tools, colours and tests find it.
 */
export function SectionShell({
  section,
  editable,
  selected,
  onSelect,
  className = "",
  style,
  children,
}: VariantSectionProps & { className?: string; style?: CSSProperties; children: ReactNode }) {
  const { t } = useAdminLanguage();
  const d = section.design;
  return (
    <section
      id={section.anchor || section.id}
      data-section-id={section.id}
      data-section-type={section.type}
      data-theme={d.theme}
      className={`${className}${editable ? " ws-editable-section" : ""}${selected ? " ws-section-selected" : ""}${
        section.visible ? "" : " ws-section-hidden"
      }`}
      style={{ ...style, ...(d.border ? { borderWidth: d.border } : {}) }}
      onClick={editable ? () => onSelect?.() : undefined}
    >
      {editable && (
        <button
          type="button"
          className="ws-section-select"
          onClick={event => {
            event.stopPropagation();
            onSelect?.();
          }}
          aria-label={t("{p1} auswählen", { p1: section.name })}
        >
          {section.name}
          {!section.visible && t(" · ausgeblendet")}
        </button>
      )}
      {children}
    </section>
  );
}

/** Spacing, size and heading typeface of a section as custom properties. */
export function sectionMeasures(d: SectionDesign): Record<`--${string}`, string | number> {
  return {
    "--scale": Number.isFinite(d.fontScale) ? Math.max(0.6, Math.min(1.6, d.fontScale)) : 1,
    "--room": d.spacing === "compact" ? 0.68 : d.spacing === "airy" ? 1.3 : 1,
    "--heading": d.headingFont === "sans" ? "var(--font-body)" : "var(--ws-display)",
  };
}
