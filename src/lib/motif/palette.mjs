/** Material colours of a motif, derived from the colours of the brand. */
import { hexToRgb, lchToRgb, rgbToLch } from './color.mjs';

/** @typedef {import('./color.mjs').Rgb} Rgb */
/** @typedef {{ primary: string, accent: string, background: string }} Theme */
/** @typedef {'light' | 'brand' | 'dark' | 'primary' | 'accent'} Tone */
/**
 * @typedef {object} MotifPalette
 * @property {'motif'} type
 * @property {Tone} tone
 * @property {Rgb} base large calm surface
 * @property {Rgb} shade a second, slightly deeper tone of the base
 * @property {Rgb} deep what lies in the joints and under everything else
 * @property {Rgb} signal the one piece in the colour of the brand, always clearly different from the base
 * @property {boolean} dark whether the calm surface needs light text
 */

const clamp = (value, low, high) => Math.max(low, Math.min(high, value));

/** Distance of two colours in OKLab. */
function difference(a, b) {
  const angle = ((a.h - b.h) * Math.PI) / 180;
  const across = Math.sqrt(Math.max(0, a.c * a.c + b.c * b.c - 2 * a.c * b.c * Math.cos(angle)));
  return Math.hypot(a.l - b.l, across);
}

/**
 * The one coloured piece: the accent of the brand. A pale accent is mixed deeper, in its own hue, until it stands out
 * from the calm surface; only a brand without a usable accent falls back to its main colour.
 */
function signalFor(base, [accent, primary, background]) {
  const usable = [accent, primary, background].map(colour => ({ ...colour, l: clamp(colour.l, 0.3, 0.93) }));
  for (const colour of usable.slice(0, 2)) {
    if (colour.c < 0.035) continue;
    for (let more = 0; more <= 1; more += 0.1) {
      const pigment = {
        l: colour.l + (base.l > 0.55 ? -0.17 : 0.17) * more,
        c: Math.min(colour.c * (1 + 0.9 * more), Math.max(colour.c, 0.14)),
        h: colour.h,
      };
      if (pigment.l > 0.28 && pigment.l < 0.95 && difference(pigment, base) > 0.135) return pigment;
    }
  }
  return (
    usable.find(colour => difference(colour, base) > 0.32) ?? { l: base.l > 0.6 ? 0.36 : 0.9, c: base.c, h: base.h }
  );
}

/**
 * Turns the three colours of a website theme into pigments. `tone` chooses the world: `light` builds on the page
 * background, `brand` on the strongest brand colour, `dark` on the darkest one, `primary` and `accent` on exactly
 * this colour. Without it, the background decides.
 * @param {Theme} theme @param {Tone} [tone]
 * @returns {MotifPalette}
 */
export function motifPalette(theme, tone) {
  const background = rgbToLch(hexToRgb(theme.background));
  const primary = rgbToLch(hexToRgb(theme.primary));
  const accent = rgbToLch(hexToRgb(theme.accent));
  const chosen = tone ?? (background.l < 0.55 ? 'dark' : 'light');
  const colours = [accent, primary, background];
  const byLight = [...colours].sort((a, b) => a.l - b.l);
  let base;
  if (chosen === 'light') base = background.l > 0.8 ? background : byLight[2];
  else if (chosen === 'dark') base = byLight[0];
  else if (chosen === 'primary') base = primary;
  else if (chosen === 'accent') base = accent;
  else base = primary.c > accent.c * 0.55 && primary.l > 0.28 ? primary : accent.c > 0.05 ? accent : primary;
  // No real surface reflects everything or nothing; very dark lacquer still shows its form.
  if (chosen === 'light') base = { ...base, l: clamp(base.l, 0.86, 0.95), c: Math.min(base.c, 0.05) };
  if (chosen === 'dark') base = { ...base, l: clamp(base.l, 0.25, 0.4), c: Math.min(base.c, 0.09) };
  if (chosen === 'brand') base = { ...base, l: clamp(base.l, 0.36, 0.86), c: Math.min(base.c, 0.17) };
  if (chosen === 'primary' || chosen === 'accent')
    base = { ...base, l: clamp(base.l, 0.24, 0.95), c: Math.min(base.c, 0.19) };
  const signal = signalFor(base, [accent, primary, background]);
  const darkest = byLight[0];
  const night = chosen === 'dark' || base.l < 0.42;
  const deep = night
    ? { ...base, l: base.l * 0.62 }
    : { ...darkest, l: clamp(Math.min(darkest.l, base.l * 0.55), 0.2, 0.42), c: Math.min(darkest.c, 0.12) };
  const shade = { ...base, l: base.l + (night ? 0.05 : -0.055), c: base.c * 1.25 };
  return {
    type: 'motif',
    tone: chosen,
    base: lchToRgb(base),
    shade: lchToRgb(shade),
    deep: lchToRgb(deep),
    signal: lchToRgb(signal),
    dark: base.l < 0.62,
  };
}

/** Grounds a brand really offers: tones that would look the same are left out. @param {Theme} theme @returns {MotifPalette[]} */
export function motifGrounds(theme) {
  const grounds = [];
  for (const tone of /** @type {Tone[]} */ (['light', 'primary', 'accent', 'dark'])) {
    const palette = motifPalette(theme, tone);
    const own = rgbToLch(palette.base);
    if (grounds.every(other => difference(rgbToLch(other.base), own) > 0.07)) grounds.push(palette);
  }
  return grounds;
}

/** @param {any} colors @param {Tone} [tone] @returns {MotifPalette} */
export const asPalette = (colors, tone) => (colors.type === 'motif' ? colors : motifPalette(colors, tone));
