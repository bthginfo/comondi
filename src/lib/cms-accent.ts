/**
 * The CMS wears the website's colours.
 *
 * Two brand colours are enough: the frame around the sheet is the website's own dark colour (`primary`), and the one
 * button that puts something online carries its accent, unchanged. Everything else is ink on paper, tinted just enough
 * by the brand hue to belong to it. So every customer's workspace looks like theirs without a line of its own CSS.
 *
 * Contrast is computed, not hoped for: text on every fill ≥ 4.5:1, accent-coloured text ≥ 4.6:1 on the sheet and on
 * sunken fields, secondary text on the frame ≥ 4.5:1. An accent that is too light for text (lime, yellow, sky blue)
 * would turn to mud when darkened; there the ink of the brand colour takes over for text, selection and focus.
 * Pure functions without DOM access, shared by the admin shell, the sign-in page, the design area and the tests.
 */

import { paletteFor } from "./theme";
import type { SiteConfig } from "./types";

export type Oklch = { l: number; c: number; h: number };
export type CmsAccentTokens = {
  /** Frame around the sheet, its raised parts and the two inks on it. */
  ground: string;
  groundActive: string;
  onGround: string;
  onGround2: string;
  /** The website's accent, unchanged. It means one thing: this goes live. */
  live: string;
  onLive: string;
  liveEdge: string;
  liveHover: string;
  /** The same on the frame. A dark accent would vanish there, so the button turns paper-white. */
  groundLive: string;
  onGroundLive: string;
  /** Readable form of the accent for selection, focus, links and marks on the sheet. */
  accent: string;
  accentHover: string;
  accentPressed: string;
  onAccent: string;
  accentText: string;
  /** Focus ring (≥ 3:1 against every surface of the sheet). */
  ring: string;
  /** Selected rows and soft chips. */
  tint: string;
  tintStrong: string;
  /** Translucent accent around a focused field. */
  glow: string;
  /** The sheet, fields sunk into it, layers raised above it, and the neutral floor around a page being edited. */
  sheet: string;
  sunken: string;
  raised: string;
  stage: string;
  ink: string;
  ink2: string;
  ink3: string;
};
export type CmsAccentPalette = {
  source: "brand" | "fallback";
  /** The accent the palette was derived from (normalized hex). */
  from: string;
  hue: number;
  light: CmsAccentTokens;
  dark: CmsAccentTokens;
};
/** The two colours of a website the workspace is dressed in. */
export type CmsBrand = { primary?: string; accent?: string };

const HEX = /^#(?:[\da-f]{3}|[\da-f]{6})$/i;
/** Without a website colour the workspace is ink on paper; it never borrows a colour that is not the customer's. */
export const CMS_FALLBACK_ACCENT = "#1b1e24";

export function isHexColor(value: unknown): value is string {
  return typeof value === "string" && HEX.test(value.trim());
}

export function normalizeHex(value: string): string {
  const raw = value.trim().replace("#", "").toLowerCase();
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map(character => character + character)
          .join("")
      : raw;
  return "#" + full;
}

function hexToRgb(hex: string): [number, number, number] {
  const value = normalizeHex(hex).slice(1);
  return [0, 2, 4].map(index => parseInt(value.slice(index, index + 2), 16) / 255) as [number, number, number];
}

const toLinear = (channel: number) => (channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4);
const fromLinear = (channel: number) => (channel <= 0.0031308 ? channel * 12.92 : 1.055 * channel ** (1 / 2.4) - 0.055);

export function hexToOklch(hex: string): Oklch {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const c = Math.sqrt(A * A + B * B);
  const h = c < 1e-4 ? 0 : ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return { l: L, c, h };
}

function oklchToLinear({ l: L, c, h }: Oklch): [number, number, number] {
  const A = c * Math.cos((h * Math.PI) / 180),
    B = c * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

const inGamut = (rgb: number[]) => rgb.every(channel => channel >= -1e-4 && channel <= 1 + 1e-4);

/** OKLCH → hex; chroma is reduced until the colour fits into sRGB (keeps hue and lightness). */
export function oklchToHex(color: Oklch): string {
  let { c } = color;
  let rgb = oklchToLinear({ ...color, c });
  for (let step = 0; step < 40 && !inGamut(rgb); step++) {
    c *= 0.92;
    rgb = oklchToLinear({ ...color, c });
  }
  return (
    "#" +
    rgb
      .map(channel =>
        Math.round(Math.min(1, Math.max(0, fromLinear(Math.min(1, Math.max(0, channel))))) * 255)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")
  );
}

export function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(first: string, second: string): number {
  const [a, b] = [relativeLuminance(first), relativeLuminance(second)].sort((x, y) => y - x);
  return (a + 0.05) / (b + 0.05);
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** Whether a brand colour carries a usable hue (not grey, near-white or near-black). */
export function usableBrandColor(hex: string): boolean {
  if (!isHexColor(hex)) return false;
  const { l, c } = hexToOklch(hex);
  if (l > 0.965 || l < 0.12) return false;
  return c >= 0.03;
}

function alpha(hex: string, opacity: number) {
  const [r, g, b] = hexToRgb(hex).map(channel => Math.round(channel * 255));
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

const INK = 0.215;

/**
 * Moves lightness until `test` passes. Hue and chroma stay (chroma only shrinks where sRGB ends), so a corrected
 * colour is still recognisably the same colour.
 */
function shift(from: string, step: number, test: (hex: string) => boolean): string {
  let { l } = hexToOklch(from);
  const { c, h } = hexToOklch(from);
  let next = from;
  for (let count = 0; count < 180 && !test(next) && l > 0.02 && l < 0.99; count++) {
    l += step;
    next = oklchToHex({ l, c, h });
  }
  return next;
}

function tokensFor(primary: string, accent: string, scheme: "light" | "dark"): CmsAccentTokens {
  const dark = scheme === "dark";
  const p = hexToOklch(primary),
    a = hexToOklch(accent),
    // A grey or black brand has no hue worth spreading; its surfaces stay close to neutral.
    calm = p.c < 0.012 ? 0.3 : 1,
    h = p.h;
  const tone = (l: number, c: number, hue = h) => oklchToHex({ l, c: c * calm, h: hue });

  const depth = clamp(p.l, 0.22, 0.29);
  const ground = dark ? tone(0.145, clamp(p.c, 0.006, 0.02)) : tone(depth, clamp(p.c, 0.012, 0.06));
  const groundActive = dark ? tone(0.225, clamp(p.c, 0.006, 0.024)) : tone(depth + 0.075, clamp(p.c, 0.012, 0.06));
  const onGround = tone(0.965, 0.006);
  const onGround2 = tone(0.8, 0.016);

  const sheet = dark ? tone(0.19, 0.009) : tone(0.995, 0.0015);
  const sunken = dark ? tone(0.16, 0.009) : tone(0.966, 0.005);
  const raised = dark ? tone(0.24, 0.011) : "#ffffff";
  const ink = dark ? tone(0.955, 0.005) : tone(INK, 0.012);
  const ink2 = dark ? tone(0.8, 0.01) : tone(0.4, 0.014);
  const ink3 = dark ? tone(0.68, 0.012) : tone(0.52, 0.014);

  const inkOnAccent = tone(INK, 0.02);
  const textOn = (fill: string) => (contrast(fill, "#ffffff") >= 4.5 ? "#ffffff" : inkOnAccent);

  // The fill is the accent as the website shows it. Only a colour that would disappear on the sheet is moved: a very
  // dark accent in the dark scheme, and white or pale grey in the light one, which become ink.
  let live = accent;
  if (dark && contrast(live, sheet) < 3)
    live =
      a.c < 0.03 ? ink : shift(accent, 0.005, hex => contrast(hex, sheet) >= 3 && contrast(hex, textOn(hex)) >= 4.5);
  if (!dark && a.c < 0.03 && contrast(live, sheet) < 1.2) live = ink;
  let onLive = live === ink ? (dark ? sheet : "#ffffff") : textOn(live);
  if (contrast(live, onLive) < 4.5) {
    live = shift(live, -0.005, hex => contrast(hex, "#ffffff") >= 4.5);
    onLive = "#ffffff";
  }
  const liveTone = hexToOklch(live);
  const liveShade = (step: number) => oklchToHex({ ...liveTone, l: clamp(liveTone.l + step, 0.1, 1) });
  // Pressing down is darker, unless the text on it would become harder to read.
  const liveHover = contrast(liveShade(-0.04), onLive) >= 4.5 ? liveShade(-0.04) : liveShade(0.04);

  // On the frame a dark accent disappears: below 3:1 the button is paper-white with frame-coloured text.
  const visible = contrast(live, ground) >= 3;

  // Accent as text and line. If darkening costs more than .22 lightness it turns muddy; then the brand's ink is used.
  const readable = (hex: string) =>
    [sheet, sunken, raised].every(surface => contrast(hex, surface) >= 4.6) &&
    (!dark || contrast(hex, inkOnAccent) >= 4.5);
  let mark = shift(accent, dark ? 0.005 : -0.005, readable);
  if (!dark && a.l - hexToOklch(mark).l > 0.22)
    mark = shift(tone(clamp(p.l, 0.28, 0.42), clamp(p.c, 0.03, 0.09)), -0.005, readable);
  if (dark && a.c < 0.03) mark = ink;
  if (!readable(mark)) mark = ink;
  const markTone = hexToOklch(mark);
  const markShade = (step: number) => oklchToHex({ ...markTone, l: clamp(markTone.l + step, 0.1, 0.97) });

  return {
    ground,
    groundActive,
    onGround,
    onGround2,
    live,
    onLive,
    liveEdge: liveShade(-0.11),
    liveHover,
    groundLive: visible ? live : onGround,
    onGroundLive: visible ? onLive : ground,
    accent: mark,
    accentHover: markShade(dark ? 0.04 : -0.05),
    accentPressed: markShade(dark ? -0.04 : -0.09),
    onAccent: textOn(mark),
    accentText: mark,
    ring: mark,
    tint: dark ? tone(0.27, 0.03) : tone(0.955, clamp(p.c * 0.4, 0.008, 0.02)),
    tintStrong: dark ? tone(0.33, 0.04) : tone(0.915, clamp(p.c * 0.6, 0.014, 0.035)),
    glow: alpha(mark, dark ? 0.3 : 0.18),
    sheet,
    sunken,
    raised,
    // Around a page being edited nothing may colour the eye: chroma stays below .004.
    stage: dark ? tone(0.12, 0.002) : tone(0.925, 0.003),
    ink,
    ink2,
    ink3,
  };
}

/**
 * Dresses the workspace in the website's colours. One colour given: it serves as both. None: ink on paper.
 * A list is read as "the first usable one is the brand" (one colour for frame and accent).
 */
export function deriveCmsAccent(brand: CmsBrand | readonly (string | undefined)[]): CmsAccentPalette {
  const single = Array.isArray(brand)
    ? ((brand as readonly (string | undefined)[]).find(value => value !== undefined && usableBrandColor(value)) ??
      (brand as readonly (string | undefined)[]).find(isHexColor))
    : undefined;
  const given = Array.isArray(brand) ? { primary: single, accent: single } : (brand as CmsBrand);
  const primary = isHexColor(given.primary) ? given.primary : given.accent;
  const accent = isHexColor(given.accent) ? given.accent : given.primary;
  const usable = isHexColor(primary) && isHexColor(accent);
  const from = normalizeHex(usable ? accent : CMS_FALLBACK_ACCENT);
  const frame = normalizeHex(usable ? primary : CMS_FALLBACK_ACCENT);
  return {
    source: usable ? "brand" : "fallback",
    from,
    hue: Math.round(hexToOklch(frame).h),
    light: tokensFor(frame, from, "light"),
    dark: tokensFor(frame, from, "dark"),
  };
}

const tokenNames: Record<keyof CmsAccentTokens, string> = {
  ground: "ground",
  groundActive: "ground-active",
  onGround: "on-ground",
  onGround2: "on-ground-2",
  live: "live",
  onLive: "on-live",
  liveEdge: "live-edge",
  liveHover: "live-hover",
  groundLive: "ground-live",
  onGroundLive: "on-ground-live",
  accent: "accent",
  accentHover: "accent-hover",
  accentPressed: "accent-pressed",
  onAccent: "on-accent",
  accentText: "accent-text",
  ring: "ring",
  tint: "accent-tint",
  tintStrong: "accent-tint-strong",
  glow: "accent-glow",
  sheet: "sheet",
  sunken: "sunken",
  raised: "raised",
  stage: "stage",
  ink: "ink",
  ink2: "ink-2",
  ink3: "ink-3",
};

/** CSS custom properties for the admin root: `--cms-l-*` (light) and `--cms-d-*` (dark). */
export function cmsAccentVariables(palette: CmsAccentPalette): Record<string, string> {
  const result: Record<string, string> = { "--cms-accent-hue": String(palette.hue) };
  for (const [key, name] of Object.entries(tokenNames) as [keyof CmsAccentTokens, string][]) {
    result["--cms-l-" + name] = palette.light[key];
    result["--cms-d-" + name] = palette.dark[key];
  }
  return result;
}

/** Frame and accent of the workspace: the colours visitors see in the design this website uses. */
export function cmsBrand(config: SiteConfig | undefined): CmsBrand {
  if (!config) return {};
  const palette = paletteFor(config, config.designVariant ?? 1);
  return { primary: palette.primary ?? config.theme.primary, accent: palette.accent ?? config.theme.accent };
}

/** The colours of a site that represent its brand, most important first. */
export function brandCandidates(
  theme: {
    brandColor?: string;
    primary?: string;
    accent?: string;
    palettes?: Partial<Record<number, { primary?: string; accent?: string }>>;
  },
  variant = 1,
): string[] {
  const palette = theme.palettes?.[variant];
  return [theme.brandColor, palette?.primary, theme.primary, palette?.accent, theme.accent].filter(
    (value): value is string => isHexColor(value),
  );
}
