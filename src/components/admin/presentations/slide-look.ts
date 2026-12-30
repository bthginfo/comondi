import { contrast, hexToOklch, isHexColor, normalizeHex, oklchToHex } from "@/lib/cms-accent";
import { cmsTypeface } from "@/lib/cms-typefaces";
import type { SiteConfig } from "@/lib/types";

/** What a slide of the design "Leinwand" takes from the website: the light stage, as every new presentation begins. */
export interface SlideLook {
  site: string;
  ink: string;
  surface: string;
  brand: string;
  onBrand: string;
  font: string;
}

const hex = (value: unknown, fallback: string) => (isHexColor(value) ? normalizeHex(value) : fallback);

export function slideLook(config?: SiteConfig): SlideLook {
  const theme = config?.theme;
  const variant = config?.designVariant ?? 1;
  const palette = theme?.palettes?.[variant] ?? theme?.palettes?.[1];
  const ink = hex(palette?.primary ?? theme?.primary, "#142b27");
  const brand = hex(theme?.brandColor || palette?.accent || theme?.accent, "#2563c9");
  const seed = hexToOklch(ink);
  const body = theme?.bodyFont ?? theme?.font;
  return {
    site: config?.name ?? "",
    ink: seed.l < 0.45 ? ink : oklchToHex({ l: 0.27, c: Math.min(seed.c, 0.06), h: seed.h }),
    surface: oklchToHex({ l: 0.965, c: Math.min(seed.c, 0.014), h: seed.h }),
    brand,
    onBrand: contrast("#ffffff", brand) >= 4.5 ? "#ffffff" : seed.l < 0.45 ? ink : "#0b0f14",
    font: cmsTypeface(theme?.headingFont ?? (theme?.font === "dm-sans" ? body : "manrope")) ?? "var(--cms-title-font)",
  };
}
