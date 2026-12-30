/**
 * Surface textures. They are the same for every picture (nobody sees which fibre lies where), so each one is calculated
 * once and kept.
 */
import { blurWrapped, cloudTile, createRandom, fibreTile, grainTile } from './random.mjs';

const kept = new Map();
/** @template T @param {string} name @param {() => T} make @returns {T} */
function once(name, make) {
  if (!kept.has(name)) kept.set(name, make());
  return kept.get(name);
}

/** Film grain, 512 × 512. */
export const filmGrain = radius => once('film' + radius, () => grainTile('film', { size: 512, radius }).data);
/** Fine pores of plaster and board, 256 × 256. */
export const pores = () => once('pores', () => grainTile('pores', { size: 256, radius: 0.9 }).data);
/** Large, faint unevenness, 256 × 256. */
export const clouds = () =>
  once('clouds', () => cloudTile('clouds', { size: 256, cells: 4, octaves: 5, gain: 0.62 }).data);
/** Cotton paper: soft bumps with a few visible fibres, 512 × 512. */
export const cotton = () =>
  once('cotton', () => {
    const bumps = cloudTile('bumps', { size: 512, cells: 64, octaves: 3, gain: 0.8 }).data;
    const fibres = fibreTile('fibres', { size: 512, count: 5200, length: 22, soften: 0.7 }).data;
    return bumps.map((value, index) => value * 0.62 + fibres[index] * 0.5);
  });
/** Single grains of sand: height and tone, 512 × 512. */
export const grains = () =>
  once('grains', () => {
    const size = 512;
    const random = createRandom('sand');
    const height = new Float32Array(size * size);
    const tone = new Float32Array(size * size);
    for (let index = 0; index < size * size; index++) {
      height[index] = random.normal();
      const kind = random.next();
      tone[index] = random.normal() * 0.5 + (kind < 0.035 ? -3.4 : kind > 0.975 ? 2.6 : 0);
    }
    return { height: blurWrapped(height, size, 0.75), tone: blurWrapped(tone, size, 0.5) };
  });
