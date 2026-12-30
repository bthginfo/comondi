/** Quarter: the massing model of a neighbourhood. White blocks on a board, one house is in the brand colour. */
import { blendRgb } from '../color.mjs';
import { evenLight, setStage } from '../frame.mjs';
import { createRandom } from '../random.mjs';
import { mood, photograph, shadowTip, studioWindow, wallLight, windowLight } from '../stage.mjs';
import { clouds, pores } from '../textures.mjs';

export const quarterVariants = ['blocks', 'towers'];

/** @param {import('../index.mjs').Scene} scene */
export function quarter({ seed, palette, frame, light: brightness, timing, variant }) {
  const random = createRandom(seed + ':quarter');
  const start = timing ? performance.now() : 0;
  const { spanX, spanY, density, zoom } = frame;
  const form = variant ?? random.pick(quarterVariants);
  const towers = form === 'towers';
  const { base, shade, signal } = palette;
  const [mx, my] = [frame.centre[0] * zoom, frame.centre[1] * zoom];
  const pitch = 0.62;
  const reach = 1 / Math.cos(pitch);
  // Turned so that one visible side of every house takes the light and the other one stays in the shade.
  const turn = -random.range(0.42, 0.66);
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const cell = towers ? 0.125 : 0.17;
  const street = towers ? 0.016 : 0.019;
  const radius = 12;
  const count = radius * 2;
  /** @type {({ u0: number, u1: number, v0: number, v1: number, high: number, colour: number, court?: number[] } | null)[]} */
  const plots = new Array(count * count).fill(null);
  const taken = new Uint8Array(count * count);
  const highest = towers ? 0.34 : 0.17;
  const stage = setStage(frame, {
    target: zoom > 1 ? [mx, my * reach, highest * 0.3] : [0, 0, 0],
    angle: 0.3,
    yaw: -0.12,
    pitch,
    low: 0,
    high: highest,
  });
  const light = studioWindow({ azimuth: -2.92, elevation: 0.54, spread: 0.075, share: 0.74 });
  const shadow = shadowTip(light);
  /** Nobody builds where the text will stand: neither the house nor its shadow may reach that far. */
  const clear = ({ u0, u1, v0, v1, high }) =>
    frame.calm === 'none' ||
    [u0, u1].every(u =>
      [v0, v1].every(v => {
        const roof = [mx + u * cosine - v * sine, my * reach + u * sine + v * cosine, high];
        return [[roof[0], roof[1], 0], roof, shadow(roof)].every(point => stage.seen(point) > frame.edge + 0.01);
      }),
    );
  // The coloured house stands in the middle, with an open square in front of it.
  const own = { i: radius - 1, j: radius - 1, u: towers ? 1 : 2 };
  const ownPlot = {
    u0: (own.i - radius) * cell + street,
    u1: (own.i + own.u - radius) * cell - street,
    v0: (own.j - radius) * cell + street,
    v1: (own.j + 1 - radius) * cell - street,
    high: highest * (towers ? 1 : 0.86),
    colour: 3,
    court: undefined,
  };
  for (let j = own.j; j < own.j + 2; j++)
    for (let i = own.i - (towers ? 1 : 0); i < own.i + own.u; i++) {
      taken[j * count + i] = 1;
      if (j === own.j && i >= own.i) plots[j * count + i] = ownPlot;
    }
  for (let j = 0; j < count; j++)
    for (let i = 0; i < count; i++) {
      const at = j * count + i;
      const roll = [random.next(), random.next(), random.next(), random.next(), random.next(), random.next()];
      if (taken[at]) continue;
      // Some houses take two plots, unless the text needs the room of the second one.
      const wide = roll[0] < 0.26 && i < count - 1 && !taken[at + 1];
      const long = !wide && roll[0] > 0.8 && j < count - 1 && !taken[at + count];
      for (const [columns, rows] of wide || long ? [wide ? [2, 1] : [1, 2], [1, 1]] : [[1, 1]]) {
        const u = (i - radius + columns / 2) * cell;
        const v = (j - radius + rows / 2) * cell;
        const x = mx + u * cosine - v * sine;
        const y = my * reach + u * sine + v * cosine;
        const distance = Math.hypot(x - mx, (y - my * reach) * 0.8);
        // Fewer and lower houses towards the calm side.
        const place = frame.calm === 'none' ? 0.5 : Math.max(0, stage.seen([x, y, 0]) - frame.edge);
        if (roll[1] > 1 + place * 4 - distance * 0.6 || roll[1] < 0.06) break;
        // Taller towards the middle, but nobody next to the coloured house reaches it.
        const near = Math.exp(-distance * distance * (towers ? 6 : 3));
        const beside = 0.42 + 0.58 * Math.min(1, distance / (cell * 2.6));
        const high = highest * (0.2 + 0.8 * roll[2] * (0.35 + 0.65 * near)) * beside * Math.min(1, 0.4 + place * 4);
        const half = [(columns * cell) / 2 - street, (rows * cell) / 2 - street];
        const trim = [half[0] * 0.24 * roll[3] * (towers ? 1.4 : 0.6), half[1] * 0.24 * roll[4] * (towers ? 1.4 : 0.6)];
        const plot = {
          u0: u - half[0] + trim[0],
          u1: u + half[0],
          v0: v - half[1],
          v1: v + half[1] - trim[1],
          high: Math.max(0.024, Math.round(high / 0.012) * 0.012),
          colour: roll[5] < 0.4 ? 2 : 1,
          court: undefined,
        };
        if (!clear(plot)) continue;
        if (!towers && roll[5] > 0.72) {
          const deepU = Math.min(0.036, (plot.u1 - plot.u0) * 0.3);
          const deepV = Math.min(0.036, (plot.v1 - plot.v0) * 0.3);
          plot.court = [plot.u0 + deepU, plot.u1 - deepU, plot.v0 + deepV, plot.v1 - deepV];
        }
        for (let row = 0; row < rows; row++)
          for (let column = 0; column < columns; column++) {
            plots[at + row * count + column] = plot;
            taken[at + row * count + column] = 1;
          }
        break;
      }
    }
  const { w, h, step } = stage;
  const z = new Float32Array(w * h);
  const rim = new Float32Array(w * h);
  const albedo = new Float32Array(w * h * 3);
  const board = pores();
  const cloud = clouds();
  const sheet = new Uint8Array(w * h);
  const colours = [blendRgb(base, shade, 0.2), base, blendRgb(base, shade, 0.5), signal];
  const originX = stage.left - mx;
  const originY = stage.far - my * reach;
  for (let y = 0, at = 0; y < h; y++) {
    const Y = originY + y * step;
    for (let x = 0; x < w; x++, at++) {
      const X = originX + x * step;
      const u = X * cosine + Y * sine;
      const v = Y * cosine - X * sine;
      const i = Math.floor(u / cell) + radius;
      const j = Math.floor(v / cell) + radius;
      const plot = i >= 0 && j >= 0 && i < count && j < count ? plots[j * count + i] : null;
      let distance = -1e3;
      let level = 0;
      let paint = 0;
      if (plot) {
        const du = Math.max(plot.u0 - u, u - plot.u1);
        const dv = Math.max(plot.v0 - v, v - plot.v1);
        let outside = du > 0 && dv > 0 ? Math.sqrt(du * du + dv * dv) : Math.max(du, dv);
        if (plot.court) {
          const [a, b, c, d] = plot.court;
          outside = Math.max(outside, Math.min(u - a, b - u, v - c, d - v));
        }
        distance = -outside * density;
        if (distance > -1) {
          level = plot.high;
          paint = plot.colour;
        }
      }
      rim[at] = distance;
      const grain = board[((y & 255) << 8) + (x & 255)];
      z[at] = level * density + grain * 0.07;
      const surface = 1 + grain * 0.01 + cloud[(((y * 3) >> 4) & 255) * 256 + (((x * 3) >> 4) & 255)] * 0.008;
      sheet[at] = paint;
      const colour = colours[paint];
      albedo[at * 3] = colour[0] * surface;
      albedo[at * 3 + 1] = colour[1] * surface;
      albedo[at * 3 + 2] = colour[2] * surface;
    }
  }
  if (timing) timing.build = Math.round(performance.now() - start);
  const { exposure, dim } = mood(brightness);
  const [cx, cy] = stage.place([mx - 0.36 * spanX, my, 0]);
  const field = { width: w, height: h, z, rim };
  return photograph({
    field,
    albedo,
    light,
    falloff: windowLight(
      {
        centre: [cx, cy],
        size: [spanX * density * 1.6, spanY * density * 1.9],
        turn: 0.4,
        soft: 0.5 * density,
        dim,
        even: evenLight(frame, stage),
      },
      light,
    ),
    view: stage.view,
    walls: { sheet, colours, lit: wallLight(field, light) },
    focus: { depth: stage.distance * 0.985, strength: 0.075 * zoom },
    film: { exposure, vignette: 0.05 },
    width: frame.width,
    height: frame.height,
    timing,
  });
}
