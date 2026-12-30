import type { CSSProperties } from "react";
import { cmsTypeface } from "@/lib/cms-typefaces";
import { designTypefaces } from "@/lib/design-typefaces";
import { contrastRatio, paletteFor } from "@/lib/theme";
import type { SiteConfig } from "@/lib/types";

/**
 * Paper, ink and text face of the website for texts that are read and written in the workspace the way they stand on
 * the page. The heading face is already part of the workspace (`--cms-title-*`, src/lib/cms-title.ts).
 *
 * The paper follows the website only while it is light: a black design would turn the light workspace into a dark one.
 * In the dark appearance the stylesheets use the sheet of the workspace instead (post-paper.module.css).
 */
export function siteFace(config: SiteConfig): CSSProperties {
  const variant = config.designVariant ?? 1;
  const { theme } = config;
  const { background, text } = paletteFor(config, variant);
  const body =
    cmsTypeface(theme.bodyFont) ??
    designTypefaces[variant]?.body ??
    (theme.font === "manrope"
      ? '"Manrope Variable", "CMS Manrope", sans-serif'
      : '"DM Sans Variable", "CMS DM Sans", sans-serif');
  const light = contrastRatio(background, "#000000") > 12 && contrastRatio(background, text) >= 7;
  return {
    "--site-body": body,
    ...(light ? { "--site-paper": background, "--site-ink": text } : {}),
  } as CSSProperties;
}
