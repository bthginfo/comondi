/**
 * Smooth random surfaces as a sum of plane waves. The waves are evaluated row by row with the angle addition theorem, so
 * a value and its slope cost a few multiplications per point.
 */

/** @typedef {{ kx: number, ky: number, phase: number, size: number }} Wave wave numbers in radians per unit */

/**
 * @param {ReturnType<typeof import('./random.mjs').createRandom>} random
 * @param {{ count: number, length: number, spread?: number, angle?: number, turn?: number, size?: number, falloff?: number }} options
 *   `length` is the longest wavelength, `spread` the ratio between neighbouring lengths, `angle` the main direction of
 *   travel and `turn` how far a wave may deviate from it
 * @returns {Wave[]}
 */
export function randomWaves(
  random,
  { count, length, spread = 1.6, angle = 0, turn = Math.PI, size = 1, falloff = 1.2 },
) {
  return Array.from({ length: count }, (_, index) => {
    const wavelength = (length / spread ** index) * random.range(0.86, 1.16);
    const direction = angle + random.range(-turn, turn);
    const k = 6.283185307179586 / wavelength;
    return {
      kx: Math.cos(direction) * k,
      ky: Math.sin(direction) * k,
      phase: random.range(0, 6.283185307179586),
      size: size * (wavelength / length) ** falloff,
    };
  });
}

/**
 * @param {Wave[]} waves
 * @param {number} count points per row @param {number} originX world position of point 0 @param {number} step distance of points
 */
export function waveRows(waves, count, originX, step) {
  const sine = waves.map(wave =>
    Float32Array.from({ length: count }, (_, x) => Math.sin(wave.kx * (originX + x * step) + wave.phase)),
  );
  const cosine = waves.map(wave =>
    Float32Array.from({ length: count }, (_, x) => Math.cos(wave.kx * (originX + x * step) + wave.phase)),
  );
  const value = new Float32Array(count);
  const slopeX = new Float32Array(count);
  const slopeY = new Float32Array(count);
  return {
    value,
    slopeX,
    slopeY,
    /** Fills `value`, `slopeX` and `slopeY` for world position `y`. @param {number} y */
    row(y) {
      value.fill(0);
      slopeX.fill(0);
      slopeY.fill(0);
      waves.forEach((wave, index) => {
        const s = sine[index];
        const c = cosine[index];
        const cy = Math.cos(wave.ky * y);
        const sy = Math.sin(wave.ky * y);
        const a = wave.size * cy;
        const b = wave.size * sy;
        for (let x = 0; x < count; x++) {
          const rise = c[x] * a - s[x] * b;
          value[x] += s[x] * a + c[x] * b;
          slopeX[x] += rise * wave.kx;
          slopeY[x] += rise * wave.ky;
        }
      });
    },
  };
}

/** Value of the waves at a single point. @param {Wave[]} waves @param {number} x @param {number} y */
export const waveAt = (waves, x, y) =>
  waves.reduce((sum, wave) => sum + wave.size * Math.sin(wave.kx * x + wave.ky * y + wave.phase), 0);
