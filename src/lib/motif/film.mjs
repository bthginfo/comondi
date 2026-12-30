/** Lens and film: depth of field, exposure, tone curve, grain. Input is linear light, output 8-bit sRGB with alpha. */
import { toEncoded } from './color.mjs';
import { filmGrain } from './textures.mjs';

const GOLDEN = 2.399963229728653;

/** Sample points on a disc, evenly spread. */
function disc(count) {
  const points = new Float32Array(count * 2);
  for (let index = 0; index < count; index++) {
    const radius = Math.sqrt((index + 0.5) / count);
    points[index * 2] = radius * Math.cos(index * GOLDEN);
    points[index * 2 + 1] = radius * Math.sin(index * GOLDEN);
  }
  return points;
}

/**
 * Gathers the light of the circle of confusion around each pixel with a radius between `from` and `to`. A neighbour only
 * counts if its own circle reaches this pixel, so sharp edges do not smear into the blur.
 */
function gather(colour, blur, width, height, from, to, pick, result) {
  for (let y = 0, index = 0; y < height; y++)
    for (let x = 0; x < width; x++, index++) {
      const radius = blur[index];
      if (radius <= from || radius > to) continue;
      const at = index * 3;
      const points = pick(radius);
      let total = 1 / Math.max(1, radius * radius * 0.5);
      let r = colour[at] * total;
      let g = colour[at + 1] * total;
      let b = colour[at + 2] * total;
      for (let point = 0; point < points.length; point += 2) {
        const ox = Math.round(points[point] * radius);
        const oy = Math.round(points[point + 1] * radius);
        const sx = x + ox;
        const sy = y + oy;
        if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue;
        const other = sy * width + sx;
        let weight = blur[other] - Math.sqrt(ox * ox + oy * oy) + 1;
        if (weight <= 0.02) continue;
        if (weight > 1) weight = 1;
        const source = other * 3;
        r += colour[source] * weight;
        g += colour[source + 1] * weight;
        b += colour[source + 2] * weight;
        total += weight;
      }
      result[at] = r / total;
      result[at + 1] = g / total;
      result[at + 2] = b / total;
    }
}

/**
 * Depth of field with a round aperture. `blur` is the radius of the circle of confusion in pixels for every pixel. Wide
 * circles are gathered at half the resolution, where nothing sharp is left to lose.
 * @param {Float32Array} colour three values per pixel @param {Float32Array} blur
 * @param {number} width @param {number} height
 * @returns {Float32Array}
 */
export function depthOfField(colour, blur, width, height) {
  const result = colour.slice();
  const near = disc(9);
  const middle = disc(16);
  const wideFrom = 2;
  const wideFull = 3.2;
  gather(colour, blur, width, height, 0.45, wideFull, radius => (radius < 1.3 ? near : middle), result);
  let widest = 0;
  for (let index = 0; index < blur.length; index++) if (blur[index] > widest) widest = blur[index];
  if (widest <= wideFrom) return result;
  const w = width >> 1;
  const h = height >> 1;
  const small = new Float32Array(w * h * 3);
  const circles = new Float32Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = y * 2 * width + x * 2;
      const to = y * w + x;
      circles[to] = (blur[at] + blur[at + 1] + blur[at + width] + blur[at + width + 1]) / 8;
      for (let channel = 0; channel < 3; channel++)
        small[to * 3 + channel] =
          (colour[at * 3 + channel] +
            colour[at * 3 + 3 + channel] +
            colour[(at + width) * 3 + channel] +
            colour[(at + width) * 3 + 3 + channel]) /
          4;
    }
  const soft = small.slice();
  const discs = [disc(16), disc(28), disc(48)];
  gather(small, circles, w, h, 0.5, Infinity, radius => discs[radius < 2.4 ? 0 : radius < 5 ? 1 : 2], soft);
  for (let y = 0, index = 0; y < height; y++) {
    const sy = Math.max(0, Math.min(h - 1.001, y / 2 - 0.25));
    const y0 = sy | 0;
    const wy = sy - y0;
    for (let x = 0; x < width; x++, index++) {
      const radius = blur[index];
      if (radius <= wideFrom) continue;
      const share = radius >= wideFull ? 1 : (radius - wideFrom) / (wideFull - wideFrom);
      const sx = Math.max(0, Math.min(w - 1.001, x / 2 - 0.25));
      const x0 = sx | 0;
      const wx = sx - x0;
      const a = (y0 * w + x0) * 3;
      const b = a + w * 3;
      for (let channel = 0; channel < 3; channel++) {
        const upper = soft[a + channel] * (1 - wx) + soft[a + 3 + channel] * wx;
        const lower = soft[b + channel] * (1 - wx) + soft[b + 3 + channel] * wx;
        const at = index * 3 + channel;
        result[at] += (upper + (lower - upper) * wy - result[at]) * share;
      }
    }
  }
  return result;
}

/** Small lens softness: a 3 × 3 kernel that takes the digital edge off without losing detail. Works in place. */
export function soften(colour, width, height, amount) {
  if (amount <= 0) return colour;
  const side = amount / 4;
  const centre = 1 - amount / 2;
  const stride = width * 3;
  for (let y = 0; y < height; y++) {
    const start = y * stride;
    const end = start + stride;
    for (let channel = 0; channel < 3; channel++) {
      let before = colour[start + channel];
      for (let at = start + channel; at < end; at += 3) {
        const own = colour[at];
        colour[at] = own * centre + (before + (at + 3 < end ? colour[at + 3] : own)) * side;
        before = own;
      }
    }
  }
  const above = colour.slice(0, stride);
  for (let y = 0, at = 0; y < height; y++) {
    const last = y === height - 1;
    for (let x = 0; x < stride; x++, at++) {
      const own = colour[at];
      colour[at] = own * centre + (above[x] + (last ? own : colour[at + stride])) * side;
      above[x] = own;
    }
  }
  return colour;
}

/** Tone curve: true to colour up to the knee, then a soft shoulder that never clips. */
const shoulder = (value, knee) =>
  value <= knee ? value : knee + (1 - knee) * (1 - Math.exp(-(value - knee) / (1 - knee)));

/**
 * Develops the linear picture to 8-bit sRGB.
 * @param {Float32Array} colour @param {number} width @param {number} height
 * @param {{ exposure?: number, knee?: number, contrast?: number, grain?: number, grainSize?: number, vignette?: number }} options
 */
export function develop(
  colour,
  width,
  height,
  { exposure = 1, knee = 0.72, contrast = 0, grain = 1, grainSize = 0.62, vignette = 0.06 },
) {
  const data = new Uint8ClampedArray(width * height * 4);
  const steps = 4096;
  const table = new Float32Array(steps + 2);
  // The table runs over the square root of the light, which gives the shadows enough steps.
  const reach = 2.2;
  for (let index = 0; index < table.length; index++) {
    const light = (index / steps) ** 2 * reach * reach;
    let value = toEncoded(shoulder(light, knee));
    if (contrast) value += contrast * Math.sin(6.283185307179586 * value) * -0.08;
    table[index] = value * 255;
  }
  const scale = steps / reach;
  const noise = filmGrain(grainSize);
  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const far = 1 / (cx * cx + cy * cy);
  for (let y = 0, at = 0, index = 0; y < height; y++)
    for (let x = 0; x < width; x++, at += 3, index += 4) {
      const edge = ((x - cx) * (x - cx) + (y - cy) * (y - cy)) * far;
      const light = exposure * (1 - vignette * edge * edge);
      let r = Math.sqrt(Math.max(0, colour[at] * light)) * scale;
      let g = Math.sqrt(Math.max(0, colour[at + 1] * light)) * scale;
      let b = Math.sqrt(Math.max(0, colour[at + 2] * light)) * scale;
      if (r > steps) r = steps;
      if (g > steps) g = steps;
      if (b > steps) b = steps;
      const r0 = r | 0;
      const g0 = g | 0;
      const b0 = b | 0;
      r = table[r0] + (table[r0 + 1] - table[r0]) * (r - r0);
      g = table[g0] + (table[g0 + 1] - table[g0]) * (g - g0);
      b = table[b0] + (table[b0 + 1] - table[b0]) * (b - b0);
      // Grain lives in the middle tones; a trace everywhere keeps gradients free of bands.
      const tone = (0.3 * r + 0.55 * g + 0.15 * b) / 255;
      const amount = grain * (0.7 + 6.4 * tone * (1 - tone));
      const film = noise[((y & 511) << 9) + (x & 511)] * amount;
      const tint = noise[(((y + 211) & 511) << 9) + ((x + 97) & 511)] * amount * 0.22;
      data[index] = r + film + tint;
      data[index + 1] = g + film;
      data[index + 2] = b + film - tint;
      data[index + 3] = 255;
    }
  return data;
}
