import localFont from "next/font/local";

// Inter with its optical size axis: open and clear at 13 px, tight and drawn like a display face at 28 px. The CMS and
// its sign-in page set their controls in it; titles use the heading face of the website (src/lib/cms-title.ts).
// Importing this module preloads the file on exactly those pages. Letters beyond Latin come from "CMS Inter".
// The `declarations` give the face a fixed name, like the one in fonts.ts.
export const cmsFont = localFont({
  src: "../../node_modules/@fontsource-variable/inter/files/inter-latin-opsz-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [{ prop: "font-family", value: "CMS UI" }],
});
