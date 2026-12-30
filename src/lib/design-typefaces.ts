import type { DesignVariant } from "./types";

/**
 * The typefaces of designs 6–8. The files are subsets of open fonts (SIL Open Font License) in
 * public/assets/site-fonts-v1; origin, axes and licence texts are listed in the README there. The folder name carries
 * the version, so the files are cached for good (next.config.ts): changed files go into a new folder.
 *
 * Fonts an editor picks in the design area replace both, as in every other design (src/lib/site-style.ts).
 */
export const SITE_FONT_FOLDER = "/assets/site-fonts-v1";
export interface DesignTypefaces {
  /** Values for --font-body and --ws-display. */
  body: string;
  display: string;
  /** Files the first screen needs, text face first. */
  files: readonly string[];
}
export const designTypefaces: Partial<Record<DesignVariant, DesignTypefaces>> = {
  6: {
    body: '"Familjen Grotesk", "Familjen Grotesk Fallback", sans-serif',
    display: '"Mozilla Headline", "Mozilla Headline Fallback", sans-serif',
    files: ["familjen-grotesk-latin.woff2", "mozilla-headline-latin.woff2"],
  },
  7: {
    body: '"Akt", "Akt Fallback", sans-serif',
    display: '"Strichpunkt Sans", "Strichpunkt Sans Fallback", sans-serif',
    files: ["akt-latin.woff2", "strichpunkt-sans-latin.woff2"],
  },
  8: {
    body: '"Schibsted Grotesk", "Schibsted Grotesk Fallback", sans-serif',
    display: '"Savate", "Savate Fallback", sans-serif',
    files: ["schibsted-grotesk-latin.woff2", "savate-latin.woff2"],
  },
};

/**
 * The Latin faces once more, for pages that show the typefaces of a design without its style sheet (not-found page).
 * The style sheets of the designs name the same files.
 */
const face = (family: string, file: string, weight: string, stretch?: string) =>
  `@font-face{font-family:"${family}";font-weight:${weight};${stretch ? `font-stretch:${stretch};` : ""}font-display:swap;src:url(${SITE_FONT_FOLDER}/${file}-latin.woff2) format("woff2")}`;
export const DESIGN_FACES: Partial<Record<DesignVariant, string>> = {
  6:
    face("Familjen Grotesk", "familjen-grotesk", "400 700") +
    face("Mozilla Headline", "mozilla-headline", "500 700", "75% 100%"),
  7: face("Akt", "akt", "400 700") + face("Strichpunkt Sans", "strichpunkt-sans", "400 600", "100% 200%"),
  8: face("Schibsted Grotesk", "schibsted-grotesk", "400 800") + face("Savate", "savate", "600 900"),
};
