import localFont from "next/font/local";

/**
 * Archivo with its width axis, the one typeface of the member area. In normal width it sets controls and texts; for
 * the poster of the day, times and scores the letters get narrower or wider until a line fits (src/lib/club/poster.ts).
 * Importing this module preloads the Latin file on exactly those pages. Names like Şahin or Yıldız load the second
 * file. The `declarations` give the faces fixed names, like in src/app/fonts.ts; Next.js reads these calls while
 * building, so every value has to be written out.
 *
 * "Club Poster" is the same file under a second name: controls may start in a system font, but a poster in the wrong
 * letters would run over its edge, so its lines wait for the file.
 */
export const clubFont = localFont({
  src: "../../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: true,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "Club" },
    { prop: "font-stretch", value: "62% 125%" },
  ],
});

export const clubFontExtended = localFont({
  src: "../../../node_modules/@fontsource-variable/archivo/files/archivo-latin-ext-wdth-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "Club" },
    { prop: "font-stretch", value: "62% 125%" },
    {
      prop: "unicode-range",
      value: "U+0100-0130, U+0132-0151, U+0154-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+1E00-1E9F, U+1EF2-1EFF",
    },
  ],
});

export const clubPosterFont = localFont({
  src: "../../../node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "block",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "Club Poster" },
    { prop: "font-stretch", value: "62% 125%" },
  ],
});

export const clubPosterFontExtended = localFont({
  src: "../../../node_modules/@fontsource-variable/archivo/files/archivo-latin-ext-wdth-normal.woff2",
  weight: "100 900",
  style: "normal",
  display: "block",
  preload: false,
  adjustFontFallback: false,
  declarations: [
    { prop: "font-family", value: "Club Poster" },
    { prop: "font-stretch", value: "62% 125%" },
    {
      prop: "unicode-range",
      value: "U+0100-0130, U+0132-0151, U+0154-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+1E00-1E9F, U+1EF2-1EFF",
    },
  ],
});
