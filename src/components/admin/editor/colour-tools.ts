import { contrastRatio, mixColors, onAccent, paletteFor, readableText } from "@/lib/theme";
import type { DesignVariant, SiteConfig, Section } from "@/lib/types";

/** Colours of the website for the tools of the editor, and whether something in them can be read. */
export type NamedColour = { colour: string; name: string };

/** The website's own colours, each once, in the order people think of them. */
export function websiteColours(site: SiteConfig, variant: DesignVariant): NamedColour[] {
  const palette = paletteFor(site, variant);
  const list: NamedColour[] = [
    { colour: palette.text, name: "Textfarbe" },
    { colour: palette.primary, name: "Hauptfarbe" },
    { colour: palette.accent, name: "Akzentfarbe" },
    { colour: palette.background, name: "Hintergrund" },
    { colour: palette.surface, name: "Fläche" },
    { colour: "#ffffff", name: "Weiß" },
    { colour: "#111111", name: "Schwarz" },
  ];
  const seen = new Set<string>();
  return list.filter(({ colour }) => {
    const key = sixDigits(colour);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Ground and ink of the four colour worlds a section can have. */
export function sectionWorlds(
  site: SiteConfig,
  variant: DesignVariant,
): { value: Section["design"]["theme"]; label: string; ground: string; ink: string }[] {
  const palette = paletteFor(site, variant);
  const dark = contrastRatio(palette.primary, "#ffffff") >= 4.5 ? palette.primary : palette.text;
  return [
    { value: "light", label: "Hell", ground: palette.background, ink: palette.text },
    { value: "soft", label: "Sanft", ground: palette.surface, ink: palette.text },
    {
      value: "accent",
      label: "Akzent",
      ground: palette.accent,
      ink: onAccent(palette.text, palette.background, palette.accent),
    },
    { value: "dark", label: "Dunkel", ground: dark, ink: readableText(dark) === "#ffffff" ? "#ffffff" : palette.text },
  ];
}

export function sixDigits(colour: string): string {
  const value = colour.replace("#", "").toLowerCase();
  return "#" + (value.length === 3 ? [...value].map(char => char + char).join("") : value.slice(0, 6));
}

/** "rgb(12, 34, 56)" as computed by the browser. Transparent and other colour spaces: undefined. */
export function hexOf(computed: string): string | undefined {
  const parts = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)$/.exec(computed);
  if (!parts || (parts[4] !== undefined && Number(parts[4]) < 0.9)) return undefined;
  return "#" + [1, 2, 3].map(index => Number(parts[index]).toString(16).padStart(2, "0")).join("");
}

/** The plain colour an element stands on. A photo or a gradient below it has no single colour: undefined. */
export function groundOf(element: Element | null): string | undefined {
  for (let node = element; node; node = node.parentElement) {
    const { backgroundColor, backgroundImage } = getComputedStyle(node);
    if (backgroundImage !== "none") return undefined;
    const colour = hexOf(backgroundColor);
    if (colour) return colour;
    if (node.matches("[data-canvas-page]")) return "#ffffff";
  }
  return undefined;
}

/** The colour itself if it can be read on this ground, otherwise the nearest shade of it that can. */
export function readableShade(colour: string, ground: string, wanted = 4.5): string {
  const own = sixDigits(colour);
  if (contrastRatio(own, ground) >= wanted) return own;
  const goal = contrastRatio("#ffffff", ground) > contrastRatio("#000000", ground) ? "#ffffff" : "#000000";
  for (let share = 0.04; share < 1; share += 0.04) {
    const shade = mixColors(own, goal, share);
    if (contrastRatio(shade, ground) >= wanted) return shade;
  }
  return goal;
}
