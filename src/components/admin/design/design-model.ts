import {
  checkPalette,
  dominantColors,
  fixPalette,
  paletteProposals,
  type PaletteProposal,
  type PaletteStyle,
} from "@/lib/brand-palette";
import { cmsBrand, contrast, hexToOklch, normalizeHex, oklchToHex, usableBrandColor } from "@/lib/cms-accent";
import { applyLiquidGlass, liquidGlassPalette } from "@/lib/liquid-glass.mjs";
import {
  defaultPalettes,
  DESIGN_VARIANTS,
  followsBrandColors,
  inkAndPaper,
  mixColors,
  onAccent,
  paletteFor,
  variantNames,
} from "@/lib/theme";
import type { ColorPalette, DesignVariant, PageContent, SiteConfig } from "@/lib/types";
import type { Choice, Wish } from "./choices";
import { comondiColours, comondiDesigns, isComondiSite } from "./comondi";

/**
 * What the design area can do with a website. Every choice is a complete set of settings, ready to be shown on the
 * page and to be kept; nothing here changes anything by itself.
 */
type Theme = SiteConfig["theme"];

export const variantOf = (config: SiteConfig): DesignVariant => config.designVariant ?? 1;
export const isGlass = (config: SiteConfig) => variantOf(config) === 1 && config.theme.aesthetic === "liquid-glass";
export const paletteOf = (config: SiteConfig) => paletteFor(config, variantOf(config));
export const withTheme = (config: SiteConfig, theme: Partial<Theme>): SiteConfig => ({
  ...config,
  theme: { ...config.theme, ...theme },
});
const colours = ["primary", "accent", "background", "text", "surface", "border"] as const;
export type PaletteColour = (typeof colours)[number];
const samePalette = (first: ColorPalette, second: ColorPalette) =>
  colours.every(name => first[name].toLowerCase() === second[name].toLowerCase());

/* ---------- Colours ------------------------------------------------------------------------------------------------ */

/**
 * Fotobühne, Noir and Navy live on dark surfaces with light letters, also above their photos. These are the two
 * colours that carry them; everywhere else the palette may turn round.
 */
export const nights: Partial<Record<DesignVariant, { ground: PaletteColour; letters: PaletteColour }>> = {
  3: { ground: "primary", letters: "background" },
  4: { ground: "background", letters: "text" },
  5: { ground: "background", letters: "text" },
};
/** The design whose rules for readable colours count. co:mondi is a night like Noir: a dark ground, light letters. */
const rulesOf = (config: SiteConfig): DesignVariant => (isComondiSite(config) ? 4 : variantOf(config));
const nightNote = "Dieses Design lebt von dunklen Flächen mit heller Schrift. Die Farbe wurde dafür angepasst.";

/** What the site writes in on an accent that is light enough, see buttonTextFor() in brand-palette.ts. */
const darkType = "#142b27";
/** Such a shade of a colour that passes; the nearest one, or the nearest lighter one. */
function shadeThat(passes: (hex: string) => boolean, hex: string, lighter = false): string {
  const { l, c, h } = hexToOklch(hex);
  for (let step = 0; step < 90; step++)
    for (const light of lighter ? [l + step / 100] : [l + step / 100, l - step / 100]) {
      if (light < 0 || light > 0.985) continue;
      const shade = step ? oklchToHex({ l: light, c, h }) : normalizeHex(hex);
      if (passes(shade)) return shade;
    }
  return hex;
}
const readsOn = (grounds: readonly string[]) => (hex: string) => grounds.every(ground => contrast(hex, ground) >= 4.6);

/**
 * The palette for a design that lives on dark surfaces: a ground that is dark enough, letters that are light enough,
 * and an accent that can write small lines on that ground and carry dark words on a button.
 */
function keepNight(palette: ColorPalette, variant: DesignVariant): { palette: ColorPalette; note?: string } {
  const night = nights[variant];
  if (!night) return { palette };
  const next = { ...palette };
  const ground = hexToOklch(next[night.ground]),
    letters = hexToOklch(next[night.letters]);
  if (ground.l > 0.43) next[night.ground] = oklchToHex({ ...ground, l: 0.32, c: Math.min(ground.c, 0.13) });
  if (letters.l < 0.86) next[night.letters] = oklchToHex({ ...letters, l: 0.95, c: Math.min(letters.c, 0.03) });
  // The first colour of Noir and Navy is a wall behind light letters, not their ink.
  if (night.ground === "background" && contrast(next.text, next.primary) < 4.5) {
    const { c, h } = hexToOklch(next.accent);
    const [l, limit] = variant === 5 ? [0.36, 0.1] : [0.21, 0.02];
    next.primary = oklchToHex({ l, c: Math.min(c, limit), h });
  }
  next.accent = shadeThat(readsOn([next[night.ground], inkAndPaper(variant, next)[0], darkType]), next.accent, true);
  const changed = [night.ground, night.letters, "accent" as const].some(
    name => next[name].toLowerCase() !== palette[name].toLowerCase(),
  );
  return { palette: next, note: changed ? nightNote : undefined };
}

const buttonNote = "Ihre Farbe wurde etwas angepasst, damit die Schrift auf Knöpfen gut lesbar bleibt.";
const adjusted = (notes: readonly string[]) =>
  notes.some(note => note.startsWith("Akzentfarbe")) ? buttonNote : notes[0];

/** The palette with everything on it readable, and the sentence about what had to change for that. */
function readable(wanted: ColorPalette, variant: DesignVariant): { palette: ColorPalette; note?: string } {
  const night = keepNight(wanted, variant);
  const { palette, notes } = fixPalette(night.palette);
  if (nights[variant]) return { palette, note: night.note ?? adjusted(notes) };
  if (Math.min(contrast(palette.text, palette.background), contrast(palette.text, palette.surface)) < 4.5) {
    // On a middle tone only black or white can be read, and the surface moves away from the letters.
    const [letters, away] =
      contrast("#ffffff", palette.background) > contrast("#000000", palette.background)
        ? ["#ffffff", "#000000"]
        : ["#000000", "#ffffff"];
    palette.text = letters;
    palette.surface = mixColors(palette.background, away, 0.07);
  }
  let note = adjusted(notes);
  // Panorama and Editorial write on the accent in one of their own two colours, the newer designs in any that reads.
  if (variant < 3) {
    const [ink, paper] = inkAndPaper(variant, palette);
    const onButton = (hex: string) => Math.max(contrast(darkType, hex), contrast("#ffffff", hex));
    const accent = shadeThat(
      hex => Math.min(contrast(onAccent(ink, paper, hex), hex), onButton(hex)) >= 4.5,
      palette.accent,
    );
    if (accent !== normalizeHex(palette.accent)) note = buttonNote;
    palette.accent = accent;
  }
  return { palette, note };
}

/** Colours for the design in use. The settings that designs without colours of their own fall back to follow. */
function withPalette(config: SiteConfig, palette: ColorPalette, style?: PaletteStyle, brand?: string): SiteConfig {
  const variant = variantOf(config);
  const { accent, background, text } = palette;
  return withTheme(config, {
    primary: nights[variant]?.ground === "background" ? text : palette.primary,
    accent,
    background,
    // The colour a website is known for counts in every design; a single colour changes the one in use.
    palettes: { ...(brand ? undefined : config.theme.palettes), [variant]: palette },
    paletteStyle: style,
    brandColor: brand ?? config.theme.brandColor,
  });
}

/** The colour the website is known for: the one that was chosen, otherwise the most colourful it uses. */
export function brandColour(config: SiteConfig): string {
  const { primary, accent } = cmsBrand(config);
  const chosen = [config.theme.brandColor, accent, primary].find(value => value && usableBrandColor(value));
  return normalizeHex(chosen ?? accent ?? primary ?? "#17191f");
}

/** The moods a design can be in. */
function proposalsFor(brand: string, variant: DesignVariant): PaletteProposal[] {
  const night = nights[variant];
  return paletteProposals(brand)
    .filter(({ id }) => !night || (id === "dark") === (night.ground === "background"))
    .map(proposal => {
      const { palette, note } = readable(proposal.palette, variant);
      return { ...proposal, palette, notes: note ? [note] : proposal.notes };
    });
}
/** One of them, or the first if this design does not know it. */
function proposalOf(brand: string, style: PaletteStyle, variant: DesignVariant) {
  const all = proposalsFor(brand, variant);
  return all.find(proposal => proposal.id === style) ?? all[0];
}

/** The mood the website is in; colours of its own count as light or dark. */
function moodOf(config: SiteConfig): PaletteStyle {
  const palette = paletteOf(config);
  const exact = proposalsFor(brandColour(config), rulesOf(config)).find(proposal =>
    samePalette(proposal.palette, palette),
  );
  if (exact) return exact.id;
  return hexToOklch(palette.background).l < 0.5 ? "dark" : "clear";
}

/** One colour, a whole palette: in the mood the website is in already. */
export function wishBrand(config: SiteConfig, brand: string, style = moodOf(config)): Wish {
  const { id, palette, notes } = proposalOf(brand, style, rulesOf(config));
  return { config: withPalette(config, palette, id, normalizeHex(brand)), note: adjusted(notes) };
}

/** A single colour. What depends on it follows, and whatever could no longer be read is made readable. */
export function wishColour(config: SiteConfig, name: PaletteColour, colour: string): Wish {
  const variant = rulesOf(config);
  const palette = keepNight({ ...paletteOf(config), [name]: normalizeHex(colour) }, variant).palette;
  if (name === "background" || name === "text") {
    // On a dark ground dark letters turn light at once, not in ten small steps.
    if (contrast(palette.text, palette.background) < 3 && name === "background")
      palette.text =
        contrast("#ffffff", palette.background) > contrast("#142b27", palette.background)
          ? mixColors("#ffffff", palette.background, 0.06)
          : mixColors("#142b27", palette.background, 0.06);
    palette.surface = mixColors(palette.background, palette.text, 0.07);
    palette.border = mixColors(palette.background, palette.text, 0.24);
  }
  const next = readable(palette, variant);
  const chosen = normalizeHex(colour) === next.palette[name].toLowerCase();
  return { config: withPalette(config, next.palette), note: next.note ?? (chosen ? undefined : nightNote) };
}

/** One colour in up to four moods. */
export function moods(config: SiteConfig): Choice[] {
  const brand = brandColour(config);
  const palette = paletteOf(config);
  return proposalsFor(brand, rulesOf(config)).map(proposal => ({
    key: "mood-" + proposal.id,
    name: proposal.name,
    config: withPalette(config, proposal.palette, proposal.id, brand),
    chosen: samePalette(proposal.palette, palette),
  }));
}

/** The colours the design came with. */
export function originalColours(config: SiteConfig): SiteConfig {
  const variant = variantOf(config);
  if (isComondiSite(config)) return comondiColours(config);
  if (isGlass(config)) return applyLiquidGlass(withTheme(config, { brandColor: undefined, paletteStyle: undefined }));
  const { [variant]: _own, ...palettes } = config.theme.palettes ?? {};
  const { primary, accent, background } = defaultPalettes[variant];
  return withTheme(config, {
    ...(followsBrandColors(variant) ? { primary, accent, background } : undefined),
    palettes,
    paletteStyle: undefined,
    brandColor: undefined,
  });
}
export const hasOriginalColours = (config: SiteConfig) =>
  samePalette(paletteOf(config), paletteOf(originalColours(config)));

/** One sentence about whether everything can be read, and the repair if something cannot. */
export function reading(config: SiteConfig): { message: string; repair?: SiteConfig } {
  const variant = rulesOf(config);
  const palette = paletteOf(config);
  const { ok, text, surfaceText, buttonText } = checkPalette(palette);
  const night = nights[variant];
  const dim =
    night !== undefined &&
    [palette[night.letters], palette.accent].some(colour => contrast(colour, palette[night.ground]) < 4.5);
  if (!ok || dim)
    return {
      message:
        text >= 4.5 && surfaceText >= 4.5 && !dim
          ? "Die Schrift auf Knöpfen ist schwer zu lesen."
          : "Der Text ist auf diesem Hintergrund schwer zu lesen.",
      repair: withPalette(config, readable(palette, variant).palette, config.theme.paletteStyle),
    };
  return {
    message:
      buttonText === "#ffffff"
        ? "Alles ist gut lesbar. Auf Knöpfen steht helle Schrift."
        : "Alles ist gut lesbar. Auf Knöpfen steht dunkle Schrift.",
  };
}
export const buttonInk = (palette: ColorPalette) => onAccent(palette.text, palette.background, palette.accent);

/* ---------- Designs ------------------------------------------------------------------------------------------------ */

/** Another design. A chosen colour comes along, in the mood the website is in or the nearest one the design knows. */
function withDesign(config: SiteConfig, variant: DesignVariant): SiteConfig {
  const { theme } = config;
  const brand = theme.brandColor;
  // Designs 6–8 work out their text and surfaces from the brand colours themselves.
  const carried =
    brand && variant < 6 && !theme.palettes?.[variant] ? proposalOf(brand, moodOf(config), variant).palette : undefined;
  return {
    ...config,
    designVariant: variant,
    theme: {
      ...theme,
      aesthetic: variant === 1 && theme.aesthetic !== "liquid-glass" ? theme.aesthetic : "standard",
      palettes: carried ? { ...theme.palettes, [variant]: carried } : theme.palettes,
    },
  };
}
const withGlass = (config: SiteConfig): SiteConfig =>
  config.theme.brandColor ? withTheme(withDesign(config, 1), { aesthetic: "liquid-glass" }) : applyLiquidGlass(config);

/**
 * Liquid Glass brings its own night colours and corners. Back from it, the website has those it had before (`before`),
 * or those of the design if nobody knows them any more.
 */
function withoutGlass(config: SiteConfig, before: Theme | undefined): SiteConfig {
  if (!isGlass(config)) return config;
  const own = config.theme.palettes?.[1];
  if (own && !samePalette(own, liquidGlassPalette)) return config;
  const { primary, accent, background } = before ?? defaultPalettes[1];
  const { 1: _glass, ...palettes } = config.theme.palettes ?? {};
  const mine = before?.palettes?.[1];
  return withTheme(config, {
    primary,
    accent,
    background,
    radius: before?.radius ?? 10,
    font: before?.font ?? config.theme.font,
    palettes: mine ? { ...palettes, 1: mine } : palettes,
  });
}

/** The website in every design there is. */
export function designs(config: SiteConfig, before?: Theme): Choice[] {
  if (isComondiSite(config)) return comondiDesigns(config);
  const glass = isGlass(config);
  const variant = variantOf(config);
  const plain = withoutGlass(config, before);
  return [
    ...DESIGN_VARIANTS.map(value => ({
      key: "design-" + value,
      name: variantNames[value],
      config: value === variant && !glass ? config : withDesign(plain, value),
      chosen: value === variant && !glass,
    })),
    { key: "design-glass", name: "Liquid Glass", config: glass ? config : withGlass(config), chosen: glass },
  ];
}

/* ---------- Type and shapes ---------------------------------------------------------------------------------------- */

/** A choice among values of one setting; the usual value is stored as nothing. */
export function settingChoices<Name extends "typeScale" | "buttonShape" | "density" | "imageStyle">(
  config: SiteConfig,
  name: Name,
  usual: NonNullable<Theme[Name]>,
  options: readonly { id: NonNullable<Theme[Name]>; name: string }[],
): Choice[] {
  return options.map(option => ({
    key: name + "-" + option.id,
    name: option.name,
    config: withTheme(config, { [name]: option.id === usual ? undefined : option.id }),
    chosen: (config.theme[name] ?? usual) === option.id,
  }));
}

/**
 * Settings that change something in a design. Corners belong to Panorama and to designs 6–8 (Liquid Glass keeps its
 * own), spacing to Panorama and Liquid Glass. The sections of co:mondi bring both themselves, and their only pictures
 * are round portraits and planets.
 */
export function shapesOf(config: SiteConfig, creator: boolean) {
  const variant = variantOf(config);
  if (isComondiSite(config)) return { corners: false, spacing: false, pictures: false, logo: true };
  return {
    corners: !creator && !isGlass(config) && followsBrandColors(variant),
    spacing: !creator && variant === 1,
    pictures: true,
    logo: !creator && followsBrandColors(variant),
  };
}

/* ---------- Words and pictures of the website itself --------------------------------------------------------------- */

export const homeOf = (pages: readonly PageContent[]) => pages.find(page => !page.slug) ?? pages[0];

/** The heading people see first, cut after a word so it fits one line. */
export function sampleHeading(page: PageContent | undefined, name: string, length = 20) {
  const heading = page?.sections.find(section => section.visible && section.content.heading.trim())?.content.heading;
  const text = (heading ?? name).replace(/\s+/gu, " ").trim();
  if (text.length <= length) return text;
  const start = text.slice(0, length + 1);
  const end = start.lastIndexOf(" ");
  return start.slice(0, end > 7 ? end : length).replace(/[\s,;:–-]+$/u, "");
}

/** Words for a button that fit a small one. */
export function sampleButton(page: PageContent | undefined, config: SiteConfig): string | undefined {
  const words = [
    ...config.navigation.filter(item => /kontakt|contact|termin/iu.test(item.href)).map(item => item.label),
    ...(page?.sections.filter(section => section.visible).map(section => section.content.primaryLabel ?? "") ?? []),
  ];
  return words.map(word => word.trim()).find(word => word && word.length <= 11);
}

/**
 * Colours that catch the eye in pictures the page shows already. Nothing is loaded for it; a picture from another
 * address cannot be read and is left out.
 */
export function coloursIn(images: readonly HTMLImageElement[], limit = 6): string[] {
  const size = 40;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return [];
  const pixels: number[] = [];
  for (const image of images) {
    if (!image.complete || !image.naturalWidth) continue;
    try {
      context.clearRect(0, 0, size, size);
      context.drawImage(image, 0, 0, size, size);
      for (const value of context.getImageData(0, 0, size, size).data) pixels.push(value);
    } catch {
      /* a picture from another address */
    }
  }
  return pixels.length ? dominantColors(pixels, limit) : [];
}

/** The colours of one picture of the library. */
export async function coloursOf(url: string): Promise<string[]> {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.src = url;
  await image.decode();
  return coloursIn([image]);
}
