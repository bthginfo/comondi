/**
 * The photo studio: takes a height field with colours, lights it, photographs and develops it.
 * All kinds that are built from a height field share this path.
 */
import { blockPeaks, createCamera, exposeField } from './camera.mjs';
import { depthOfField, develop, soften } from './film.mjs';
import { keyVisibility, roomLight, surfaceNormals } from './light.mjs';

/**
 * @typedef {object} Lighting
 * @property {number} azimuth direction of the key light in radians: 0 = right, π = left, -π/2 = from the far side
 * @property {number} elevation height of the key light in radians
 * @property {number} spread half width of the key light in radians; larger is softer
 * @property {number} key strength of the key light on a surface that faces it
 * @property {number} fill strength of the room light
 * @property {number[]} keyColour @property {number[]} windowColour @property {number[]} roomColour
 * @property {number} [slices] @property {number} [directions] @property {number} [interleave]
 */

/**
 * Light of a tall window on a surface: bright panes with soft edges, less light outside. The pattern follows the relief,
 * because it is read where the light ray through a point would meet the ground.
 * @param {{ centre: number[], size: number[], turn?: number, soft: number, dim: number, bar?: number, even?: (x: number, y: number) => number }} window
 *   centre, size, softness and bar width in texels; `dim` is the share of light that remains in the shadow and `even`
 *   says where the light stays full (`evenLight`)
 * @param {Lighting} light
 */
export function windowLight({ centre, size, turn = 0, soft, dim, bar = 0, even }, light) {
  const reach = Math.cos(light.elevation) / Math.sin(light.elevation);
  const sx = Math.cos(light.azimuth) * reach;
  const sy = Math.sin(light.azimuth) * reach;
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const edge = (distance, width) => {
    const t = distance / width + 0.5;
    return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
  };
  return (x, y, z) => {
    const px = x - z * sx - centre[0];
    const py = y - z * sy - centre[1];
    const u = px * cosine + py * sine;
    const v = py * cosine - px * sine;
    let open = edge(size[0] / 2 - Math.abs(u), soft) * edge(size[1] / 2 - Math.abs(v), soft);
    if (bar) open *= edge(Math.abs(u) - bar / 2, soft) * edge(Math.abs(v + size[1] * 0.1) - bar / 2, soft);
    if (even) open += (1 - open) * even(x - z * sx, y - z * sy);
    return dim + (1 - dim) * open;
  };
}

/** Where the shadow of a point meets the ground. @param {Lighting} light */
export const shadowTip =
  ({ azimuth, elevation }) =>
  ([x, y, z]) => {
    const length = z / Math.tan(elevation);
    return [x - Math.cos(azimuth) * length, y - Math.sin(azimuth) * length, 0];
  };

/** Halves a field by averaging 2 × 2 texels; heights are halved too, so slopes stay the same. */
function halve({ width, height, z }) {
  const w = width >> 1;
  const h = height >> 1;
  const result = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = y * 2 * width + x * 2;
      result[y * w + x] = (z[at] + z[at + 1] + z[at + width] + z[at + width + 1]) * 0.125;
    }
  return { width: w, height: h, z: result };
}

/**
 * Lights a field: `albedo` (three values per texel) is overwritten with the light that each point sends to the camera.
 * @param {import('./light.mjs').Field} field @param {Float32Array} albedo @param {Lighting} light
 * @param {{ falloff?: (x: number, y: number, z: number) => number }} [options] falloff 1 = full key light
 */
export function lightField(field, albedo, light, { falloff } = {}) {
  const { width, height, z } = field;
  const normals = surfaceNormals(field);
  const { nx, ny, nz } = normals;
  const visible = keyVisibility(field, light);
  const lx = Math.cos(light.elevation) * Math.cos(light.azimuth);
  const ly = Math.cos(light.elevation) * Math.sin(light.azimuth);
  const lz = Math.sin(light.elevation);
  const wrap = Math.sin(light.spread) * 0.6;
  const [kr, kg, kb] = light.keyColour.map(value => value * light.key);
  const [wr, wg, wb] = light.windowColour.map(value => value * light.fill);
  const [rr, rg, rb] = light.roomColour.map(value => value * light.fill);
  // Strength of the key light on each point, before colour.
  for (let y = 0, at = 0; y < height; y++)
    for (let x = 0; x < width; x++, at++) {
      let facing = nx[at] * lx + ny[at] * ly + nz[at] * lz;
      if (facing < wrap) facing = facing > -wrap ? ((facing + wrap) * (facing + wrap)) / (4 * wrap) : 0;
      visible[at] *= falloff ? facing * falloff(x, y, z[at]) : facing;
    }
  // Room light and bounced light change slowly: half the resolution is enough.
  const small = halve(field);
  const sent = new Float32Array(small.z.length * 3);
  for (let y = 0; y < small.height; y++)
    for (let x = 0; x < small.width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let part = 0; part < 4; part++) {
        const at = (y * 2 + (part >> 1)) * width + x * 2 + (part & 1);
        const key = visible[at];
        r += albedo[at * 3] * (key * kr + light.fill * 0.8);
        g += albedo[at * 3 + 1] * (key * kg + light.fill * 0.8);
        b += albedo[at * 3 + 2] * (key * kb + light.fill * 0.8);
      }
      const at = (y * small.width + x) * 3;
      sent[at] = r / 4;
      sent[at + 1] = g / 4;
      sent[at + 2] = b / 4;
    }
  const room = roomLight(small, surfaceNormals(small), sent, light);
  // Back to full resolution. Neighbours at a different height count little, so light does not leak over edges.
  const w = small.width;
  const h = small.height;
  const low = small.z;
  for (let y = 0; y < height; y++) {
    let sy = y / 2 - 0.25;
    sy = sy < 0 ? 0 : sy > h - 1.001 ? h - 1.001 : sy;
    const y0 = sy | 0;
    const wy = sy - y0;
    for (let x = 0; x < width; x++) {
      const at = y * width + x;
      let sx = x / 2 - 0.25;
      sx = sx < 0 ? 0 : sx > w - 1.001 ? w - 1.001 : sx;
      const x0 = sx | 0;
      const wx = sx - x0;
      const own = z[at] * 0.5;
      const a = y0 * w + x0;
      const c = a + w;
      const ea = low[a] - own;
      const eb = low[a + 1] - own;
      const ec = low[c] - own;
      const ed = low[c + 1] - own;
      let da = ((1 - wx) * (1 - wy) + 0.02) / (0.25 + ea * ea);
      let db = (wx * (1 - wy) + 0.02) / (0.25 + eb * eb);
      let dc = ((1 - wx) * wy + 0.02) / (0.25 + ec * ec);
      let dd = (wx * wy + 0.02) / (0.25 + ed * ed);
      const total = 1 / (da + db + dc + dd);
      da *= total;
      db *= total;
      dc *= total;
      dd *= total;
      const a5 = a * 5;
      const c5 = c * 5;
      const window = room[a5] * da + room[a5 + 5] * db + room[c5] * dc + room[c5 + 5] * dd;
      const other = room[a5 + 1] * da + room[a5 + 6] * db + room[c5 + 1] * dc + room[c5 + 6] * dd;
      const red = room[a5 + 2] * da + room[a5 + 7] * db + room[c5 + 2] * dc + room[c5 + 7] * dd;
      const green = room[a5 + 3] * da + room[a5 + 8] * db + room[c5 + 3] * dc + room[c5 + 8] * dd;
      const blue = room[a5 + 4] * da + room[a5 + 9] * db + room[c5 + 4] * dc + room[c5 + 9] * dd;
      const key = visible[at];
      albedo[at * 3] *= key * kr + window * wr + other * rr + red;
      albedo[at * 3 + 1] *= key * kg + window * wg + other * rg + green;
      albedo[at * 3 + 2] *= key * kb + window * wb + other * rb + blue;
    }
  }
  return { colour: albedo, normals, visible };
}

/**
 * Reflection of the light source and the room on a satin or polished surface, added to the lit colours.
 * @param {ReturnType<typeof lightField>} lit @param {import('./light.mjs').Field} field
 * @param {import('./camera.mjs').Camera} camera @param {Lighting} light
 * @param {{ gloss: Float32Array | ((at: number) => number), rough: number, strength?: number }} surface
 *   gloss 0 … 1 per texel, `rough` widens the reflection in radians
 */
export function addShine(lit, { width, height, z }, camera, light, { gloss, rough, strength = 1 }) {
  const { colour, normals, visible } = lit;
  const { nx, ny, nz } = normals;
  const [ex, ey, ez] = camera.eye;
  const lx = Math.cos(light.elevation) * Math.cos(light.azimuth);
  const ly = Math.cos(light.elevation) * Math.sin(light.azimuth);
  const lz = Math.sin(light.elevation);
  const inner = Math.max(0, light.spread - rough * 0.8);
  const outer = light.spread + rough * 1.6;
  const peak = (light.key * strength * light.spread * light.spread * 9) / (outer * outer);
  const read = typeof gloss === 'function' ? gloss : at => gloss[at];
  for (let y = 0, at = 0; y < height; y++)
    for (let x = 0; x < width; x++, at++) {
      const amount = read(at);
      if (amount <= 0) continue;
      let vx = ex - x;
      let vy = ey - y;
      let vz = ez - z[at];
      const length = 1 / Math.sqrt(vx * vx + vy * vy + vz * vz);
      vx *= length;
      vy *= length;
      vz *= length;
      const facing = nx[at] * vx + ny[at] * vy + nz[at] * vz;
      if (facing <= 0) continue;
      const rx = 2 * facing * nx[at] - vx;
      const ry = 2 * facing * ny[at] - vy;
      const rz = 2 * facing * nz[at] - vz;
      const fresnel = 0.04 + 0.96 * (1 - facing) ** 5;
      const cosine = rx * lx + ry * ly + rz * lz;
      const angle = Math.acos(cosine > 1 ? 1 : cosine < -1 ? -1 : cosine);
      let glow = 0;
      if (angle < outer) {
        const t = angle <= inner ? 1 : (outer - angle) / (outer - inner);
        glow = t * t * (3 - 2 * t) * peak * (visible[at] > 0.25 ? 1 : visible[at] * 4);
      }
      // The room itself: brighter above and on the window side.
      const around = light.fill * (0.35 + 0.65 * Math.max(0, rz)) * (0.7 + 0.5 * Math.max(0, cosine));
      const add = amount * fresnel;
      colour[at * 3] += add * (glow * light.keyColour[0] + around * light.windowColour[0]);
      colour[at * 3 + 1] += add * (glow * light.keyColour[1] + around * light.windowColour[1]);
      colour[at * 3 + 2] += add * (glow * light.keyColour[2] + around * light.windowColour[2]);
    }
}

/**
 * The window of the studio. It stands at the upper left in every picture, so all motifs of a website belong together.
 * @param {{ elevation?: number, spread?: number, share?: number, azimuth?: number, slices?: number, mirrored?: boolean }} [options]
 *   `share` is the part of the light that comes directly from the window; an open level surface receives 1 in total
 * @returns {Lighting}
 */
export function studioWindow({
  elevation = 0.6,
  spread = 0.16,
  share = 0.7,
  azimuth = -2.35,
  slices = 12,
  mirrored = false,
} = {}) {
  return {
    azimuth: mirrored ? -Math.PI - azimuth : azimuth,
    elevation,
    spread,
    slices,
    key: share / Math.sin(elevation),
    fill: 1 - share,
    keyColour: [1.05, 1, 0.925],
    windowColour: [0.93, 0.99, 1.11],
    roomColour: [1.02, 1, 0.97],
  };
}

/**
 * How brightness (0 … 1) changes exposure and shadows. 0.6 is the balanced picture.
 * @param {number} [light]
 */
export function mood(light = 0.6) {
  const value = Math.max(0, Math.min(1, light));
  return { exposure: 0.98 * 2 ** ((value - 0.6) * 1.3), dim: 0.16 + 0.36 * value };
}

/**
 * Direct light on a standing wall: follows the ray towards the window and widens the penumbra with the distance.
 * @param {import('./light.mjs').Field} field @param {Lighting} light
 */
export function wallLight(field, light) {
  const { width, height, z } = field;
  const { columns, peaks, high } = blockPeaks(field);
  const ux = Math.cos(light.azimuth);
  const uy = Math.sin(light.azimuth);
  const rise = Math.tan(light.elevation);
  const widen = light.spread * 2.4;
  return (x, y, level) => {
    let open = 1;
    for (let distance = 1; ;) {
      const px = x + ux * distance;
      const py = y + uy * distance;
      const ray = level + rise * distance;
      const soft = distance * widen + 1.6;
      if (ray > high + soft * 0.5 || px < 0 || py < 0 || px >= width - 1 || py >= height - 1) return open;
      const x0 = px | 0;
      const y0 = py | 0;
      if (ray > peaks[(y0 >> 3) * columns + (x0 >> 3)] + soft * 0.5) {
        // Nothing in this block of texels reaches the penumbra: go on where the ray leaves it.
        const nextX = ux > 0 ? (((x0 >> 3) + 1) * 8 - px) / ux : ux < 0 ? ((x0 >> 3) * 8 - px) / ux : 1e9;
        const nextY = uy > 0 ? (((y0 >> 3) + 1) * 8 - py) / uy : uy < 0 ? ((y0 >> 3) * 8 - py) / uy : 1e9;
        distance += Math.max(0.05, Math.min(nextX, nextY) + 0.02);
        continue;
      }
      const wx = px - x0;
      const wy = py - y0;
      const at = y0 * width + x0;
      const top = z[at] + (z[at + 1] - z[at]) * wx;
      const roof = top + (z[at + width] + (z[at + width + 1] - z[at + width]) * wx - top) * wy;
      const clear = 0.5 + (ray - roof) / soft;
      if (clear < open) {
        if (clear <= 0) return 0;
        open = clear;
      }
      distance += 0.8;
    }
  };
}

/**
 * @param {{
 *   field: import('./light.mjs').Field, albedo: Float32Array, light: Lighting,
 *   view: Parameters<typeof createCamera>[0], focus?: { depth: number, strength: number },
 *   film: Parameters<typeof develop>[3], width: number, height: number,
 *   shine?: (lit: ReturnType<typeof lightField>, camera: import('./camera.mjs').Camera) => void,
 *   falloff?: (x: number, y: number, z: number) => number,
 *   walls?: Partial<import('./camera.mjs').Walls>, timing?: Record<string, number>,
 * }} scene
 */
export function photograph({ field, albedo, light, view, focus, film, width, height, shine, falloff, walls, timing }) {
  let start = timing ? performance.now() : 0;
  const mark = name => {
    if (!timing) return;
    timing[name] = Math.round(performance.now() - start);
    start = performance.now();
  };
  const lit = lightField(field, albedo, light, { falloff });
  const camera = createCamera(view);
  shine?.(lit, camera);
  mark('light');
  const wx = Math.cos(light.elevation) * Math.cos(light.azimuth) * light.key;
  const wy = Math.cos(light.elevation) * Math.sin(light.azimuth) * light.key;
  const wz = Math.sin(light.elevation) * light.key;
  const shade = (x, y, up, open, out) => {
    const length = 1 / Math.sqrt(1 + up * up);
    const direct = Math.max(0, (x * wx + y * wy + up * wz) * length) * open;
    const window = 0.5 + 0.5 * (x * Math.cos(light.azimuth) + y * Math.sin(light.azimuth));
    const around = light.fill * (0.54 + 0.46 * up);
    for (let channel = 0; channel < 3; channel++)
      out[channel] =
        direct * light.keyColour[channel] +
        around * (light.windowColour[channel] * window + light.roomColour[channel] * (1 - window));
  };
  const exposed = exposeField(field, camera, lit.colour, width, height, walls && { shade, ...walls });
  mark('camera');
  return finish({ ...exposed, width, height, focus, film, timing });
}

/**
 * Lens and film for a finished exposure.
 * @param {{ colour: Float32Array, depth: Float32Array, width: number, height: number,
 *   focus?: { depth: number, strength: number }, film: Parameters<typeof develop>[3], timing?: Record<string, number> }} exposed
 */
export function finish({ colour, depth, width, height, focus, film, timing }) {
  const start = timing ? performance.now() : 0;
  if (focus) {
    const blur = new Float32Array(width * height);
    for (let index = 0; index < blur.length; index++)
      blur[index] = Math.min(height * 0.03, Math.abs(1 - focus.depth / depth[index]) * focus.strength * height);
    colour = depthOfField(colour, blur, width, height);
  }
  colour = soften(colour, width, height, 0.3);
  if (timing) timing.lens = Math.round(performance.now() - start);
  const data = develop(colour, width, height, film);
  if (timing) timing.film = Math.round(performance.now() - start) - timing.lens;
  return { data, width, height };
}
