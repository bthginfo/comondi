/**
 * Light for a height field, calculated once per surface point.
 *
 * For every direction of the compass the field is swept in parallel lines. Along a line, a stack of the points that can
 * still cast a shadow is kept (their upper hull), so the horizon of each point is found in constant time, whatever the
 * length of the shadow. From the horizons follow, without any noise:
 *   – the visible part of a large, soft key light (contact shadows are crisp, distant ones wide),
 *   – the visible part of the room around the object (ambient occlusion with a brighter window side),
 *   – the light that surfaces below the horizon throw back, in their own colour.
 *
 * Heights are measured in texels. Row 0 lies at the far end of the field, z points up.
 */

/**
 * @typedef {object} Field
 * @property {number} width @property {number} height @property {Float32Array} z
 * @property {Float32Array} [rim] distance to the nearest cut edge in texels, positive on the upper sheet
 */
/** @typedef {{ nx: Float32Array, ny: Float32Array, nz: Float32Array }} Normals */

const TURN = 6.283185307179586;

/**
 * Slope from the two neighbours. Where one of them lies on another level (a cut edge), only the other one counts, so a
 * sheet stays flat up to its edge.
 */
const slope = (before, own, after) => {
  const a = own - before;
  const b = after - own;
  const bend = b - a;
  if (bend < 3 && bend > -3) return (a + b) * 0.5;
  return a * a < b * b ? a : b;
};

/** @param {Field} field @returns {Normals} */
export function surfaceNormals({ width, height, z }) {
  const nx = new Float32Array(z.length);
  const ny = new Float32Array(z.length);
  const nz = new Float32Array(z.length);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const above = (y ? y - 1 : 0) * width;
    const below = (y < height - 1 ? y + 1 : y) * width;
    for (let x = 0; x < width; x++) {
      const own = z[row + x];
      const dx = slope(z[row + (x ? x - 1 : 0)], own, z[row + (x < width - 1 ? x + 1 : x)]);
      const dy = slope(z[above + x], own, z[below + x]);
      const length = 1 / Math.sqrt(dx * dx + dy * dy + 1);
      nx[row + x] = -dx * length;
      ny[row + x] = -dy * length;
      nz[row + x] = length;
    }
  }
  return { nx, ny, nz };
}

/**
 * Parallel lines over a grid, starting on the side the light comes from. Every texel belongs to exactly one line.
 * @param {number} width @param {number} height
 * @param {number} ux @param {number} uy unit vector on the field from the surface towards the light
 */
function linesTowards(width, height, ux, uy) {
  const alongX = Math.abs(ux) >= Math.abs(uy);
  const count = alongX ? width : height;
  const rows = alongX ? height : width;
  const towards = alongX ? ux : uy;
  const slope = -(alongX ? uy : ux) / Math.abs(towards);
  const majorStride = alongX ? 1 : width;
  const minorStride = alongX ? width : 1;
  const start = towards < 0 ? 0 : (count - 1) * majorStride;
  const step = towards < 0 ? majorStride : -majorStride;
  // Row shift of the line at each step, and the texel offset that belongs to it.
  const shift = new Int32Array(count);
  const offset = new Int32Array(count);
  for (let index = 0; index < count; index++) {
    shift[index] = Math.round(index * slope);
    offset[index] = start + index * step + shift[index] * minorStride;
  }
  const last = shift[count - 1];
  return {
    count,
    rows,
    minorStride,
    shift,
    offset,
    rising: last >= 0,
    first: Math.min(0, -last),
    end: rows - Math.min(0, last),
    /** Length of one step in texels. */
    length: 1 / Math.abs(towards),
  };
}

/** Smallest step from `low` on for which `test` holds; `test` never changes back to false. */
function firstStep(low, high, test) {
  while (low < high) {
    const middle = (low + high) >> 1;
    if (test(middle)) high = middle;
    else low = middle + 1;
  }
  return low;
}

/** First step and step after the last one of a line that lie on the grid. */
function lineRange({ count, rows, shift, rising }, line) {
  return rising
    ? [
        firstStep(0, count, index => line + shift[index] >= 0),
        firstStep(0, count, index => line + shift[index] >= rows),
      ]
    : [firstStep(0, count, index => line + shift[index] < rows), firstStep(0, count, index => line + shift[index] < 0)];
}

/**
 * Removes the pattern of interleaved lines; an even field stays exactly even. A neighbour on another level (behind a cut
 * edge) is replaced by the one on the other side, so light never leaks from a roof to the street below.
 */
function mergeLines(values, z, width, height) {
  const middle = new Float32Array(values.length);
  const step = 4;
  const pass = (from, to, stride, count, across, lines) => {
    for (let line = 0; line < lines; line++) {
      let at = line * across;
      for (let index = 0; index < count; index++, at += stride) {
        const own = z[at];
        const before = index ? at - stride : at + stride;
        const after = index < count - 1 ? at + stride : at - stride;
        const a = z[before] - own;
        const b = z[after] - own;
        const first = a < step && a > -step;
        const second = b < step && b > -step;
        to[at] = first
          ? from[at] * 0.5 + (from[before] + from[second ? after : before]) * 0.25
          : second
            ? (from[at] + from[after]) * 0.5
            : from[at];
      }
    }
  };
  pass(values, middle, 1, width, width, height);
  pass(middle, values, width, height, 1, width);
  return values;
}

/**
 * Visible share (0 … 1) of a soft light at every point.
 * @param {Field} field
 * @param {{ azimuth: number, elevation: number, spread: number, rise?: number, slices?: number, interleave?: number }} light
 *   angles in radians; azimuth 0 = from the right, a quarter turn = from the viewer; `spread` is the half width of the
 *   light and `rise` its half height. With `interleave` 2 each line carries every second slice.
 * @returns {Float32Array}
 */
export function keyVisibility(
  { width, height, z },
  { azimuth, elevation, spread, rise = spread, slices = 12, interleave = 2 },
) {
  const visible = new Float32Array(z.length);
  const longest = Math.max(width, height) + 2;
  const stackAt = new Float64Array(longest);
  const stackZ = new Float64Array(longest);
  let total = 0;
  const parts = [];
  for (let slice = 0; slice < slices; slice++) {
    const offset = ((slice + 0.5) / slices) * 2 - 1;
    const half = rise * Math.sqrt(1 - offset * offset);
    parts.push({ angle: azimuth + offset * spread, half });
    total += half;
  }
  for (let slice = 0; slice < slices; slice++) {
    const { angle, half } = parts[slice];
    const weight = (half / total) * interleave;
    const lines = linesTowards(width, height, Math.cos(angle), Math.sin(angle));
    const { offset, minorStride, length } = lines;
    const low = Math.tan(Math.max(0.01, elevation - half)) * length;
    const high = Math.tan(Math.min(1.55, elevation + half)) * length;
    const scale = weight / (high - low);
    for (let line = lines.first + (slice % interleave); line < lines.end; line += interleave) {
      const [from, to] = lineRange(lines, line);
      const base = line * minorStride;
      let top = 0;
      let reach = -Infinity;
      let lastAt = 0;
      let lastZ = 0;
      for (let index = from; index < to; index++) {
        const texel = base + offset[index];
        const own = z[texel];
        const level = own + index * low;
        if (level >= reach) {
          // Nothing behind this point can reach the light any more: it is lit, and older points no longer matter.
          reach = level;
          visible[texel] += weight;
          top = 0;
          lastAt = index;
          lastZ = own;
          continue;
        }
        while (top > 0 && (stackZ[top - 1] - own) * (index - lastAt) >= (lastZ - own) * (index - stackAt[top - 1])) {
          top--;
          lastAt = stackAt[top];
          lastZ = stackZ[top];
        }
        const horizon = (lastZ - own) / (index - lastAt);
        if (horizon < high) visible[texel] += horizon > low ? (high - horizon) * scale : weight;
        stackAt[top] = lastAt;
        stackZ[top++] = lastZ;
        lastAt = index;
        lastZ = own;
      }
    }
  }
  return interleave > 1 ? mergeLines(visible, z, width, height) : visible;
}

/**
 * Light of the surrounding room and light thrown back by neighbouring surfaces, both divided by π: an open horizontal
 * surface receives 1 from the room. Five values per point: window side, opposite side, bounced red, green and blue.
 * @param {Field} field @param {Normals} normals
 * @param {Float32Array} radiance what each point sends out, three values per point
 * @param {{ azimuth: number, directions?: number }} options azimuth of the window side
 * @returns {Float32Array}
 */
export function roomLight({ width, height, z }, { nx, ny, nz }, radiance, { azimuth, directions = 12 }) {
  const result = new Float32Array(z.length * 5);
  const longest = Math.max(width, height) + 2;
  const stackAt = new Int32Array(longest);
  const stackZ = new Float64Array(longest);
  const sums = new Float64Array((longest + 1) * 3);
  const slice = 2 / directions;
  for (let direction = 0; direction < directions; direction++) {
    const angle = azimuth + ((direction + 0.5) / directions) * TURN;
    const ux = Math.cos(angle);
    const uy = Math.sin(angle);
    const lines = linesTowards(width, height, ux, uy);
    const { offset, minorStride } = lines;
    const inverse = 1 / lines.length;
    const toWindow = (0.5 + 0.5 * Math.cos(angle - azimuth)) * slice * 0.5;
    const toRoom = slice * 0.5 - toWindow;
    const half = slice * 0.5;
    for (let line = lines.first; line < lines.end; line++) {
      const [from, to] = lineRange(lines, line);
      const base = line * minorStride;
      let top = 0;
      sums[from * 3] = sums[from * 3 + 1] = sums[from * 3 + 2] = 0;
      for (let index = from; index < to; index++) {
        const texel = base + offset[index];
        const own = z[texel];
        const at = index * 3;
        const colour = texel * 3;
        sums[at + 3] = sums[at] + radiance[colour];
        sums[at + 4] = sums[at + 1] + radiance[colour + 1];
        sums[at + 5] = sums[at + 2] + radiance[colour + 2];
        while (
          top > 1 &&
          (stackZ[top - 2] - own) * (index - stackAt[top - 1]) >= (stackZ[top - 1] - own) * (index - stackAt[top - 2])
        )
          top--;
        const side = nx[texel] * ux + ny[texel] * uy;
        const up = nz[texel];
        const target = texel * 5;
        let t = top ? ((stackZ[top - 1] - own) * inverse) / (index - stackAt[top - 1]) : -1e3;
        // Integral of n·ω over the open part of the slice, from the horizon (at least level) up to the zenith.
        const sky = t > 0 ? t : 0;
        const cosine = 1 / (1 + sky * sky);
        const arc = sky <= 1 ? sky / (1 + 0.28125 * sky * sky) : 1.5707963 - sky / (sky * sky + 0.28125);
        const open = up * cosine + side * (1.5707963 - arc - sky * cosine);
        if (open > 0) {
          result[target] += open * toWindow;
          result[target + 1] += open * toRoom;
        }
        if (top) {
          // Below the horizon other surfaces are seen, down to the tangent plane of this one.
          let low = up > 0.025 ? -side / up : side > 0 ? -40 : 40;
          if (low < -40) low = -40;
          if (t > 40) t = 40;
          if (t > low + 0.002) {
            const cosHigh = 1 / (1 + t * t);
            const cosLow = 1 / (1 + low * low);
            const absHigh = t < 0 ? -t : t;
            const absLow = low < 0 ? -low : low;
            const angleHigh =
              absHigh <= 1
                ? absHigh / (1 + 0.28125 * absHigh * absHigh)
                : 1.5707963 - absHigh / (absHigh * absHigh + 0.28125);
            const angleLow =
              absLow <= 1 ? absLow / (1 + 0.28125 * absLow * absLow) : 1.5707963 - absLow / (absLow * absLow + 0.28125);
            const closed =
              up * (cosLow - cosHigh) +
              side * ((t < 0 ? -angleHigh : angleHigh) + t * cosHigh - (low < 0 ? -angleLow : angleLow) - low * cosLow);
            if (closed > 0) {
              const far = stackAt[top - 1];
              const share = (closed * half) / (index - far);
              result[target + 2] += (sums[at] - sums[far * 3]) * share;
              result[target + 3] += (sums[at + 1] - sums[far * 3 + 1]) * share;
              result[target + 4] += (sums[at + 2] - sums[far * 3 + 2]) * share;
            }
          }
        }
        stackAt[top] = index;
        stackZ[top++] = own;
      }
    }
  }
  return result;
}
