/** Colour conversions for the motif workshop. Light is calculated in linear sRGB, colour choices are made in OKLCH. */

/** @typedef {[number, number, number]} Rgb Linear sRGB, 1 = display white */
/** @typedef {{ l: number, c: number, h: number }} Lch OKLCH with hue in degrees */

const toLinear = value => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4);
const toEncoded = value => (value <= 0.0031308 ? value * 12.92 : 1.055 * value ** (1 / 2.4) - 0.055);

/** @param {string} hex @returns {Rgb} */
export function hexToRgb(hex) {
  const match = /^#?([\da-f]{6})$/i.exec(hex.trim());
  if (!match) throw new Error(`Ungültige Farbe: ${hex}`);
  const value = Number.parseInt(match[1], 16);
  return [toLinear((value >> 16) / 255), toLinear(((value >> 8) & 255) / 255), toLinear((value & 255) / 255)];
}

/** @param {Rgb} rgb */
export function rgbToHex(rgb) {
  return (
    '#' +
    rgb
      .map(value =>
        Math.round(toEncoded(Math.max(0, Math.min(1, value))) * 255)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

/** @param {Rgb} rgb @returns {Lch} */
export function rgbToLch([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const green = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const blue = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.hypot(green, blue);
  const hue = (Math.atan2(blue, green) * 180) / Math.PI;
  return { l: lightness, c: chroma, h: chroma < 1e-4 ? 0 : (hue + 360) % 360 };
}

/** @param {Lch} lch @returns {Rgb} */
function lchToRgbRaw({ l, c, h }) {
  const angle = (h * Math.PI) / 180;
  const green = c * Math.cos(angle);
  const blue = c * Math.sin(angle);
  const long = (l + 0.3963377774 * green + 0.2158037573 * blue) ** 3;
  const medium = (l - 0.1055613458 * green - 0.0638541728 * blue) ** 3;
  const short = (l - 0.0894841775 * green - 1.291485548 * blue) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

/** OKLCH to linear sRGB; colours outside the display range lose chroma, never their hue. @param {Lch} lch @returns {Rgb} */
export function lchToRgb(lch) {
  const inside = rgb => rgb.every(value => value >= -0.0005 && value <= 1.0005);
  let rgb = lchToRgbRaw(lch);
  if (!inside(rgb)) {
    let low = 0;
    let high = lch.c;
    for (let step = 0; step < 14; step++) {
      const middle = (low + high) / 2;
      if (inside(lchToRgbRaw({ ...lch, c: middle }))) low = middle;
      else high = middle;
    }
    rgb = lchToRgbRaw({ ...lch, c: low });
  }
  return /** @type {Rgb} */ (rgb.map(value => Math.max(0, Math.min(1, value))));
}

/** Relative luminance of linear sRGB. @param {ArrayLike<number>} rgb */
export const luminance = rgb => 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];

/** Contrast ratio of two luminances as in WCAG. @param {number} a @param {number} b */
export const contrastRatio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

/** Weighted mean of two colours in linear light. @param {Rgb} a @param {Rgb} b @param {number} t @returns {Rgb} */
export const mixRgb = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Step between two colours as the eye sees it: hue and chroma stay clean. @param {Rgb} a @param {Rgb} b @param {number} t @returns {Rgb} */
export function blendRgb(a, b, t) {
  const from = rgbToLch(a);
  const to = rgbToLch(b);
  const turn = ((((to.h - from.h) % 360) + 540) % 360) - 180;
  // A colour without chroma has no hue of its own.
  const hue = from.c < 0.02 ? to.h : to.c < 0.02 ? from.h : from.h + turn * t;
  return lchToRgb({ l: from.l + (to.l - from.l) * t, c: from.c + (to.c - from.c) * t, h: (hue + 360) % 360 });
}

export { toEncoded, toLinear };
