/** Paper: sheets of heavy cotton paper with cut openings, stacked on spacers. Every sheet curls a little. */
import { blendRgb } from '../color.mjs';
import { evenLight, setStage, settle } from '../frame.mjs';
import { createRandom } from '../random.mjs';
import { softMin } from '../shapes.mjs';
import { mood, photograph, studioWindow, windowLight } from '../stage.mjs';
import { clouds, cotton } from '../textures.mjs';
import { randomWaves, waveAt, waveRows } from '../waves.mjs';

export const paperVariants = ['circle', 'arch', 'wave'];

/**
 * Head and shoulders, the stand-in for a portrait (variants `figure` to `figure-4`, only on request). Every figure has
 * its own build and its own order of colours, so that a team does not look like one person repeated.
 * @type {Record<string, { head: [number, number], body: [number, number], order: (tones: Record<string, number[]>) => number[][] }>}
 *   radius and height of head and shoulders; sheets from the front to the back
 */
const figures = {
  figure: {
    head: [0.23, -0.12],
    body: [0.48, 0.68],
    order: tones => [tones.base, tones.soft, tones.shade, tones.signal, tones.dusk, tones.deep],
  },
  'figure-2': {
    head: [0.214, -0.135],
    body: [0.45, 0.65],
    order: tones => [tones.base, tones.soft, tones.dusk, tones.deep, tones.dusk, tones.signal],
  },
  'figure-3': {
    head: [0.236, -0.105],
    body: [0.52, 0.735],
    order: tones => [tones.base, tones.signal, tones.shade, tones.grey, tones.slate, tones.dusk],
  },
  'figure-4': {
    head: [0.22, -0.125],
    body: [0.465, 0.655],
    order: tones => [tones.base, tones.dusk, tones.signal, tones.shade, tones.soft, tones.base],
  },
};

/** Edge of the first opening; all others lie inside it. */
function opening(form, [cx, cy], { size, lean, swing, tall }) {
  if (form === 'wave')
    return Array.from({ length: 31 }, (_, index) => {
      const y = (index / 30 - 0.5) * tall;
      let x = cx;
      for (let turn = 0; turn < 5; turn++) x = cx + (waveAt(swing, x, y) - y * lean * 0.5 - size) / 0.92;
      return [x, y];
    });
  return Array.from({ length: 24 }, (_, index) => {
    const angle = (index / (form === 'arch' ? 23 : 24)) * Math.PI * (form === 'arch' ? 1 : 2);
    return [cx + Math.cos(angle) * size, cy - Math.sin(angle) * size];
  });
}

/** @param {import('../index.mjs').Scene} scene */
export function paper({ seed, palette, frame, light: brightness, timing, variant }) {
  const random = createRandom(seed + ':paper');
  const start = timing ? performance.now() : 0;
  const { spanX, spanY, density, zoom } = frame;
  const form = variant ?? random.pick(paperVariants);
  const { base, shade, deep, signal } = palette;
  const person = figures[form];
  const tones = {
    base,
    soft: blendRgb(base, shade, 0.4),
    shade,
    grey: blendRgb(shade, deep, 0.3),
    slate: blendRgb(shade, deep, 0.6),
    dusk: blendRgb(deep, base, 0.1),
    deep,
    signal,
  };
  // Quiet steps, then the one coloured sheet, then the depth.
  const colours = (person ?? figures.figure).order(tones);
  const sheets = colours.length;
  const gaps = Array.from({ length: sheets }, (_, index) => (index ? random.range(0.022, 0.036) : 0));
  const levels = gaps.map((_, index) => -gaps.slice(0, index + 1).reduce((sum, value) => sum + value, 0));
  const wide = spanX * zoom;
  const tall = spanY * zoom;
  const quiet = frame.calm !== 'none';
  let centre = person
    ? [0, 0]
    : [
        (quiet ? 0.2 * wide : 0.02) + random.range(-0.02, 0.03),
        form === 'arch' ? -0.1 * tall + random.range(-0.04, 0.03) : random.range(-0.05, 0.08) * tall,
      ];
  const drift = random.range(-2.6, -0.6);
  // In a tall picture a steep edge would run through the text.
  const lean = random.range(0.3, 0.75) * random.sign() * (quiet ? Math.min(1, 1.1 / tall) : 1);
  const size = form === 'wave' ? 0.42 : form === 'arch' ? random.range(0.31, 0.35) : random.range(0.5, 0.56);
  // How far each opening shrinks and how far it is moved towards one side.
  const inset = [0];
  const steps = { circle: 1, arch: 0.62, wave: 1.15 }[form] ?? 0.36;
  for (let index = 1; index < sheets; index++) inset.push(inset[index - 1] + random.range(0.05, 0.095) * steps);
  const shifts = inset.map(value => [Math.cos(drift) * value * 0.6, Math.sin(drift) * value * 0.6]);
  const stage = setStage(frame, {
    target: zoom > 1 ? [centre[0] - size * 0.5, centre[1] - size * 0.42, 0] : [0, 0, 0],
    angle: 0.36,
    pitch: 0.2,
    low: levels[sheets - 1],
    high: 0.02,
  });
  const { w, h, step } = stage;
  const z = new Float32Array(w * h);
  const rim = new Float32Array(w * h);
  const pile = new Uint8Array(w * h);
  const albedo = new Float32Array(w * h * 3);
  const waves = settings => waveRows(randomWaves(random, settings), w, stage.left, step);
  const swing = randomWaves(random, { count: 3, length: 1.6, spread: 1.5, size: 0.066 });
  const first = waveRows(swing, w, stage.left, step);
  const other = waves({ count: 3, length: 1.3, spread: 1.5, size: 0.06 });
  const curl = waves({ count: 3, length: 0.8, spread: 1.4, size: 1 });
  const turns = colours.map((_, index) => [Math.cos(index * 0.62), Math.sin(index * 0.62)]);
  if (!person) centre = settle(frame, stage, centre, middle => opening(form, middle, { size, lean, swing, tall }));
  const felt = cotton();
  const cloud = clouds();
  // A deeper sheet always shows at least a narrow band.
  const band = Math.max(0.012, 5 / density);

  for (let y = 0, at = 0; y < h; y++) {
    const Y = stage.far + y * step;
    first.row(Y);
    other.row(Y);
    curl.row(Y);
    for (let x = 0; x < w; x++, at++) {
      const X = stage.left + x * step;
      let before = -Infinity;
      let sheet = 0;
      let edge = 0;
      for (; sheet < sheets - 1; sheet++) {
        // Distance to the opening of this sheet, negative inside.
        const dx = X - centre[0] - shifts[sheet][0];
        const dy = Y - centre[1] - shifts[sheet][1];
        if (form === 'circle') edge = Math.sqrt(dx * dx + dy * dy) - size + inset[sheet];
        else if (form === 'arch') edge = Math.sqrt(dx * dx + (dy < 0 ? dy * dy : 0)) - size + inset[sheet];
        else if (person) {
          const { head, body } = person;
          const above = dy - head[1];
          const below = dy - body[1];
          const face = Math.sqrt(dx * dx + above * above) - head[0];
          edge = softMin(face, Math.sqrt(dx * dx + below * below) - body[0], 0.05) + inset[sheet];
        } else {
          const [c, s] = turns[sheet];
          const gx = -0.92 + first.slopeX[x] * c + other.slopeX[x] * s;
          const gy = -lean * 0.5 + first.slopeY[x] * c + other.slopeY[x] * s;
          edge =
            (-(X - centre[0]) * 0.92 - Y * lean * 0.5 - size + inset[sheet] + first.value[x] * c + other.value[x] * s) /
            Math.sqrt(gx * gx + gy * gy);
          if (sheet && edge < before + band) edge = before + band;
        }
        if (edge * density > -1) break;
        before = edge;
      }
      const last = sheet === sheets - 1;
      rim[at] = (last || -before < edge ? before : edge) * density;
      const lift = last
        ? 0
        : 0.016 * (0.5 + 0.5 * Math.sin(curl.value[x] * 1.6 + sheet * 1.9)) * Math.exp(-Math.max(0, edge) * 7);
      const fibre = felt[((y & 511) << 9) + (x & 511)];
      z[at] = (levels[sheet] + lift) * density + fibre * 0.16;
      const surface = 1 + fibre * 0.008 + cloud[(((y * 5) >> 5) & 255) * 256 + (((x * 5) >> 5) & 255)] * 0.006;
      const colour = colours[sheet];
      pile[at] = sheet;
      albedo[at * 3] = colour[0] * surface;
      albedo[at * 3 + 1] = colour[1] * surface;
      albedo[at * 3 + 2] = colour[2] * surface;
    }
  }
  if (timing) timing.build = Math.round(performance.now() - start);
  const light = studioWindow({ elevation: 0.6, spread: 0.17, share: 0.72, slices: 14, mirrored: frame.mirrored });
  const { exposure, dim } = mood(brightness);
  const [cx, cy] = stage.place([-0.1 * spanX, -0.06, 0]);
  return photograph({
    field: { width: w, height: h, z, rim },
    albedo,
    light,
    falloff: windowLight(
      {
        centre: [cx, cy],
        size: [spanX * density * 1.22, spanY * density * 1.2],
        turn: 0.4,
        soft: 0.44 * density,
        dim,
        even: evenLight(frame, stage),
      },
      light,
    ),
    view: stage.view,
    walls: { sheet: pile, colours, thickness: 0.0036 * density, ground: 0.45 },
    focus: { depth: stage.distance, strength: 0.045 * zoom },
    film: { exposure, vignette: 0.05 },
    width: frame.width,
    height: frame.height,
    timing,
  });
}
