import localFont from "next/font/local";

// Headings in Gabarito, running text in Figtree. The files only load where this design is shown.
export const display = localFont({
  src: "./fonts/gabarito-latin-wght-normal.woff2",
  weight: "400 900",
  style: "normal",
  display: "swap",
  preload: false,
  variable: "--mw-font-display",
});
export const running = localFont({
  src: "./fonts/figtree-latin-wght-normal.woff2",
  weight: "300 900",
  style: "normal",
  display: "swap",
  preload: false,
  variable: "--mw-font-text",
});
