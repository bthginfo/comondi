import { CMS_TYPEFACES, cmsTypeface, type CmsTypeface } from "./cms-typefaces";
import { designTypefaces } from "./design-typefaces";
import type { SiteConfig } from "./types";

/**
 * One line per view of the workspace speaks in the website's own voice: the state on the start page and the title of a
 * view are set in the heading face of the website. Faces differ in width, height and temperament, so each brings the
 * weight, tracking and size at which it looks its best as a title; the stylesheet only multiplies.
 */
interface TitleSetting {
  weight: number;
  tracking: string;
  scale: number;
  case?: "uppercase";
}
const chosenFaces: Record<CmsTypeface, TitleSetting> = {
  "dm-sans": { weight: 600, tracking: "-0.035em", scale: 1 },
  manrope: { weight: 640, tracking: "-0.038em", scale: 0.97 },
  inter: { weight: 620, tracking: "-0.032em", scale: 0.97 },
  outfit: { weight: 560, tracking: "-0.03em", scale: 1.03 },
  archivo: { weight: 640, tracking: "-0.028em", scale: 0.99 },
  oswald: { weight: 540, tracking: "-0.008em", scale: 1.02 },
  "space-grotesk": { weight: 580, tracking: "-0.04em", scale: 1 },
  fraunces: { weight: 480, tracking: "-0.02em", scale: 1.02 },
  "playfair-display": { weight: 520, tracking: "-0.014em", scale: 1 },
  "cormorant-garamond": { weight: 600, tracking: "-0.012em", scale: 1.2 },
  "fira-code": { weight: 560, tracking: "-0.055em", scale: 0.84 },
};
/** Designs that bring a heading face of their own, by design number. */
const designFaces: Record<number, TitleSetting & { family: string }> = {
  2: { family: '"Bodoni Moda Variable", Georgia, serif', weight: 460, tracking: "-0.02em", scale: 1.06 },
  3: {
    family: '"Barlow Condensed", "Barlow Condensed Fallback", sans-serif',
    weight: 600,
    tracking: "-0.006em",
    scale: 1.22,
    case: "uppercase",
  },
  6: { family: designTypefaces[6]?.display ?? "inherit", weight: 600, tracking: "-0.02em", scale: 1 },
  7: { family: designTypefaces[7]?.display ?? "inherit", weight: 600, tracking: "-0.02em", scale: 1 },
  8: { family: designTypefaces[8]?.display ?? "inherit", weight: 600, tracking: "-0.01em", scale: 1 },
};
const chosen = (value: unknown): value is CmsTypeface =>
  typeof value === "string" && Object.hasOwn(CMS_TYPEFACES, value);

export type CmsTitleType = TitleSetting & { family: string };

export function cmsTitleType(
  config: Pick<SiteConfig, "theme" | "designVariant"> | undefined,
): CmsTitleType | undefined {
  if (!config) return;
  const { theme } = config;
  if (chosen(theme.headingFont)) return { ...chosenFaces[theme.headingFont], family: cmsTypeface(theme.headingFont)! };
  const own = designFaces[config.designVariant ?? 1];
  if (own && own.family !== "inherit") return own;
  // Without a chosen pairing headings are set in Manrope, unless the design is DM Sans throughout (site-view.tsx).
  return theme.font === "dm-sans"
    ? { ...chosenFaces["dm-sans"], family: '"DM Sans Variable", "CMS DM Sans", sans-serif' }
    : { ...chosenFaces.manrope, family: '"Manrope Variable", "CMS Manrope", sans-serif' };
}

/** Custom properties for the root of the workspace and of the sign-in page (section 2 of cms-glass.css uses them). */
export function cmsTitleVariables(config: Pick<SiteConfig, "theme" | "designVariant"> | undefined) {
  const type = cmsTitleType(config);
  const result: Record<string, string> = {};
  if (!type) return result;
  result["--cms-title-family"] = type.family;
  result["--cms-title-weight"] = String(type.weight);
  result["--cms-title-tracking"] = type.tracking;
  result["--cms-title-scale"] = String(type.scale);
  if (type.case) result["--cms-title-case"] = type.case;
  return result;
}
