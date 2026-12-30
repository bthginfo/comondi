/** CMS font choices use licensed files in the application, never a remote stylesheet. */
export const CMS_TYPEFACES = {
  "dm-sans": ["DM Sans", "sans-serif"],
  manrope: ["Manrope", "sans-serif"],
  inter: ["Inter", "sans-serif"],
  outfit: ["Outfit", "sans-serif"],
  archivo: ["Archivo", "sans-serif"],
  oswald: ["Oswald", "sans-serif"],
  "space-grotesk": ["Space Grotesk", "sans-serif"],
  fraunces: ["Fraunces", "serif"],
  "playfair-display": ["Playfair Display", "serif"],
  "cormorant-garamond": ["Cormorant Garamond", "serif"],
  "fira-code": ["Fira Code", "monospace"],
} as const;

export type CmsTypeface = keyof typeof CMS_TYPEFACES;
/** How wide words in capitals run, compared with the typeface the table in capital-fit.ts describes. */
export const TYPEFACE_BREADTH: Record<CmsTypeface, number> = {
  "dm-sans": 1,
  manrope: 1,
  inter: 1.05,
  outfit: 1.02,
  archivo: 1.09,
  oswald: 0.81,
  "space-grotesk": 0.97,
  fraunces: 1.13,
  "playfair-display": 1.05,
  "cormorant-garamond": 1.02,
  "fira-code": 1.08,
};
export function cmsTypeface(value: unknown): string | undefined {
  if (typeof value !== "string" || !Object.hasOwn(CMS_TYPEFACES, value)) return;
  const [name, fallback] = CMS_TYPEFACES[value as CmsTypeface];
  return '"CMS ' + name + '", ' + fallback;
}

export const CMS_ELEMENT_COLORS = [
  "headingColor",
  "cardBackground",
  "buttonBackground",
  "buttonTextColor",
  "secondaryLinkColor",
  "iconColor",
] as const;
export type CmsElementColor = (typeof CMS_ELEMENT_COLORS)[number];
export type CmsAppearance = Partial<Record<CmsElementColor, string>> & {
  background?: string;
  textColor?: string;
  headingTypeface?: CmsTypeface;
  bodyTypeface?: CmsTypeface;
  headingScale?: number;
  bodyScale?: number;
};

export const cmsAppearanceColor = (value: unknown): value is string =>
  typeof value === "string" && /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i.test(value);
