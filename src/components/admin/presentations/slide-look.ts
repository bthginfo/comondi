import { contrast, hexToOklch, isHexColor, normalizeHex, oklchToHex } from "@/lib/cms-accent";
import { cmsTypeface } from "@/lib/cms-typefaces";
import type { BrandPalette } from "@/lib/presentation-studio/compose.mjs";
import type { DeckLook } from "@/lib/presentations/looks";
import type { SiteConfig } from "@/lib/types";

/** What a drawn slide takes from the website (design "Leinwand", light stage) or from a palette (design "Plakat"). */
export interface SlideLook {
  site: string;
  ink: string;
  surface: string;
  brand: string;
  onBrand: string;
  font: string;
  /** Grounds of the palette, for the design "Plakat": the slides stand on them one after the other. */
  grounds?: string[];
  paper?: string;
}

/** Ink or paper of a palette on one of its grounds, whichever reads better (as in kit/engine/39-design-poster.js). */
export const inkOn = (ground: string, look: Pick<SlideLook, "ink" | "paper">) =>
  contrast(look.ink, ground) >= contrast(look.paper ?? "#ffffff", ground) ? look.ink : (look.paper ?? "#ffffff");

/** The same website in the look somebody picked for the new presentation. */
export function lookOf(site: SlideLook, look: DeckLook, palettes: BrandPalette[]): SlideLook {
  const palette = look.design === "poster" && (palettes.find(entry => entry.id === look.palette) ?? palettes[0]);
  if (palette) {
    const dark = look.mode === "dark";
    const surface = dark ? palette.ink : palette.paper;
    return {
      ...site,
      // On the dark stage ink and paper change places on the calm slides.
      ink: palette.ink,
      paper: palette.paper,
      surface,
      brand: palette.grounds[0],
      onBrand: inkOn(palette.grounds[0], palette),
      grounds: palette.grounds,
    };
  }
  if (look.design === "canvas" && look.mode === "light") return site;
  const seed = hexToOklch(site.ink);
  const night = look.design === "classic" ? oklchToHex({ l: 0.17, c: Math.min(seed.c, 0.05), h: seed.h }) : site.ink;
  return look.mode === "dark"
    ? { ...site, ink: "#f5f7fa", surface: night, paper: night }
    : { ...site, paper: site.surface };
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
