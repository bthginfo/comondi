/** Terrain: a landscape model of stacked board. Every layer is cut along its contour line, one is in the brand colour. */
import { blendRgb } from '../color.mjs';
import { evenLight, setStage, settle } from '../frame.mjs';
import { createRandom } from '../random.mjs';
import { mood, photograph, shadowTip, studioWindow, windowLight } from '../stage.mjs';
import { clouds, pores } from '../textures.mjs';
import { randomWaves, waveAt, waveRows } from '../waves.mjs';

export const terrainVariants = ['hill', 'valley'];

/** @param {import('../index.mjs').Scene} scene */
export function terrain({ seed, palette, frame, light: brightness, timing, variant }) {
  const random = createRandom(seed + ':terrain');
  const start = timing ? performance.now() : 0;
  const { spanX, spanY, density, zoom } = frame;
  const form = variant ?? random.pick(terrainVariants);
  const valley = form === 'valley';
  const { base, shade, signal } = palette;
  const layers = 13;
  const thickness = random.range(0.021, 0.025);
  const marked = valley ? 4 : random.whole(6, 8);
  const middle = [frame.centre[0] * zoom, frame.centre[1] * zoom];
  const pitch = 0.6;
  const reach = 1 / Math.cos(pitch);
  const steepness = layers * 0.98;
  const beside = frame.calm === 'top' || frame.calm === 'bottom';
  /** Position from the middle: `away` from the text and `across` to it. */
  const at = (away, across) => {
    const [x, y] = beside ? [across, frame.calm === 'top' ? away : -away] : [away, across];
    return { x: middle[0] + x, y: (middle[1] + y) * reach };
  };
  // One hill with a shoulder, or two hills with a valley that opens towards the text.
  const hills = valley
    ? [
        { ...at(random.range(0.1, 0.2), -random.range(0.3, 0.36)), size: random.range(0.35, 0.4), high: 1 },
        {
          ...at(random.range(0, 0.1), random.range(0.34, 0.42)),
          size: random.range(0.32, 0.37),
          high: random.range(0.62, 0.8),
        },
      ]
    : [
        { ...at(random.range(0.02, 0.1), random.range(-0.02, 0.08)), size: random.range(0.37, 0.42), high: 1 },
        {
          ...at(shoulder(random.range(-0.36, -0.26) * random.sign(), frame.calm), random.range(-0.3, 0.3)),
          size: random.range(0.25, 0.31),
          high: random.range(0.45, 0.62),
        },
      ];
  const flat = -0.055 * steepness + (valley ? 0.3 : 0);
  settleSummits(hills, steepness, flat, marked);
  const stage = setStage(frame, {
    target: zoom > 1 ? [hills[0].x - hills[0].size * 0.6, hills[0].y + 0.1, layers * thickness * 0.5] : [0, 0, 0],
    angle: 0.32,
    pitch,
    low: 0,
    high: layers * thickness,
  });
  const { w, h, step } = stage;
  const z = new Float32Array(w * h);
  const rim = new Float32Array(w * h);
  const sheet = new Uint8Array(w * h);
  const albedo = new Float32Array(w * h * 3);
  // The ground plan is bent, not the height: contour lines swing freely, but no pits or lumps appear between them.
  const swing = [0, 1].map(() =>
    randomWaves(random, { count: 3, length: 0.92, spread: 1.65, size: 0.062, falloff: 1.2 }),
  );
  const bend = swing.map(waves => waveRows(waves, w, stage.left, step));
  const light = studioWindow({ azimuth: -2.5, elevation: 0.52, spread: 0.11, share: 0.74 });
  const shadow = shadowTip(light);
  const heightAt = (x, y) =>
    flat +
    steepness *
      hills.reduce((sum, { x: hx, y: hy, size, high }) => {
        const dx = (x + waveAt(swing[0], x, y) - hx) / size;
        const dy = (y + waveAt(swing[1], x, y) - hy) / size;
        return sum + high * Math.exp(-(dx * dx + dy * dy) * 0.9);
      }, 0);
  // The lowest layer ends before the text begins.
  let moved = [0, 0];
  settle(frame, stage, moved, ([x, y]) => {
    for (const hill of hills) {
      hill.x += x - moved[0];
      hill.y += y - moved[1];
    }
    moved = [x, y];
    const points = [];
    for (let row = 0; row <= 40; row++)
      for (let column = 0; column <= 40; column++) {
        const point = [stage.left + (column / 40) * w * step, stage.far + (row / 40) * h * step, thickness];
        if (heightAt(point[0], point[1]) > 0.9) points.push(point, shadow(point));
      }
    return points;
  });
  const [mx, my] = [middle[0] + moved[0], middle[1] + moved[1] / reach];
  const board = pores();
  const cloud = clouds();
  const colours = Array.from({ length: layers + 1 }, (_, layer) =>
    layer === marked ? signal : layer % 2 ? base : blendRgb(base, shade, 0.35),
  );
  for (let y = 0, at = 0; y < h; y++) {
    const Y = stage.far + y * step;
    bend[0].row(Y);
    bend[1].row(Y);
    for (let x = 0; x < w; x++, at++) {
      const X = stage.left + x * step + bend[0].value[x];
      const bentY = Y + bend[1].value[x];
      let rise = 0;
      let bx = 0;
      let by = 0;
      for (const hill of hills) {
        const dx = (X - hill.x) / hill.size;
        const dy = (bentY - hill.y) / hill.size;
        const value = hill.high * Math.exp(-(dx * dx + dy * dy) * 0.9);
        rise += value;
        bx -= (value * 1.8 * dx) / hill.size;
        by -= (value * 1.8 * dy) / hill.size;
      }
      const height = rise * steepness + flat;
      const gx = (bx * (1 + bend[0].slopeX[x]) + by * bend[1].slopeX[x]) * steepness;
      const gy = (bx * bend[0].slopeY[x] + by * (1 + bend[1].slopeY[x])) * steepness;
      const texels = density / Math.sqrt(gx * gx + gy * gy + 4);
      let layer = Math.max(0, Math.min(layers, Math.floor(height)));
      const up = (height - layer - 1) * texels;
      const down = layer > 0 ? (height - layer) * texels : 1e3;
      if (layer < layers && up > -1) layer++;
      rim[at] = -up < down ? up : down;
      const grain = board[((y & 255) << 8) + (x & 255)];
      z[at] = layer * thickness * density + grain * 0.1;
      const surface = 1 + grain * 0.014 + cloud[(((y * 3) >> 4) & 255) * 256 + (((x * 3) >> 4) & 255)] * 0.007;
      const colour = colours[layer];
      sheet[at] = layer;
      albedo[at * 3] = colour[0] * surface;
      albedo[at * 3 + 1] = colour[1] * surface;
      albedo[at * 3 + 2] = colour[2] * surface;
    }
  }
  if (timing) timing.build = Math.round(performance.now() - start);
  const { exposure, dim } = mood(brightness);
  const [cx, cy] = stage.place([mx - 0.32 * spanX, my, 0]);
  return photograph({
    field: { width: w, height: h, z, rim },
    albedo,
    light,
    falloff: windowLight(
      {
        centre: [cx, cy],
        size: [spanX * density * 1.5, spanY * density * 1.8],
        turn: 0.5,
        soft: 0.5 * density,
        dim,
        even: evenLight(frame, stage),
      },
      light,
    ),
    view: stage.view,
    walls: { sheet, colours, tint: palette.dark ? [1, 1, 1] : [0.93, 0.89, 0.83] },
    focus: { depth: stage.distance * 0.985, strength: 0.09 * zoom },
    film: { exposure, vignette: 0.05 },
    width: frame.width,
    height: frame.height,
    timing,
  });
}

/** The shoulder of the hill lies on either side, but only a little on the side of the text. */
const shoulder = (away, calm) => (calm !== 'none' && away < 0 ? away * 0.4 : away);

/**
 * Raises or lowers every hill a little, so that its summit is a plateau of a good size: a summit just above a contour
 * line would leave a crumb of board on top.
 * @param {{ x: number, y: number, size: number, high: number }[]} hills @param {number} steepness @param {number} flat
 * @param {number} marked layer in the brand colour, which should run around a hill instead of covering it
 */
function settleSummits(hills, steepness, flat, marked) {
  const weigh = (x, y) =>
    hills.map(hill => hill.high * Math.exp(-(((x - hill.x) / hill.size) ** 2 + ((y - hill.y) / hill.size) ** 2) * 0.9));
  for (let round = 0; round < 4; round++)
    for (const own of [...hills].reverse()) {
      // The summit lies near the centre of the hill, drawn a little towards its neighbour.
      let { x, y } = own;
      for (let turn = 0; turn < 24; turn++) {
        const pull = weigh(x, y).map((value, index) => value / hills[index].size ** 2);
        const sum = pull.reduce((total, value) => total + value, 0);
        x = pull.reduce((total, value, index) => total + value * hills[index].x, 0) / sum;
        y = pull.reduce((total, value, index) => total + value * hills[index].y, 0) / sum;
      }
      const summit = weigh(x, y).reduce((total, value) => total + value, 0) * steepness + flat;
      const layer = Math.floor(summit);
      const target = (layer === marked ? layer + 1 : layer) + Math.max(0.45, Math.min(0.85, summit - layer));
      own.high += (target - summit) / steepness;
    }
}
