import { contrastRatio, hexToRgb, lchToRgb, luminance, rgbToHex, rgbToLch } from "./motif/color.mjs";
import { mixColors } from "./theme";
import type { ColorPalette } from "./types";

/**
 * Whole surfaces in colour, calculated from the two brand colours of the website. The newer designs (6–8) fill entire
 * screens; a fixed set of colours would make every website look alike, and picking six matching colours by hand is no
 * job for an editor. Text on each surface always reaches a contrast of at least 4.5:1.
 */
export interface Tone {
  background: string;
  text: string;
  /** Large lettering on the surface: the accent where it can be read, otherwise the text colour. */
  title: string;
}
const long = (hex: string) => {
  const value = hex.replace("#", "").slice(0, 8);
  return "#" + (value.length === 3 ? [...value].map(char => char + char).join("") : value.slice(0, 6));
};
const lch = (hex: string) => rgbToLch(hexToRgb(long(hex)));
const hex = (l: number, c: number, h: number) => rgbToHex(lchToRgb({ l, c, h: (h + 360) % 360 }));
export const contrast = (a: string, b: string) =>
  contrastRatio(luminance(hexToRgb(long(a))), luminance(hexToRgb(long(b))));

/** The brand colour that reads best on a surface, or black or white when neither reaches 4.5:1. */
export function inkOn(background: string, palette: Pick<ColorPalette, "primary" | "background">): string {
  const own = [palette.primary, palette.background].sort((a, b) => contrast(b, background) - contrast(a, background));
  if (contrast(own[0], background) >= 4.5) return own[0];
  // One of the last two always reaches 4.5:1; the soft black misses it on a narrow band of middle tones.
  return ["#0c0c0e", "#ffffff"].find(ink => contrast(ink, background) >= 4.5) ?? "#000000";
}
const tone = (background: string, palette: ColorPalette): Tone => {
  const text = inkOn(background, palette);
  return {
    background,
    text,
    title: background === palette.primary ? letteringOn(background, palette.accent, text) : text,
  };
};

/** Large lettering in the accent as long as it reaches 3:1 on the surface. */
export const letteringOn = (background: string, accent: string, text: string) =>
  contrast(accent, background) >= 3 ? accent : text;

/**
 * Example words in a large line to write on: paler than what somebody has written, and still 3.2:1 on the surface.
 * `line` is the colour of the line itself.
 */
export function hintOn(background: string, line: string): string {
  let hint = line;
  for (let share = 0.9; share >= 0.4; share -= 0.02) {
    const candidate = mixColors(background, line, share);
    if (contrast(candidate, background) < 3.2) break;
    hint = candidate;
  }
  return hint;
}

/** Small type in the line colour needs 4.5:1; colours below that fall back to the text colour. */
export const smallLineOn = (background: string, line: string, text: string) =>
  contrast(line, background) >= 4.5 ? line : text;

/** The accent on a dark surface: as it is, or as much lighter as it takes to reach 4.5:1. Grey accents fall back to text. */
export function lineOn(background: string, accent: string, text: string): string {
  const { l, c, h } = lch(accent);
  for (let light = l; light <= 0.92; light += 0.04) {
    const candidate = hex(light, Math.min(c, 0.2), h);
    if (contrast(candidate, background) >= 4.5) return candidate;
  }
  return text;
}

/** The accent as light: pale enough to carry dark text, whatever the accent is. */
export function lightTone(accent: string): string {
  const { l, c, h } = lch(accent);
  return hex(Math.max(l, 0.87), Math.min(c, 0.16), h);
}

/** The brand colour at night: dark enough for white text and for the shade over a photo. */
export function nightTone(primary: string): string {
  const { l, c, h } = lch(primary);
  return l <= 0.3 ? long(primary) : hex(0.2, Math.min(c, 0.07), h);
}

/** Shortest way from one hue to another, -180 to 180 degrees. */
const turn = (from: number, to: number) => ((to - from + 540) % 360) - 180;

/** Yellow needs far more light than red or blue to look like a colour of the same strength. */
const lightOf = (hue: number) => 0.7 + 0.16 * Math.exp(-(((hue - 98) / 34) ** 2));

/** Of the two neighbours of a hue the warmer one, unless it is the brand colour itself. */
function neighbour(accent: number, brand: number, distance: number): number {
  const both = [accent - distance, accent + distance].map(hue => (hue + 360) % 360);
  const free = both.filter(hue => Math.abs(turn(hue, brand)) >= 48);
  const warm = (hue: number) => Math.abs(turn(hue, 38));
  return (free.length ? free : both).sort((a, b) => warm(a) - warm(b))[0];
}

/**
 * Design 6: the lit windows of a street. Starts with the accent itself, then its warmer neighbour, a pale sky of the
 * brand hue, the brand colour, and two quieter neighbours. Grey brands stay grey.
 */
export function windowTones(palette: ColorPalette): Tone[] {
  const accent = lch(palette.accent);
  const primary = lch(palette.primary);
  const grey = accent.c < 0.03 && primary.c < 0.03;
  const strength = grey ? 0 : Math.max(0.12, accent.c);
  const second = neighbour(accent.h, primary.c < 0.03 ? 260 : primary.h, 46);
  const list = [
    palette.accent,
    hex(lightOf(second), Math.min(0.17, strength * 1.05), second),
    hex(0.85, grey ? 0 : 0.07, primary.c < 0.03 ? accent.h : primary.h),
    palette.primary,
    hex(0.84, Math.min(0.11, strength * 0.75), accent.h + turn(second, accent.h)),
    hex(0.93, grey ? 0 : 0.035, accent.h),
  ];
  return list.map(background => tone(background, palette));
}

/** A sheet of coloured paper in design 8: the colour and the ink on it, and its palest shade for long texts. */
export interface Paper {
  background: string;
  text: string;
  pale: string;
  paleText: string;
}

/**
 * Design 8: five sheets of paper. The first two are the colours of the website itself (background and accent). A
 * coloured background brings three more papers of the same strength in other hues, so the pile stays one family; a white
 * or grey one stays quiet and only gets lighter and darker shades of the accent. Dark brands get dark papers.
 */
export function paperTones(palette: ColorPalette): Paper[] {
  const base = lch(palette.background);
  const accent = lch(palette.accent);
  const colour = Math.min(accent.c, 0.16);
  // Yellow and green look as strong as pink or blue only with more colour and more light.
  const sheet = (turned: number) => {
    const hue = (base.h + turned + 360) % 360;
    const warm = Math.exp(-(((hue - 98) / 42) ** 2));
    const light = Math.min(0.9, Math.max(0.8, base.l - 0.05) + 0.05 * warm);
    return hex(light, Math.min(0.1, Math.max(0.085, base.c * 1.25)) + 0.075 * warm, hue);
  };
  const others =
    base.l < 0.45
      ? [
          hex(0.36, colour * 0.6, accent.h),
          hex(Math.min(0.46, base.l + 0.16), Math.min(0.03, base.c + 0.01), base.h),
          hex(0.3, colour * 0.45, accent.h + 40),
        ]
      : base.c >= 0.025
        ? [sheet(258), sheet(86), sheet(152)]
        : [
            hex(0.9, colour * 0.36, accent.h),
            hex(0.9, Math.min(0.012, base.c + 0.004), base.h),
            hex(0.8, colour * 0.62, accent.h),
          ];
  return [long(palette.background), long(palette.accent), ...others].map(background => {
    const { l, c, h } = lch(background);
    const pale =
      base.l < 0.45
        ? hex(Math.max(0.17, base.l - 0.04), Math.min(c, 0.02), h)
        : hex(0.975, Math.min(c * 0.2, 0.016), h);
    const inks = { primary: palette.text, background: l < 0.45 ? "#ffffff" : palette.background };
    return { background, text: inkOn(background, inks), pale, paleText: inkOn(pale, inks) };
  });
}
