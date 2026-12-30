/** Sand: a raked garden. The rake draws straight furrows and rings around a stone; one furrow holds coloured sand. */
import { blendRgb } from '../color.mjs';
import { evenLight, quietEdge, setStage, settle } from '../frame.mjs';
import { createRandom } from '../random.mjs';
import { smoothstep } from '../shapes.mjs';
import { addShine, mood, photograph, studioWindow, windowLight } from '../stage.mjs';
import { clouds, grains } from '../textures.mjs';
import { randomWaves, waveRows } from '../waves.mjs';

export const sandVariants = ['stone', 'pair'];

/** @param {import('../index.mjs').Scene} scene */
export function sand({ seed, palette, frame, light: brightness, timing, variant }) {
  const random = createRandom(seed + ':sand');
  const start = timing ? performance.now() : 0;
  const { spanX, spanY, density, zoom } = frame;
  const form = variant ?? random.pick(sandVariants);
  const { base, shade, deep, signal } = palette;
  const pitch = 0.78;
  const reach = 1 / Math.cos(pitch);
  const furrow = random.range(0.046, 0.054);
  const amplitude = furrow * 0.19;
  const lean = random.range(0.08, 0.3) * random.sign();
  const stone = (x, y, a, b, high, rings) => ({
    x,
    y,
    a,
    b,
    high,
    rings,
    turn: random.range(-0.5, 0.5),
    // Two slow swellings make the outline a pebble instead of an ellipse.
    lobes: [random.range(0.03, 0.07), random.range(0, 6.28), random.range(0.015, 0.035), random.range(0, 6.28)],
  });
  const stones = [stone(0.02, -0.02, random.range(0.2, 0.23), random.range(0.155, 0.18), random.range(0.15, 0.175), 6)];
  if (form === 'pair') {
    const beside = random.range(0.4, 0.5) * (frame.calm === 'left' ? 1 : random.sign());
    const behind = random.range(0.32, 0.44) * random.sign();
    // The small stone lies on the side that has no text.
    const away = { top: Math.abs(behind), bottom: -Math.abs(behind) }[frame.calm] ?? behind;
    stones.push(stone(beside, away, random.range(0.1, 0.12), random.range(0.085, 0.1), 0.1, 4));
  }
  const marked = random.whole(3, 4);
  const middle = [frame.centre[0] * zoom, frame.centre[1] * zoom * reach];
  const stage = setStage(frame, {
    target: zoom > 1 ? [middle[0] - 0.06, middle[1] + 0.1, 0.03] : [0, 0, 0],
    angle: 0.32,
    pitch,
    low: -0.02,
    high: 0.05,
    margin: 0.04,
  });
  // The rings up to the coloured one stay complete, so they need their room as well.
  const complete = (marked + 1.2) * furrow;
  const [mx, my] = settle(frame, stage, middle, ([x, y]) =>
    Array.from({ length: 16 }, (_, index) => {
      const angle = (index / 16) * Math.PI * 2;
      const { a, b, x: sx, y: sy } = stones[0];
      return [x + sx + Math.cos(angle) * (a * 1.05 + complete), y + sy + Math.sin(angle) * (b * 1.05 + complete)];
    }),
  );
  for (const each of stones) {
    each.x += mx;
    each.y += my;
  }
  const { w, h, step } = stage;
  const z = new Float32Array(w * h);
  const albedo = new Float32Array(w * h * 3);
  const gloss = new Float32Array(w * h);
  const waves = settings => waveRows(randomWaves(random, settings), w, stage.left, step);
  const hand = waves({ count: 4, length: 0.9, spread: 1.6, size: 0.014, falloff: 1.1 });
  const ground = waves({ count: 3, length: 1.2, spread: 1.5, size: 0.014, falloff: 1.4 });
  const { height: grit, tone } = grains();
  const cloud = clouds();
  const quietAt = quietEdge(frame, 0.26, 0.08);
  const dry = blendRgb(base, shade, 0.35);
  const stoneColour = palette.dark ? blendRgb(base, shade, 1) : blendRgb(deep, base, 0.16);
  const cosine = Math.cos(lean);
  const sine = Math.sin(lean);
  /** Rounded furrow with a sharp crest where two teeth of the rake meet. */
  const profile = s => {
    const wave = Math.sin(s * Math.PI);
    return 1 - Math.sqrt(wave * wave + 0.012);
  };
  for (let y = 0, at = 0; y < h; y++) {
    const Y = stage.far + y * step;
    hand.row(Y);
    ground.row(Y);
    for (let x = 0; x < w; x++, at++) {
      const X = stage.left + x * step;
      let quiet = quietAt(X, Y / reach);
      const wobble = hand.value[x];
      // Straight furrows, unless a stone is near.
      let along = (X * sine + Y * cosine + wobble) / furrow;
      let ring = -1;
      let rock = -1;
      let nearest = 1e3;
      for (const stone of stones) {
        const dx = X - stone.x;
        const dy = Y - stone.y;
        const distance = Math.sqrt(dx * dx + dy * dy);
        if (distance > nearest + 0.6) continue;
        const angle = Math.atan2(dy, dx) - stone.turn;
        const c = Math.cos(angle) / stone.a;
        const t = Math.sin(angle) / stone.b;
        const [two, twoAt, three, threeAt] = stone.lobes;
        const outline =
          (1 + two * Math.sin(2 * angle + twoAt) + three * Math.sin(3 * angle + threeAt)) / Math.sqrt(c * c + t * t);
        const q = distance / outline;
        // A water-worn pebble: flat on top, round at the side, half sunk into the sand.
        if (q < 1) rock = Math.max(rock, stone.high * Math.pow(1 - Math.pow(q, 2.3), 0.62) - 0.042);
        const outside = distance - outline * 0.985;
        if (outside < nearest) {
          nearest = outside;
          const count = (outside + wobble * 0.35) / furrow;
          if (count < stone.rings) {
            along = count;
            ring = stone === stones[0] ? Math.floor(count) : -1;
            if (ring >= 0) quiet = Math.max(quiet, smoothstep(marked + 2, marked + 1, count));
          } else ring = -1;
        }
      }
      const s = along - Math.floor(along);
      const g = ((y & 511) << 9) + (x & 511);
      const crumbs = cloud[(((y * 9) >> 3) & 255) * 256 + (((x * 9) >> 3) & 255)];
      const furrowHeight = amplitude * profile(s) * (1 + crumbs * 0.09) * quiet;
      // Smooth ground under the text, soft dunes elsewhere.
      let level = ground.value[x] * (0.3 + 0.7 * quiet) + furrowHeight;
      // Finer sand under the text.
      let roughness = 0.22 + 0.2 * quiet;
      let speck = 1 + tone[g] * (0.03 + 0.02 * quiet) + crumbs * 0.012;
      let red;
      let green;
      let blue;
      if (rock > level) {
        // Sand has settled in the angle between ground and stone.
        level = rock + 0.004 * Math.exp((level - rock) * 160);
        roughness = 0.1;
        speck = 1 + tone[g] * 0.07 + crumbs * 0.07;
        [red, green, blue] = stoneColour;
        gloss[at] = 0.9 + crumbs * 0.12;
      } else {
        level += 0.004 * Math.exp((rock - level) * 160) * (rock > -0.04 ? 1 : 0);
        // The coloured sand fills one furrow; its border dissolves into single grains.
        const border = Math.min(s, 1 - s) * furrow * density;
        const filled = ring === marked && border + tone[g] * 1.6 > 3.2;
        [red, green, blue] = filled ? signal : tone[g] < -1.1 ? shade : dry;
        gloss[at] = 0;
      }
      z[at] = level * density + grit[g] * roughness;
      albedo[at * 3] = red * speck;
      albedo[at * 3 + 1] = green * speck;
      albedo[at * 3 + 2] = blue * speck;
    }
  }
  if (timing) timing.build = Math.round(performance.now() - start);
  const light = studioWindow({ azimuth: -2.7, elevation: 0.4, spread: 0.09, share: 0.74 });
  const { exposure, dim } = mood(brightness);
  const [cx, cy] = stage.place([mx - 0.34 * spanX, my, 0]);
  const field = { width: w, height: h, z };
  return photograph({
    field,
    albedo,
    light,
    falloff: windowLight(
      {
        centre: [cx, cy],
        size: [spanX * density * 1.5, spanY * density * 2.2],
        turn: 0.45,
        soft: 0.6 * density,
        dim,
        even: evenLight(frame, stage),
      },
      light,
    ),
    view: stage.view,
    shine: (lit, camera) => addShine(lit, field, camera, light, { gloss, rough: 0.42, strength: 3.4 }),
    focus: { depth: stage.distance * 0.99, strength: 0.1 * zoom },
    film: { exposure: exposure * 1.04, vignette: 0.05 },
    width: frame.width,
    height: frame.height,
    timing,
  });
}
