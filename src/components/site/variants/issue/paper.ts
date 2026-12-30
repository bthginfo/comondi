import type { CSSProperties } from "react";
import { contrast, type Paper } from "@/lib/design-tones";
import type { ContentItem, ImageValue, SectionDesign } from "@/lib/types";
import { sectionMeasures } from "../kit/shell";

/** Number of sheets in the pile (paperTones in src/lib/design-tones.ts), set as --paper-0 … --paper-4 on the page. */
export const SHEETS = 5;

const darkInk = (ink: string) => contrast(ink, "#ffffff") > contrast(ink, "#000000");

/** All sheets of the page as custom properties, so that every part only names the number of its sheet. */
export function pile(papers: readonly Paper[]): CSSProperties {
  return Object.fromEntries(
    papers.flatMap((paper, index) => [
      [`--paper-${index}`, paper.background],
      [`--ink-${index}`, paper.text],
      [`--pale-${index}`, paper.pale],
      [`--pale-ink-${index}`, paper.paleText],
      // Black ink darkens the paper, white ink on dark paper lightens it.
      [`--print-${index}`, darkInk(paper.text) ? "multiply" : "screen"],
    ]),
  ) as CSSProperties;
}

/** One sheet: its colour, the ink on it and the pair of the filled button, which is always the sheet turned round. */
export const sheet = (index: number): CSSProperties => {
  const tone = ((index % SHEETS) + SHEETS) % SHEETS;
  return {
    "--surface": `var(--paper-${tone})`,
    "--ink": `var(--ink-${tone})`,
    "--pale": `var(--pale-${tone})`,
    "--pale-ink": `var(--pale-ink-${tone})`,
    "--print": `var(--print-${tone})`,
    "--button": "var(--ink)",
    "--button-ink": "var(--surface)",
  } as CSSProperties;
};

/**
 * The sheet of a post. Posts are counted from the oldest one, starting with the accent: a post keeps its colour in the
 * list, on its own page and when newer posts follow.
 */
export const postSheet = (item?: Pick<ContentItem, "order">) => (item?.order ?? 0) + 1;

/** Sheet of a section, with the colours chosen for this section in the CMS first. */
export function sectionSheet(d: SectionDesign, index: number): CSSProperties {
  return {
    ...sheet(index),
    ...(d.theme === "dark" ? { "--surface": "var(--night)", "--ink": "var(--night-ink)", "--print": "screen" } : {}),
    ...(d.background ? { "--surface": d.background } : {}),
    ...(d.textColor ? { "--ink": d.textColor } : {}),
    ...sectionMeasures(d),
  } as CSSProperties;
}
/** Number of the sheet a section asks for with its colour setting. */
export const themeSheet = (theme: SectionDesign["theme"]) => (theme === "accent" ? 1 : 0);

/**
 * How a picture lies on the paper: a subject without background stands on the lower edge of its sheet, a wide one
 * (a field, a skyline) fills the whole width, a photo is printed on the paper in the ink of the sheet.
 */
export type PictureKind = "field" | "object" | "print" | "none";
export function pictureKind(image?: ImageValue): PictureKind {
  if (!image?.src) return "none";
  if (!image.cutout) return "print";
  return (image.width ?? 1) / (image.height ?? 1) >= 1.8 ? "field" : "object";
}
