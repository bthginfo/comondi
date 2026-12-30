import { contrast, hexToOklch, isHexColor, oklchToHex, type CmsAccentPalette } from "../cms-accent";
import type { ClubTheme } from "./appearance-model";

/**
 * The colours of the member area, light and dark. A theme is three colours: the stage (the strong club colour behind
 * the poster of the day), the frame around everything (the same colour at night) and the accent, which means one thing
 * only: you are in. Paper, ink and lines are derived with the hue of the club, and every pair used for text is moved
 * until its contrast is right. Pure functions without DOM access.
 */

export type ClubTokens = {
  paper: string;
  card: string;
  sunken: string;
  line: string;
  lineStrong: string;
  /** Outlines of controls, 3:1 against paper and card. */
  edge: string;
  ink: string;
  ink2: string;
  muted: string;
  /** The club colour where it is text, a mark or a focus ring on paper. */
  link: string;
  tint: string;
  /** The poster and the texts on it. */
  stage: string;
  onStage: string;
  onStage2: string;
  /** The frame on wide screens, the refused answer, the sign-in page. */
  ground: string;
  groundActive: string;
  onGround: string;
  onGround2: string;
  /** Yes. */
  accent: string;
  accentHover: string;
  onAccent: string;
  onAccent2: string;
  danger: string;
  dangerTint: string;
  success: string;
  warning: string;
  warningTint: string;
};
export type ClubPalette = { light: ClubTokens; dark: ClubTokens };

const themes: Record<ClubTheme, { stage: string; accent: string }> = {
  pitch: { stage: "#14573a", accent: "#d8f871" },
  coast: { stage: "#0c4a80", accent: "#aee5ff" },
  dusk: { stage: "#5a3286", accent: "#e2caf8" },
  // The red of cinder pitches.
  sand: { stage: "#8b3a20", accent: "#ffd68c" },
};

/** Moves a colour towards black or white until it can be read on every given background. */
export function readableOn(color: string, backgrounds: readonly string[], ratio: number): string {
  const start = hexToOklch(color);
  const enough = (hex: string) => backgrounds.every(background => contrast(hex, background) >= ratio);
  if (enough(color)) return color;
  const lighter = contrast("#ffffff", backgrounds[0]) > contrast("#000000", backgrounds[0]);
  for (let step = 1; step <= 60; step++) {
    const l = lighter ? Math.min(1, start.l + step * 0.015) : Math.max(0, start.l - step * 0.015);
    const hex = oklchToHex({ ...start, l, c: start.c * (1 - step / 90) });
    if (enough(hex)) return hex;
  }
  return lighter ? "#ffffff" : "#000000";
}

const inkOn = (background: string, dark: string) =>
  contrast("#ffffff", background) >= contrast(dark, background) ? "#ffffff" : dark;

function tokens(stage: string, accent: string, ground: string, dark: boolean): ClubTokens {
  const { h, c } = hexToOklch(stage);
  // A neutral club colour keeps neutral paper.
  const tone = Math.min(1, c / 0.06);
  const neutral = (l: number, chroma: number) => oklchToHex({ l, c: chroma * tone, h });
  const paper = dark ? neutral(0.175, 0.016) : neutral(0.972, 0.007);
  const card = dark ? neutral(0.222, 0.018) : neutral(0.996, 0.002);
  const sunken = dark ? neutral(0.142, 0.014) : neutral(0.938, 0.011);
  const papers = [paper, card, sunken];
  const ink = dark ? neutral(0.955, 0.008) : neutral(0.21, 0.024);
  const onAccent = neutral(0.2, 0.028);
  const { l: accentL, ...accentTone } = hexToOklch(accent);
  // At night a large bright area would blind. The accent keeps its hue and gives up a little light.
  const calm = dark && accentL > 0.86 ? oklchToHex({ ...accentTone, l: 0.86 }) : accent;
  const strong = dark ? oklchToHex({ ...hexToOklch(stage), l: hexToOklch(stage).l * 0.88 }) : stage;
  const frame = dark ? oklchToHex({ ...hexToOklch(ground), l: hexToOklch(ground).l * 0.72 }) : ground;
  return {
    paper,
    card,
    sunken,
    line: dark ? neutral(0.3, 0.02) : neutral(0.895, 0.013),
    lineStrong: dark ? neutral(0.41, 0.024) : neutral(0.79, 0.02),
    edge: readableOn(dark ? neutral(0.55, 0.026) : neutral(0.62, 0.026), papers, 3.05),
    ink,
    ink2: readableOn(dark ? neutral(0.85, 0.014) : neutral(0.37, 0.03), papers, 7),
    muted: readableOn(dark ? neutral(0.72, 0.02) : neutral(0.5, 0.026), papers, 4.6),
    link: readableOn(dark ? calm : stage, papers, 4.7),
    tint: dark
      ? oklchToHex({ l: 0.285, c: Math.min(0.05, c * 0.5), h })
      : oklchToHex({ l: 0.93, c: Math.min(0.036, c * 0.36), h }),
    stage: strong,
    onStage: "#ffffff",
    onStage2: readableOn(oklchToHex({ l: 0.88, c: Math.min(0.045, c * 0.4), h }), [strong], 5.2),
    ground: frame,
    groundActive: oklchToHex({ ...hexToOklch(frame), l: hexToOklch(frame).l + 0.085 }),
    onGround: "#ffffff",
    onGround2: readableOn(oklchToHex({ l: 0.8, c: Math.min(0.045, c * 0.4), h }), [frame], 5.2),
    accent: calm,
    accentHover: oklchToHex({ ...hexToOklch(calm), l: hexToOklch(calm).l - 0.04 }),
    onAccent,
    onAccent2: readableOn(oklchToHex({ l: 0.42, c: 0.05 * tone, h }), [calm], 5.2),
    danger: readableOn(dark ? "#ff9d92" : "#b3261e", papers, 4.7),
    dangerTint: dark ? "#4a1f1c" : "#fbe3df",
    success: readableOn(dark ? "#8fd6a8" : "#1a6b41", papers, 4.7),
    warning: readableOn(dark ? "#efc266" : "#855600", papers, 4.7),
    warningTint: dark ? "#3f3111" : "#f9ecc9",
  };
}

export function clubPalette(theme: ClubTheme): ClubPalette {
  const { stage, accent } = themes[theme] ?? themes.pitch;
  const { l, c, h } = hexToOklch(stage);
  const ground = oklchToHex({ l: l * 0.6, c: c * 0.72, h });
  return { light: tokens(stage, accent, ground, false), dark: tokens(stage, accent, ground, true) };
}

/** The club administration inside the CMS wears the colours of the website, like the rest of the CMS. */
export function clubPaletteFromCms({ light, dark }: CmsAccentPalette): ClubPalette {
  const convert = (cms: CmsAccentPalette["light"], night: boolean): ClubTokens => ({
    ...tokens(cms.ground, cms.live, cms.ground, night),
    paper: cms.sheet,
    card: cms.raised,
    sunken: cms.sunken,
    ink: cms.ink,
    ink2: cms.ink2,
    muted: cms.ink3,
    link: cms.accentText,
    tint: cms.tint,
    stage: cms.ground,
    onStage: cms.onGround,
    onStage2: cms.onGround2,
    ground: cms.ground,
    groundActive: cms.groundActive,
    onGround: cms.onGround,
    onGround2: cms.onGround2,
    accent: cms.live,
    accentHover: cms.liveHover,
    onAccent: cms.onLive,
    onAccent2: cms.onLive,
  });
  return { light: convert(light, false), dark: convert(dark, true) };
}

const kebab = (name: string) => name.replace(/([A-Z0-9])/gu, letter => "-" + letter.toLowerCase());

/** `--club-l-paper`, `--club-d-paper` …; club-tokens.css picks the row for the current appearance. */
export function clubPaletteVariables(palette: ClubPalette): Record<string, string> {
  return Object.fromEntries(
    (["light", "dark"] as const).flatMap(scheme =>
      Object.entries(palette[scheme]).map(([name, value]) => [`--club-${scheme[0]}-${kebab(name)}`, value]),
    ),
  );
}

const TEAM_FALLBACK = "#587497";

/**
 * The colour of a team as shirt, mark and text. Teams choose any colour, white shirts included, so number and text
 * colours are calculated for it.
 */
export function teamPaint(color: string | undefined) {
  const shirt = isHexColor(color) ? color.toLowerCase() : TEAM_FALLBACK;
  const night = "#14191c";
  const ink = inkOn(shirt, night);
  const { l, c, h } = hexToOklch(shirt);
  return {
    shirt,
    /** Number on the shirt. */
    ink: contrast(ink, shirt) >= 4.5 ? ink : readableOn(ink, [shirt], 4.5),
    /** Text and marks on light and dark paper. */
    light: readableOn(shirt, ["#f4f5f0", "#ffffff", "#e6eae1"], 4.6),
    dark: readableOn(shirt, ["#16211c", "#0f1613"], 4.6),
    tintLight: oklchToHex({ l: 0.94, c: Math.min(0.04, c * 0.4), h }),
    tintDark: oklchToHex({ l: Math.min(0.32, 0.27 + l * 0.04), c: Math.min(0.05, c * 0.45), h }),
  };
}

export function teamVariables(color: string | undefined): Record<string, string> {
  const paint = teamPaint(color);
  return {
    "--club-member-team": paint.shirt,
    "--team-shirt": paint.shirt,
    "--team-ink": paint.ink,
    "--team-l-text": paint.light,
    "--team-d-text": paint.dark,
    "--team-l-tint": paint.tintLight,
    "--team-d-tint": paint.tintDark,
  };
}
