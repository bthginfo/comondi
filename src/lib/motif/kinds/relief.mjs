/** Relief: a milled wall panel of flowing lamellae with shadow gaps. The calm side runs out into a plain surface. */
import { evenLight, quietEdge, setStage } from '../frame.mjs';
import { createRandom } from '../random.mjs';
import { smoothstep } from '../shapes.mjs';
import { addShine, mood, photograph, studioWindow, windowLight } from '../stage.mjs';
import { clouds, pores } from '../textures.mjs';
import { randomWaves, waveRows } from '../waves.mjs';

export const reliefVariants = ['flow', 'ring'];

/** @param {import('../index.mjs').Scene} scene */
export function relief({ seed, palette, frame, light: brightness, timing, variant }) {
  const random = createRandom(seed + ':relief');
  const start = timing ? performance.now() : 0;
  const { spanX, density, zoom } = frame;
  const form = variant ?? random.pick(reliefVariants);
  const ring = form === 'ring';
  const count = random.range(14, 18);
  const wide = spanX * zoom;
  // Origin of the rings, outside the lower right corner of the picture.
  const origin = [wide * random.range(0.42, 0.52), 0.5 * zoom * frame.spanY * random.range(0.7, 1.1)];
  const marked = Math.round((ring ? random.range(0.42, 0.52) : wide * random.range(0.1, 0.17)) * count);
  const depth = 0.034;
  const stage = setStage(frame, {
    target: zoom > 1 ? (ring ? [origin[0] - marked / count, 0, 0] : [(marked + 0.5) / count, 0, 0]) : [0, 0, 0],
    angle: 0.3,
    yaw: 0.62,
    pitch: -0.16,
    low: -0.18,
    high: 0.14,
  });
  const { w, h, step } = stage;
  const z = new Float32Array(w * h);
  const albedo = new Float32Array(w * h * 3);
  const gloss = new Float32Array(w * h);
  const bend = waveRows(
    randomWaves(random, {
      count: 3,
      length: 1.9,
      angle: Math.PI / 2,
      turn: 0.7,
      size: 0.072,
      spread: 1.7,
      falloff: 1.5,
    }),
    w,
    stage.left,
    step,
  );
  const swell = waveRows(
    randomWaves(random, { count: 4, length: 1.5, spread: 1.35, size: 0.088, falloff: 1.4 }),
    w,
    stage.left,
    step,
  );
  const cloud = clouds();
  const pore = pores();
  const quietAt = quietEdge(frame, 0.34, 0.1);
  const { base, deep, signal } = palette;
  for (let y = 0, at = 0; y < h; y++) {
    const Y = stage.far + y * step;
    bend.row(Y);
    swell.row(Y);
    for (let x = 0; x < w; x++, at++) {
      const X = stage.left + x * step;
      const quiet = quietAt(X, Y);
      let phi;
      let slope;
      if (ring) {
        const dx = X - origin[0];
        const dy = Y - origin[1];
        const distance = Math.sqrt(dx * dx + dy * dy) || 1e-6;
        phi = (distance + bend.value[x] * 0.8) * count;
        slope = Math.sqrt((dx / distance + bend.slopeX[x] * 0.8) ** 2 + (dy / distance + bend.slopeY[x] * 0.8) ** 2);
      } else {
        phi = (X + bend.value[x]) * count;
        slope = Math.sqrt((1 + bend.slopeX[x]) ** 2 + bend.slopeY[x] ** 2);
      }
      slope *= count * step;
      const number = Math.floor(phi);
      const s = phi - number;
      const u = (s - 0.5) / 0.46;
      const shape = u > -1 && u < 1 ? Math.sqrt(1 - u * u) : 0;
      // Distance to the next gap in texels.
      const gap = 1 - smoothstep(0.03 / slope, 0.09 / slope, (0.5 - Math.abs(s - 0.5)) / slope);
      const grain = pore[((y & 255) << 8) + (x & 255)];
      z[at] = density * quiet * (swell.value[x] + depth * (shape - 1)) + grain * 0.06;
      const surface = 1 + cloud[(((y * 3) >> 4) & 255) * 256 + (((x * 3) >> 4) & 255)] * 0.008 + grain * 0.01;
      const dark = gap * Math.min(1, quiet * 1.6);
      const pigment = number === marked ? 1 : 0;
      gloss[at] = pigment ? 1 - gap : palette.dark ? 1 : 0.25;
      for (let channel = 0; channel < 3; channel++) {
        const front = pigment ? signal[channel] : base[channel];
        albedo[at * 3 + channel] = (front + (deep[channel] - front) * dark) * surface;
      }
    }
  }
  if (timing) timing.build = Math.round(performance.now() - start);
  const light = studioWindow({
    azimuth: -2.6,
    elevation: 0.53,
    spread: 0.13,
    share: palette.dark ? 0.8 : 0.72,
    mirrored: frame.mirrored,
  });
  const { exposure, dim } = mood(brightness);
  const field = { width: w, height: h, z };
  const [cx, cy] = stage.place([-0.24 * spanX, 0.1, 0]);
  return photograph({
    field,
    albedo,
    light,
    falloff: windowLight(
      {
        centre: [cx, cy],
        size: [spanX * density * 1.4, 1.42 * density],
        turn: -0.42,
        soft: 0.42 * density,
        dim,
        even: evenLight(frame, stage),
      },
      light,
    ),
    view: stage.view,
    shine: (lit, camera) =>
      addShine(lit, field, camera, light, { gloss, rough: 0.2, strength: palette.dark ? 2.2 : 1 }),
    focus: { depth: stage.distance * 0.98, strength: 0.05 * zoom },
    film: { exposure, vignette: 0.05 },
    width: frame.width,
    height: frame.height,
    timing,
  });
}
