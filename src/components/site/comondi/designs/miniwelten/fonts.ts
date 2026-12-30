import localFont from "next/font/local";

// Headings in Gabarito, running text in Figtree. The files only load where this design is shown. The names of the
// constants become the names of the typefaces, so no other design may use them.
export const worldsDisplay = localFont({
  src: "./fonts/gabarito-latin-wght-normal.woff2",
  weight: "400 900",
  style: "normal",
  display: "swap",
  preload: false,
  variable: "--mw-font-display",
});
export const worldsText = localFont({
  src: "./fonts/figtree-latin-wght-normal.woff2",
  weight: "300 900",
  style: "normal",
  display: "swap",
  preload: false,
  variable: "--mw-font-text",
});
