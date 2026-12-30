/**
 * Deterministic randomness for the motif workshop: the same seed always gives the same numbers, in Node, in the browser
 * and on every processor. Nothing here reads the clock or Math.random.
 */

/**
 * 32-bit hash of a text or number (FNV-1a with a final avalanche), so that similar names lead to unrelated pictures.
 * @param {string | number} value
 * @returns {number}
 */
export function hashSeed(value) {
  const text = String(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  hash ^= hash >>> 13;
  hash = Math.imul(hash, 0xc2b2ae35);
  return (hash ^ (hash >>> 16)) >>> 0;
}

/**
 * Small fast generator (sfc32) with a few drawing helpers.
 * @param {string | number} seed
 */
export function createRandom(seed) {
  let a = hashSeed(seed + ':a');
  let b = hashSeed(seed + ':b');
  let c = hashSeed(seed + ':c');
  let d = 1;
  const next = () => {
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let index = 0; index < 12; index++) next();
  return {
    next,
    /** @param {number} low @param {number} high */
    range: (low, high) => low + (high - low) * next(),
    /** @param {number} low @param {number} high */
    whole: (low, high) => low + Math.floor(next() * (high - low + 1)),
    /** @template T @param {readonly T[]} list @returns {T} */
    pick: list => list[Math.floor(next() * list.length)],
    sign: () => (next() < 0.5 ? -1 : 1),
    /** Normal distribution, limited to three standard deviations. */
    normal: () => {
      const radius = Math.sqrt(-2 * Math.log(1 - next()));
      return Math.max(-3, Math.min(3, radius * Math.cos(6.283185307179586 * next())));
    },
  };
}

/** @typedef {{ size: number, data: Float32Array }} Tile Seamless square texture, mean 0, standard deviation about 1. */

const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);

/** @param {Float32Array} data */
function normalize(data) {
  let sum = 0;
  for (let index = 0; index < data.length; index++) sum += data[index];
  const mean = sum / data.length;
  let square = 0;
  for (let index = 0; index < data.length; index++) {
    data[index] -= mean;
    square += data[index] * data[index];
  }
  const scale = square > 0 ? 1 / Math.sqrt(square / data.length) : 0;
  for (let index = 0; index < data.length; index++) data[index] *= scale;
  return data;
}

/**
 * Seamless cloud noise: gradient noise in several octaves on a wrapped lattice.
 * @param {string | number} seed
 * @param {{ size?: number, cells?: number, octaves?: number, gain?: number }} [options] size must be a power of two
 * @returns {Tile}
 */
export function cloudTile(seed, { size = 256, cells = 4, octaves = 5, gain = 0.5 } = {}) {
  const random = createRandom(seed);
  const data = new Float32Array(size * size);
  let amplitude = 1;
  for (let octave = 0; octave < octaves && cells <= size / 2; octave++, cells *= 2, amplitude *= gain) {
    const gradients = new Float32Array(cells * cells * 2);
    for (let index = 0; index < cells * cells; index++) {
      const angle = random.next() * 6.283185307179586;
      gradients[index * 2] = Math.cos(angle);
      gradients[index * 2 + 1] = Math.sin(angle);
    }
    const step = cells / size;
    for (let y = 0; y < size; y++) {
      const gy = y * step;
      const y0 = Math.floor(gy);
      const fy = gy - y0;
      const wy = smooth(fy);
      const row0 = y0 * cells;
      const row1 = ((y0 + 1) % cells) * cells;
      for (let x = 0; x < size; x++) {
        const gx = x * step;
        const x0 = Math.floor(gx);
        const fx = gx - x0;
        const wx = smooth(fx);
        const x1 = (x0 + 1) % cells;
        const a = (row0 + x0) * 2;
        const b = (row0 + x1) * 2;
        const c = (row1 + x0) * 2;
        const d = (row1 + x1) * 2;
        const top =
          (gradients[a] * fx + gradients[a + 1] * fy) * (1 - wx) +
          (gradients[b] * (fx - 1) + gradients[b + 1] * fy) * wx;
        const bottom =
          (gradients[c] * fx + gradients[c + 1] * (fy - 1)) * (1 - wx) +
          (gradients[d] * (fx - 1) + gradients[d + 1] * (fy - 1)) * wx;
        data[y * size + x] += amplitude * (top * (1 - wy) + bottom * wy);
      }
    }
  }
  return { size, data: normalize(data) };
}

/**
 * Seamless fine grain: white noise, softened by `radius` texels so that a grain is not a single hard pixel.
 * @param {string | number} seed
 * @param {{ size?: number, radius?: number }} [options]
 * @returns {Tile}
 */
export function grainTile(seed, { size = 256, radius = 0.6 } = {}) {
  const random = createRandom(seed);
  const source = new Float32Array(size * size);
  for (let index = 0; index < source.length; index++) source[index] = random.normal();
  return { size, data: normalize(blurWrapped(source, size, radius)) };
}

/**
 * Gaussian blur of a wrapped square texture.
 * @param {Float32Array} source @param {number} size @param {number} sigma
 */
export function blurWrapped(source, size, sigma) {
  if (sigma <= 0.05) return source;
  const reach = Math.max(1, Math.ceil(sigma * 2.6));
  const weights = [];
  let total = 0;
  for (let offset = -reach; offset <= reach; offset++) {
    const weight = Math.exp((-offset * offset) / (2 * sigma * sigma));
    weights.push(weight);
    total += weight;
  }
  const mask = size - 1;
  const middle = new Float32Array(size * size);
  const result = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let offset = -reach; offset <= reach; offset++)
        sum += source[y * size + ((x + offset) & mask)] * weights[offset + reach];
      middle[y * size + x] = sum / total;
    }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let sum = 0;
      for (let offset = -reach; offset <= reach; offset++)
        sum += middle[((y + offset) & mask) * size + x] * weights[offset + reach];
      result[y * size + x] = sum / total;
    }
  return result;
}

/**
 * Seamless felt of short curved fibres, the surface of handmade paper and board.
 * @param {string | number} seed
 * @param {{ size?: number, count?: number, length?: number, soften?: number }} [options] lengths in texels
 * @returns {Tile}
 */
export function fibreTile(seed, { size = 512, count = 9000, length = 26, soften = 0.55 } = {}) {
  const random = createRandom(seed);
  const data = new Float32Array(size * size);
  const mask = size - 1;
  for (let index = 0; index < count; index++) {
    let x = random.next() * size;
    let y = random.next() * size;
    let angle = random.next() * 6.283185307179586;
    const bend = random.normal() * 0.045;
    const steps = Math.max(4, Math.round(length * (0.35 + 1.1 * random.next())));
    const height = (0.35 + 0.65 * random.next()) * (random.next() < 0.78 ? 1 : -0.8);
    for (let step = 0; step < steps; step++) {
      const fade = Math.sin((3.141592653589793 * (step + 0.5)) / steps);
      const x0 = Math.floor(x);
      const y0 = Math.floor(y);
      const fx = x - x0;
      const fy = y - y0;
      const value = height * fade;
      data[(y0 & mask) * size + (x0 & mask)] += value * (1 - fx) * (1 - fy);
      data[(y0 & mask) * size + ((x0 + 1) & mask)] += value * fx * (1 - fy);
      data[((y0 + 1) & mask) * size + (x0 & mask)] += value * (1 - fx) * fy;
      data[((y0 + 1) & mask) * size + ((x0 + 1) & mask)] += value * fx * fy;
      x += Math.cos(angle);
      y += Math.sin(angle);
      angle += bend + (random.next() - 0.5) * 0.08;
    }
  }
  return { size, data: normalize(blurWrapped(data, size, soften)) };
}

/**
 * Bilinear sample of a tile at texel coordinates (wrapped).
 * @param {Tile} tile @param {number} x @param {number} y
 */
export function sampleTile(tile, x, y) {
  const { size, data } = tile;
  const mask = size - 1;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const fx = x - x0;
  const fy = y - y0;
  const row0 = (y0 & mask) * size;
  const row1 = ((y0 + 1) & mask) * size;
  const left = x0 & mask;
  const right = (x0 + 1) & mask;
  const top = data[row0 + left] * (1 - fx) + data[row0 + right] * fx;
  const bottom = data[row1 + left] * (1 - fx) + data[row1 + right] * fx;
  return top * (1 - fy) + bottom * fy;
}
