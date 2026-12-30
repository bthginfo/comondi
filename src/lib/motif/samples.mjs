/**
 * The small pictures of the materials in the CMS dialog "Motiv gestalten". They are delivered without colours: four grey
 * planes below each other say how much of the ground, the signal colour, the dark tone and white light reaches a point.
 * The dialog mixes them with the colours of the website. So they stand there at once and look like calculated ones.
 * Written with `npm run motifs -- --placeholders` (`scripts/lib/motif-samples.mjs`).
 */
import { toEncoded } from './color.mjs';

export const sampleSize = { width: 192, height: 144 };

/** Composition and distance that show a material best in a small space. @type {Record<string, [string, number]>} */
const compositions = {
  relief: ['flow', 1.3],
  paper: ['circle', 1],
  glass: ['duo', 1.15],
  thread: ['hoop', 1],
  sand: ['stone', 1.35],
  terrain: ['hill', 1.1],
  quarter: ['towers', 1.5],
};

/** What is drawn for a sample, still without colours and size. @param {string} kind */
export function sampleMotive(kind) {
  const [variant, zoom] = compositions[kind];
  return { kind, variant, zoom, seed: 'Muster', calm: /** @type {const} */ ('none'), light: 0.75 };
}
/** @param {string} kind */
export const sampleSource = kind => `/placeholders/motifs/${kind}.webp`;

/** Colours of the four planes as they appear on the screen. @param {import('./palette.mjs').MotifPalette} palette */
export const sampleColours = ({ base, signal, deep }) => [
  ...[base, signal, deep].map(rgb => rgb.map(toEncoded)),
  [1, 1, 1],
];

// White light may also be missing: its plane has room below zero.
const range = [1.2, 1.2, 1.2, 1];
const zero = [0, 0, 0, 0.3];
/** Share of a plane as a grey value. @param {number} share @param {number} plane */
export const toGrey = (share, plane) =>
  Math.max(0, Math.min(255, Math.round((share / range[plane] + zero[plane]) * 255)));

/**
 * Mixes the planes with the colours of a website.
 * @param {ArrayLike<number>} planes pixels of the delivered picture, four values each
 * @param {import('./palette.mjs').MotifPalette} palette
 */
export function tintSample(planes, palette) {
  const { width, height } = sampleSize;
  const count = width * height;
  const data = new Uint8ClampedArray(count * 4).fill(255);
  const colours = sampleColours(palette);
  for (let point = 0; point < count; point++)
    for (let channel = 0; channel < 3; channel++) {
      let value = 0;
      for (let plane = 0; plane < 4; plane++)
        value += (planes[(plane * count + point) * 4] / 255 - zero[plane]) * range[plane] * colours[plane][channel];
      data[point * 4 + channel] = value * 255;
    }
  return { data, width, height };
}
