/** Small helpers shared by the kinds. */

/** @param {number} low @param {number} high @param {number} value */
export const smoothstep = (low, high, value) => {
  const t = (value - low) / (high - low);
  return t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);
};
/** @param {number} value @param {number} low @param {number} high */
export const clamp = (value, low, high) => (value < low ? low : value > high ? high : value);
/** @param {number} from @param {number} to @param {number} t */
export const mix = (from, to, t) => from + (to - from) * t;
/** Rounded minimum of two distances. @param {number} a @param {number} b @param {number} k */
export const softMin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
