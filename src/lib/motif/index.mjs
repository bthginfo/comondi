/**
 * The motif workshop: pictures of real-looking material studies, calculated from a name and the colours of a brand.
 * The same input always gives the same picture. No services, no network, no licences; runs in Node and in the browser.
 */
import { hexToRgb } from './color.mjs';
import { createFrame, meltInto, mirrorPicture, textRoom, turnPicture } from './frame.mjs';
import { glass, glassVariants } from './kinds/glass.mjs';
import { paper, paperVariants } from './kinds/paper.mjs';
import { quarter, quarterVariants } from './kinds/quarter.mjs';
import { relief, reliefVariants } from './kinds/relief.mjs';
import { sand, sandVariants } from './kinds/sand.mjs';
import { terrain, terrainVariants } from './kinds/terrain.mjs';
import { thread, threadVariants } from './kinds/thread.mjs';
import { asPalette } from './palette.mjs';

/**
 * @typedef {object} Scene what a kind receives
 * @property {string | number} seed
 * @property {import('./palette.mjs').MotifPalette} palette
 * @property {import('./frame.mjs').Frame} frame
 * @property {number} [light] @property {string} [variant] @property {Record<string, number>} [timing]
 */

/**
 * `turns`: a wall or a sheet without front and back; a calm area at the top or bottom is the turned picture.
 * `stands`: the coloured piece stands free and can be set lower; all others run through the picture or fill its height.
 * @type {Record<string, { draw: (scene: Scene) => { data: Uint8ClampedArray, width: number, height: number }, variants: string[], turns?: boolean, stands?: boolean }>}
 */
const workshop = {
  relief: { draw: relief, variants: reliefVariants, turns: true },
  paper: { draw: paper, variants: paperVariants, turns: true },
  glass: { draw: glass, variants: glassVariants, stands: true },
  thread: { draw: thread, variants: threadVariants, turns: true },
  sand: { draw: sand, variants: sandVariants },
  terrain: { draw: terrain, variants: terrainVariants },
  quarter: { draw: quarter, variants: quarterVariants, stands: true },
};

/** All kinds in the order in which they are offered. */
export const motifKinds = Object.keys(workshop);
/** Compositions of a kind; without a choice the seed decides. @param {string} kind */
export const motifVariants = kind => workshop[kind]?.variants ?? [];

/**
 * @param {{
 *   kind: string, seed: string | number,
 *   colors: { primary: string, accent: string, background: string } | import('./palette.mjs').MotifPalette,
 *   width: number, height: number, light?: number, calm?: import('./frame.mjs').Calm, room?: number, detail?: number,
 *   zoom?: number, drop?: number, tone?: import('./palette.mjs').Tone, variant?: string, ground?: string, draft?: boolean,
 *   timing?: Record<string, number>,
 * }} options
 *   `light` 0 (dusk) … 1 (bright), `calm` side for text, `room` share of the picture that stays free there (two fifths of
 *   the width or a good quarter of the height), `detail` density of the calculation (1 = one point per pixel),
 *   `zoom` above 1 = close-up, `drop` sets a free-standing motif (glass, houses) lower by this share of the height, below a
 *   headline that runs across the picture, `tone` material in the colour of the page background, the brand or the dark main colour,
 *   `ground` colour of the area (hex) into which the calm side melts without an edge, `draft` quick picture for a preview
 * @returns {{ data: Uint8ClampedArray, width: number, height: number }}
 */
export function renderMotif({
  kind,
  seed,
  colors,
  width,
  height,
  light = 0.6,
  calm = 'left',
  room = textRoom[calm],
  detail = 1,
  zoom = 1,
  drop = 0,
  tone,
  variant,
  ground,
  draft,
  timing,
}) {
  const entry = workshop[kind];
  if (!entry) throw new Error(`Unbekannte Motivart: ${kind}`);
  const palette = asPalette(colors, tone);
  const turned = entry.turns && (calm === 'top' || calm === 'bottom');
  const side = calm === 'right' || turned ? 'left' : calm;
  const upwards = turned && calm === 'bottom';
  const frame = createFrame({
    width: turned ? height : width,
    height: turned ? width : height,
    calm: side,
    room,
    detail,
    zoom,
    drop: entry.stands ? drop : 0,
    mirrored: upwards,
    draft,
  });
  const drawn = entry.draw({ seed, palette, frame, light, variant, timing });
  const picture = calm === 'right' ? mirrorPicture(drawn) : turned ? turnPicture(drawn, upwards) : drawn;
  return ground && calm !== 'none' ? meltInto(picture, hexToRgb(ground), calm) : picture;
}

export { textRoom } from './frame.mjs';
export { motifPalette } from './palette.mjs';
