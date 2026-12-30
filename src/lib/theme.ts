import type { ColorPalette, DesignVariant, SectionDesign, SiteConfig } from "./types";
export { DESIGN_VARIANTS } from "./types";
export const variantNames: Record<DesignVariant, string> = {
  1: "Panorama",
  2: "Magazin",
  3: "Fotobühne",
  4: "Noir",
  5: "Navy",
  6: "Schaufenster",
  7: "Verzeichnis",
  8: "Ausgabe",
};
export const defaultPalettes: Record<DesignVariant, ColorPalette> = {
  1: {
    primary: "#142b27",
    accent: "#d6f478",
    background: "#f4f5f0",
    text: "#142b27",
    surface: "#e8ece4",
    border: "#c5cfc5",
  },
  2: {
    primary: "#2c40ef",
    accent: "#ffe65a",
    background: "#fdfdfb",
    text: "#2c40ef",
    surface: "#efeffa",
    border: "#b4b9ec",
  },
  3: {
    primary: "#211c55",
    accent: "#f8d8ed",
    background: "#f6f3fc",
    text: "#211c55",
    surface: "#e2ddef",
    border: "#837b9d",
  },
  4: {
    primary: "#080b0d",
    accent: "#d7a877",
    background: "#080b0d",
    text: "#eef0e8",
    surface: "#151b1e",
    border: "#3b4549",
  },
  5: {
    primary: "#09456e",
    accent: "#95ceef",
    background: "#081728",
    text: "#f4f7ff",
    surface: "#102a41",
    border: "#35566d",
  },
  // Blue hour outside, light behind the pane.
  6: {
    primary: "#17265c",
    accent: "#ffc43d",
    background: "#f2f4fa",
    text: "#17265c",
    surface: "#e2e6f2",
    border: "#b9c1dc",
  },
  // White page, black type, one colour.
  7: {
    primary: "#0b0b0c",
    accent: "#3a3dff",
    background: "#ffffff",
    text: "#0b0b0c",
    surface: "#f1f1f2",
    border: "#c9c9cc",
  },
  // Coloured paper, black ink.
  8: {
    primary: "#191414",
    accent: "#ff5a36",
    background: "#ffc7d6",
    text: "#191414",
    surface: "#f3b4c5",
    border: "#8d6a74",
  },
};
/** Designs 1 and 6–8 take their colours from the brand colours of the website; 2–5 bring their own palettes. */
export function followsBrandColors(variant: DesignVariant): boolean {
  return variant === 1 || variant > 5;
}
const channels = (hex: string) => {
  const value = hex.replace("#", "");
  const full = value.length === 3 ? [...value].map(char => char + char).join("") : value;
  return [0, 2, 4].map(index => parseInt(full.slice(index, index + 2), 16));
};
/** `share` of the second colour in the first (0–1), for surfaces and lines derived from two brand colours. */
export function mixColors(first: string, second: string, share: number): string {
  const [a, b] = [channels(first), channels(second)];
  return (
    "#" +
    a
      .map((value, index) =>
        Math.round(value + (b[index] - value) * share)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}
export function paletteFor(site: SiteConfig, variant: DesignVariant): ColorPalette {
  const chosen = site.theme.palettes?.[variant];
  if (chosen) return chosen;
  if (!followsBrandColors(variant)) return defaultPalettes[variant];
  const { primary, accent, background } = site.theme;
  if (variant === 1) return { ...defaultPalettes[1], primary, accent, background, text: primary };
  // The newer designs set whole pages in these colours, so text and surfaces follow both brand colours.
  const text = contrastRatio(primary, background) >= 4.5 ? primary : readableText(background);
  return {
    primary,
    accent,
    background,
    text,
    surface: mixColors(background, text, 0.07),
    border: mixColors(background, text, 0.28),
  };
}
export function contrastRatio(first: string, second: string) {
  function luminance(hex: string) {
    const value = hex.replace("#", "");
    const full =
      value.length === 3
        ? value
            .split("")
            .map(char => char + char)
            .join("")
        : value;
    const rgb = [0, 2, 4]
      .map(index => parseInt(full.slice(index, index + 2), 16) / 255)
      .map(channel => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4));
    return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
  }
  const [a, b] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (a + 0.05) / (b + 0.05);
}
/** The two colours type takes in a design: ink and paper of its stylesheet (styles/design-shells.css). */
export function inkAndPaper(
  variant: DesignVariant,
  { primary, background, text }: Pick<ColorPalette, "primary" | "background" | "text">,
): [ink: string, paper: string] {
  return variant === 4 ? [background, text] : [primary, variant === 5 ? text : background];
}
/** Type on a surface that is dark whatever the palette is, like the veil over a photo: the light one of the two. */
export function typeAtNight(night: string, [ink, paper]: readonly [ink: string, paper: string]) {
  return [paper, ink, "#ffffff"].find(color => contrastRatio(color, night) >= 4.5) ?? "#ffffff";
}
/** The filled button there: the accent, or the colour of the type where the accent would sink into the veil. */
export function buttonAtNight(night: string, inks: readonly [ink: string, paper: string], accent: string) {
  return contrastRatio(accent, night) >= 4.5 ? accent : typeAtNight(night, inks);
}
/** Ink or paper, whichever reads better on the accent. Tiles and badges filled with the accent take it as text colour. */
export function onAccent(ink: string, paper: string, accent: string) {
  return contrastRatio(paper, accent) > contrastRatio(ink, accent) ? paper : ink;
}
/**
 * Filled buttons of designs 1–5: ink with paper type, on dark sections the accent with ink type. With two brand colours
 * of similar lightness such a button sinks into its section (dark green on dark green). Each ground therefore takes the
 * first pair that stands out from it at 3:1 and reads at 4.5:1; the usual pair stays wherever it does both. The newer
 * designs turn their own surface round instead (src/lib/design-tones.ts).
 */
export function buttonPairs(
  { primary, accent, background }: Pick<ColorPalette, "primary" | "accent" | "background">,
  surface = background,
): Record<SectionDesign["theme"], { fill: string; ink: string; usual: boolean }> {
  const others = [
    [background, primary],
    [primary, background],
    ["#ffffff", "#0c0c0e"],
    ["#0c0c0e", "#ffffff"],
  ];
  const choose = (ground: string, usual: [fill: string, ink: string]) => {
    const [fill, ink] =
      [usual, ...others].find(([fill, ink]) => contrastRatio(fill, ground) >= 3 && contrastRatio(ink, fill) >= 4.5) ??
      usual;
    return { fill, ink, usual: fill === usual[0] && ink === usual[1] };
  };
  return {
    light: choose(background, [primary, background]),
    soft: choose(surface, [primary, background]),
    dark: choose(primary, [accent, primary]),
    accent: choose(accent, [primary, background]),
  };
}
/** The pairs that differ from the usual ones, for the root of the page. */
export const buttonVariables = (...palette: Parameters<typeof buttonPairs>) =>
  Object.fromEntries(
    Object.entries(buttonPairs(...palette))
      .filter(([, pair]) => !pair.usual)
      .flatMap(([ground, { fill, ink }]) => [
        [`--ws-button-${ground}`, fill],
        [`--ws-button-${ground}-ink`, ink],
      ]),
  );
export function readableText(background: string) {
  return contrastRatio("#142b27", background) >= contrastRatio("#ffffff", background) ? "#142b27" : "#ffffff";
}

/** Colour a page opens on: the default design on its paper, 6 on its night wall, 7 and 8 on their page colour. */
export function headerColor(site: SiteConfig): string | undefined {
  const variant = site.designVariant ?? 1;
  if (variant === 1) return (site.theme.aesthetic ?? "standard") === "standard" ? site.theme.background : undefined;
  if (variant === 6) return paletteFor(site, 6).primary;
  return followsBrandColors(variant) ? paletteFor(site, variant).background : undefined;
}
