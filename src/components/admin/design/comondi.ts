import { isStageDesign } from "@/lib/comondi-designs";
import { comondiDesignNames, comondiMotion } from "@/lib/comondi-motion";
import type { ColorPalette, ComondiDesign, ComondiMotionSettings, SiteConfig } from "@/lib/types";
import type { Choice } from "./choices";

/**
 * co:mondi in the design area: the website has designs of its own (src/components/site/comondi) in place of those of
 * the starter, and colours of its own to come back to. A further design appears here with its name in
 * `comondiDesignNames`.
 */
export const isComondiSite = (config: SiteConfig) => Boolean(config.comondiMotion);
export const comondiDesignOf = (config: SiteConfig): ComondiDesign => config.comondiMotion?.design ?? "kosmos";
export const withMotion = (config: SiteConfig, patch: Partial<ComondiMotionSettings>): SiteConfig => ({
  ...config,
  comondiMotion: { ...comondiMotion(config.comondiMotion), ...patch },
});

/** Designs that bring paper and ink of their own. Of the colours of the website they take the accent. */
const ownPaper = new Set<ComondiDesign>(["atlas"]);
export const hasOwnPaper = (config: SiteConfig) => isComondiSite(config) && ownPaper.has(comondiDesignOf(config));
/** Designs whose colours belong to their pictures: nothing of the palette reaches them. */
export const hasOwnColours = (config: SiteConfig) => isComondiSite(config) && isStageDesign(comondiDesignOf(config));

export function comondiDesigns(config: SiteConfig): Choice[] {
  const design = comondiDesignOf(config);
  return (Object.keys(comondiDesignNames) as ComondiDesign[]).map(value => ({
    key: "design-" + value,
    name: comondiDesignNames[value],
    config: value === design ? config : withMotion(config, { design: value }),
    chosen: value === design,
  }));
}

/** Navy space and the pink of the logo. */
export const comondiPalette: ColorPalette = {
  primary: "#0b1020",
  accent: "#ed62b9",
  background: "#060a15",
  text: "#f2f3f8",
  surface: "#121a2c",
  border: "#263048",
};

export function comondiColours(config: SiteConfig): SiteConfig {
  const { brandColor: _brand, paletteStyle: _style, ...theme } = config.theme;
  const { accent, background } = comondiPalette;
  return {
    ...config,
    theme: { ...theme, primary: background, accent, background, palettes: { ...theme.palettes, 1: comondiPalette } },
  };
}
