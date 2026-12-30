import localFont from "next/font/local";

/* Instrument Sans (SIL Open Font License, see fonts/LICENSE), width and weight variable: narrow for headings and
   signs, normal for reading. The stand-in while it loads is in gipfel.module.css. */
export const mountainSans = localFont({
  src: "./fonts/instrument-sans-latin-standard-normal.woff2",
  weight: "400 700",
  style: "normal",
  declarations: [{ prop: "font-stretch", value: "75% 100%" }],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--gp-sans",
});
export const mountainSansExtended = localFont({
  src: "./fonts/instrument-sans-latin-ext-standard-normal.woff2",
  weight: "400 700",
  style: "normal",
  declarations: [
    { prop: "font-stretch", value: "75% 100%" },
    { prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+1E00-1E9F, U+20A0-20C0" },
  ],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--gp-sans-extended",
});
