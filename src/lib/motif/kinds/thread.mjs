/** Thread: taut cotton threads. Straight lines form a curved surface in the air and leave soft shadows on the wall. */
import { createCamera } from '../camera.mjs';
import { blendRgb, contrastRatio, lchToRgb, luminance, rgbToLch } from '../color.mjs';
import { evenLight, setStage, settle } from '../frame.mjs';
import { createRandom } from '../random.mjs';
import { smoothstep } from '../shapes.mjs';
import { finish, mood, shadowTip, studioWindow, windowLight } from '../stage.mjs';
import { clouds, pores } from '../textures.mjs';

export const threadVariants = ['waist', 'hoop'];

/** @param {import('../index.mjs').Scene} scene */
export function thread({ seed, palette, frame, light: brightness, timing, variant }) {
  const random = createRandom(seed + ':thread');
  const start = timing ? performance.now() : 0;
  const { spanX, spanY, density, zoom, width, height } = frame;
  const form = variant ?? random.pick(threadVariants);
  const { base, shade, signal } = palette;
  const wide = spanX * zoom;
  const tall = spanY * zoom;
  const quiet = frame.calm !== 'none';
  const stage = setStage(frame, {
    target: zoom > 1 ? [quiet ? 0.2 * wide : 0.03, 0, 0.1] : [0, 0, 0],
    angle: 0.34,
    yaw: 0.1,
    pitch: 0.05,
    low: 0,
    high: 0.02,
  });
  const light = studioWindow({ elevation: 0.78, spread: 0.075, share: 0.72, azimuth: -2.5, mirrored: frame.mirrored });
  const { threads, rings, outline } =
    form === 'waist' ? waist(random, wide, tall, quiet) : hoop(random, wide, tall, (0.5 - frame.edge) * wide);
  const shadow = shadowTip(light);
  const [clear] = settle(frame, stage, [0, 0], ([x]) =>
    outline.flatMap(([px, py, pz]) => [[px + x, py, pz], shadow([px + x, py, pz])]),
  );
  for (const { from, to } of threads) {
    from[0] += clear;
    to[0] += clear;
  }
  for (const ring of rings) ring.x += clear;
  // White yarn takes the tint of the wall, otherwise it looks violet next to a warm background.
  const white = palette.dark ? blendRgb(base, [1, 1, 1], 0.35) : base.map(value => Math.min(0.97, value * 1.09));
  const cotton = [white, blendRgb(base, shade, 0.5)];
  // A thin line needs more contrast than a surface: a pale accent is dyed deeper.
  const faint = Math.max(0, 1.9 - contrastRatio(luminance(base), luminance(signal)));
  const accent = rgbToLch(signal);
  const own = lchToRgb({
    ...accent,
    l: accent.l - faint * 0.17 * (palette.dark ? -1 : 1),
    c: accent.c * (1 + faint * 0.5),
  });

  const shadows = shadowMaps(threads, rings, stage, density, light);
  // The wall behind.
  const { exposure, dim } = mood(brightness);
  const camera = createCamera(stage.view);
  const { eye, forward, right, up, halfWidth, halfHeight } = camera;
  const [cx, cy] = stage.place([-0.17 * spanX, 0, 0]);
  const pattern = windowLight(
    {
      centre: [cx, cy],
      size: [spanX * density * 1.42, spanY * density * 1.5],
      turn: 0.42,
      soft: 0.46 * density,
      dim,
      even: evenLight(frame, stage),
    },
    light,
  );
  const plaster = pores();
  const cloud = clouds();
  const colour = new Float32Array(width * height * 3);
  const depth = new Float32Array(width * height).fill(stage.distance);
  const key = light.keyColour.map(value => value * light.key * Math.sin(light.elevation));
  const around = light.windowColour.map((value, index) => ((value + light.roomColour[index]) / 2) * light.fill);
  for (let y = 0, index = 0; y < height; y++) {
    const sy = (1 - ((y + 0.5) / height) * 2) * halfHeight;
    for (let x = 0; x < width; x++, index += 3) {
      const sx = (((x + 0.5) / width) * 2 - 1) * halfWidth;
      const dz = forward[2] + right[2] * sx + up[2] * sy;
      const t = -eye[2] / dz;
      const px = eye[0] + (forward[0] + right[0] * sx + up[0] * sy) * t;
      const py = eye[1] + (forward[1] + right[1] * sx + up[1] * sy) * t;
      const dense = shadows.read(px, py, 0);
      const lit = Math.exp(-dense * 1.15) * pattern(px, py, 0);
      const open = 0.72 + 0.28 * Math.exp(-dense);
      const u = px & 255;
      const v = py & 255;
      const relief = plaster[(v << 8) + u] - plaster[(((v + 1) & 255) << 8) + ((u + 1) & 255)];
      const surface = 1 - relief * 0.014 + cloud[(((py * 3) >> 4) & 255) * 256 + (((px * 3) >> 4) & 255)] * 0.01;
      colour[index] = base[0] * surface * (lit * key[0] + open * around[0]);
      colour[index + 1] = base[1] * surface * (lit * key[1] + open * around[1]);
      colour[index + 2] = base[2] * surface * (lit * key[2] + open * around[2]);
    }
  }

  // The threads, cut into short pieces and drawn from the wall towards the camera.
  const project = point => {
    const [px, py, pz] = stage.place(point);
    const rx = px - eye[0];
    const ry = py - eye[1];
    const rz = pz - eye[2];
    const far = rx * forward[0] + ry * forward[1] + rz * forward[2];
    return [
      (((rx * right[0] + ry * right[1] + rz * right[2]) / far / halfWidth) * 0.5 + 0.5) * width,
      (0.5 - ((rx * up[0] + ry * up[1] + rz * up[2]) / far / halfHeight) * 0.5) * height,
      far,
    ];
  };
  const towards = [
    Math.cos(light.elevation) * Math.cos(light.azimuth),
    Math.cos(light.elevation) * Math.sin(light.azimuth),
    Math.sin(light.elevation),
  ];
  const half = [towards[0] - forward[0], towards[1] - forward[1], towards[2] - forward[2]];
  const norm = Math.hypot(...half);
  const pieces = [];
  for (const { from, to, paint, tone, radius } of threads) {
    const [ax, ay, az] = project(from);
    const [bx, by, bz] = project(to);
    const direction = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
    const length = Math.hypot(...direction);
    const [dx, dy, dz] = direction.map(value => value / length);
    // Two directions across the thread: sideways in the picture and towards the camera.
    const side = [
      dy * forward[2] - dz * forward[1],
      dz * forward[0] - dx * forward[2],
      dx * forward[1] - dy * forward[0],
    ];
    const wideSide = Math.hypot(...side);
    const [sx, sy, sz] = side.map(value => value / wideSide);
    const front = [dy * sz - dz * sy, dz * sx - dx * sz, dx * sy - dy * sx];
    const facing = -(front[0] * forward[0] + front[1] * forward[1] + front[2] * forward[2]) < 0 ? -1 : 1;
    const along = (dx * half[0] + dy * half[1] + dz * half[2]) / norm;
    const screenX = sx * right[0] + sy * right[1] + sz * right[2];
    const screenY = -(sx * up[0] + sy * up[1] + sz * up[2]);
    const steep = Math.abs(by - ay) >= Math.abs(bx - ax);
    const [m0, m1, n0, n1] = steep ? [ay, by, ax, bx] : [ax, bx, ay, by];
    const slope = (n1 - n0) / (m1 - m0);
    const pigment = paint === 1 ? own : blendRgb(cotton[0], cotton[1], tone);
    const strand = {
      steep,
      m0,
      m1,
      n0,
      slope,
      lean: 1 / Math.sqrt(1 + slope * slope),
      // Which way the side vector points in the picture, seen across the thread.
      flip: (steep ? screenX : screenY) < 0 ? -1 : 1,
      a: 1 / az,
      b: 1 / bz,
      length: length * density,
      sideLight: sx * towards[0] + sy * towards[1] + sz * towards[2],
      frontLight: facing * (front[0] * towards[0] + front[1] * towards[1] + front[2] * towards[2]),
      sheen: Math.max(0, 1 - along * along) ** 26,
      pigment,
      radius,
      bold: paint === 1,
      from,
      to,
    };
    const low = Math.max(0, Math.min(m0, m1));
    const high = Math.min(steep ? height : width, Math.max(m0, m1));
    const parts = Math.max(1, Math.min(36, Math.round((high - low) / 24)));
    for (let part = 0; part < parts; part++) {
      const first = Math.ceil(low + ((high - low) * part) / parts - 0.5);
      const last = Math.ceil(low + ((high - low) * (part + 1)) / parts - 0.5);
      if (last <= first) continue;
      const t = ((first + last) / 2 - m0) / (m1 - m0);
      pieces.push({ strand, first, last, near: strand.a + (strand.b - strand.a) * t });
    }
  }
  for (const ring of rings)
    for (let part = 0; part < RING_PARTS; part++) {
      const [, , far] = project(ringPoint(ring, (part + 0.5) / RING_PARTS));
      // The ring holds the ends of its threads, so it lies on top of them.
      pieces.push({ ring, part, near: 1 / (far - ring.thick * density * 2.5) });
    }
  pieces.sort((a, b) => a.near - b.near);
  const lens = height / 2 / halfHeight;
  const focus = 1 / (stage.distance - 0.17 * density);
  const blurring = 0.052 * zoom * height;
  /** One piece of a ring: every pixel asks where on the ring it lies, so the pieces join without a seam. */
  const drawRing = (ring, part) => {
    const corners = [0, 0.5, 1].map(share => project(ringPoint(ring, (part + share) / RING_PARTS)));
    const pad = ring.thick * density * lens * 1.6 * (1 / corners[1][2]) + 4;
    const left = Math.max(0, Math.floor(Math.min(...corners.map(point => point[0])) - pad));
    const end = Math.min(width - 1, Math.ceil(Math.max(...corners.map(point => point[0])) + pad));
    const top = Math.max(0, Math.floor(Math.min(...corners.map(point => point[1])) - pad));
    const bottom = Math.min(height - 1, Math.ceil(Math.max(...corners.map(point => point[1])) + pad));
    const level = ring.high * density;
    const [mx, my] = stage.place([ring.x, ring.y, 0]);
    const thick = ring.thick * density;
    for (let y = top; y <= bottom; y++) {
      const sy = (1 - ((y + 0.5) / height) * 2) * halfHeight;
      for (let x = left; x <= end; x++) {
        const sx = (((x + 0.5) / width) * 2 - 1) * halfWidth;
        const t = (level - eye[2]) / (forward[2] + right[2] * sx + up[2] * sy);
        const px = eye[0] + (forward[0] + right[0] * sx + up[0] * sy) * t;
        const py = eye[1] + (forward[1] + right[1] * sx + up[1] * sy) * t;
        const angle = (Math.atan2(py - my, px - mx) / TURN + 1) % 1;
        if (Math.min(RING_PARTS - 1, Math.floor(angle * RING_PARTS)) !== part) continue;
        const distance = Math.hypot(px - mx, py - my) - ring.radius * density;
        const blur = Math.max(0.5, Math.abs(1 - focus * t) * blurring) * (t / lens);
        const cover = (Math.min(thick, distance + blur) - Math.max(-thick, distance - blur)) / (2 * blur);
        if (cover <= 0) continue;
        const across = Math.max(-1, Math.min(1, distance / thick));
        const front = Math.sqrt(1 - across * across);
        const [nx, ny] = [Math.cos(angle * TURN) * across, Math.sin(angle * TURN) * across];
        const facing = Math.max(0, nx * towards[0] + ny * towards[1] + front * towards[2]);
        const dense = shadows.read(px, py, level + thick);
        const direct = facing * pattern(px, py, level) * Math.exp(-dense * 1.1) * light.key;
        const glow = Math.max(0, (nx * half[0] + ny * half[1] + front * half[2]) / norm) ** 40 * direct * 0.22;
        const at = (y * width + x) * 3;
        const alpha = Math.min(1, cover);
        for (let channel = 0; channel < 3; channel++) {
          const value =
            cotton[0][channel] * (direct * light.keyColour[channel] + (0.5 + 0.4 * front) * around[channel]) + glow;
          colour[at + channel] += (value - colour[at + channel]) * alpha;
        }
      }
    }
  };
  for (const { strand, first, last, ring, part } of pieces) {
    if (ring) {
      drawRing(ring, part);
      continue;
    }
    const {
      steep,
      m0,
      m1,
      n0,
      slope,
      lean,
      flip,
      a,
      b,
      length,
      sideLight,
      frontLight,
      sheen,
      pigment,
      radius,
      from,
      to,
    } = strand;
    const other = steep ? width : height;
    for (let m = first; m < last; m++) {
      const s = (m + 0.5 - m0) / (m1 - m0);
      const near = a + (b - a) * s;
      const t = (s * b) / near;
      const middle = n0 + slope * (m + 0.5 - m0);
      const thick = radius * density * lens * near * (strand.bold ? 1.3 : 1);
      const blur = Math.max(0.5, Math.abs(1 - focus / near) * blurring);
      const reach = (thick + blur) / lean;
      const low = Math.max(0, Math.ceil(middle - reach - 0.5));
      const end = Math.min(other - 1, Math.floor(middle + reach - 0.5));
      if (end < low) continue;
      const high = (from[2] + (to[2] - from[2]) * t) * density;
      const wx = (from[0] + (to[0] - from[0]) * t - stage.left) * density;
      const wy = (from[1] + (to[1] - from[1]) * t - stage.far) * density;
      const dense = shadows.read(wx, wy, high);
      const reachLight = pattern(wx, wy, high) * Math.exp(-dense * 1.3);
      const open = 0.62 + 0.38 * Math.exp(-dense * 0.8);
      const twist = Math.sin(((t * length) / (radius * density)) * 0.9) * 0.1;
      for (let n = low; n <= end; n++) {
        const d = (n + 0.5 - middle) * lean;
        const cover = (Math.min(thick, d + blur) - Math.max(-thick, d - blur)) / (2 * blur);
        if (cover <= 0) continue;
        const across = Math.max(-1, Math.min(1, (d * flip) / (thick + blur * 0.6)));
        const front = Math.sqrt(1 - across * across);
        const diffuse = Math.max(0, across * sideLight + front * frontLight + 0.12) / 1.12;
        const direct = (diffuse * (1 + twist * across) + sheen * front * 0.5) * reachLight;
        const room = (0.6 + 0.3 * front) * open;
        const at = (steep ? m * width + n : n * width + m) * 3;
        const strong = light.key * direct;
        const alpha = cover > 1 ? 1 : cover;
        for (let channel = 0; channel < 3; channel++) {
          const value =
            pigment[channel] * (strong * light.keyColour[channel] + room * around[channel]) +
            sheen * front * reachLight * 0.05;
          colour[at + channel] += (value - colour[at + channel]) * alpha;
        }
      }
    }
  }
  if (timing) timing.camera = Math.round(performance.now() - start);
  return finish({ colour, depth, width, height, film: { exposure, vignette: 0.05 }, timing });
}

/**
 * Shadows at several heights above the wall: every thread leaves a line that widens with its distance from the surface
 * it falls on. The lowest map lies on the wall, the others are for the threads themselves.
 */
function shadowMaps(threads, rings, stage, density, light) {
  const coarse = Math.max(1, Math.round(density / 500));
  const scale = density / coarse;
  const w = Math.ceil(stage.w / coarse) + 1;
  const h = Math.ceil(stage.h / coarse) + 1;
  const slant = Math.cos(light.elevation) / Math.sin(light.elevation);
  const shiftX = -Math.cos(light.azimuth) * slant;
  const shiftY = -Math.sin(light.azimuth) * slant;
  const lines = [...threads];
  for (const ring of rings)
    for (let part = 0; part < 120; part++)
      lines.push({ from: ringPoint(ring, part / 120), to: ringPoint(ring, (part + 1) / 120), radius: ring.thick });
  const highest = lines.reduce((most, { from, to }) => Math.max(most, from[2], to[2]), 0);
  const layers = 5;
  const gap = highest / layers;
  const maps = Array.from({ length: layers }, () => new Float32Array(w * h));
  maps.forEach((map, layer) => {
    const level = layer * gap;
    for (const { from, to, radius } of lines) {
      if (Math.max(from[2], to[2]) <= level) continue;
      const ax = (from[0] + (from[2] - level) * shiftX - stage.left) * scale;
      const ay = (from[1] + (from[2] - level) * shiftY - stage.far) * scale;
      const bx = (to[0] + (to[2] - level) * shiftX - stage.left) * scale;
      const by = (to[1] + (to[2] - level) * shiftY - stage.far) * scale;
      const steep = Math.abs(by - ay) >= Math.abs(bx - ax);
      const [m0, m1, n0, n1] = steep ? [ay, by, ax, bx] : [ax, bx, ay, by];
      const other = steep ? w : h;
      const length = Math.hypot(bx - ax, by - ay);
      const [alongM, alongN] = [(m1 - m0) / length, (n1 - n0) / length];
      const slope = (n1 - n0) / (m1 - m0);
      const lean = Math.abs(alongM);
      const widest = (radius * 0.6 + (Math.max(from[2], to[2]) - level) * light.spread * 0.62) * scale * 1.6;
      const first = Math.max(0, Math.ceil(Math.min(m0, m1) - widest));
      const last = Math.min((steep ? h : w) - 1, Math.floor(Math.max(m0, m1) + widest));
      for (let m = first; m <= last; m++) {
        const share = Math.max(0, Math.min(1, (m - m0) / (m1 - m0)));
        const above = from[2] + (to[2] - from[2]) * share - level;
        // A thread does not shade itself.
        const depth = layer ? Math.min(1, above / 0.014 - 0.35) : 1;
        if (depth <= 0) continue;
        const sigma = Math.max(0.6, (radius * 0.6 + above * light.spread * 0.62) * scale);
        const peak = (depth * 2 * radius * scale) / (sigma * 2.5066);
        const middle = n0 + slope * (m - m0);
        const reach = (sigma * 2.6) / lean;
        const end = Math.min(other - 1, Math.floor(middle + reach));
        const soft = sigma * 1.6;
        for (let n = Math.max(0, Math.ceil(middle - reach)); n <= end; n++) {
          const d = ((n - middle) * lean) / sigma;
          // Both ends fade out by the same curve, so that the pieces of a ring add up without a seam.
          const way = (m - m0) * alongM + (n - n0) * alongN;
          const ends = smoothstep(-soft, soft, way) - smoothstep(-soft, soft, way - length);
          if (ends > 0) map[steep ? m * w + n : n * w + m] += peak * ends * Math.exp(-0.5 * d * d);
        }
      }
    }
  });
  const flat = (map, at, wx, wy) => {
    const top = map[at] + (map[at + 1] - map[at]) * wx;
    return top + (map[at + w] + (map[at + w + 1] - map[at + w]) * wx - top) * wy;
  };
  return {
    /** Density of the shadow at a place (texels) and a height (texels) above the wall. */
    read(x, y, z) {
      const gx = Math.max(0, Math.min(w - 1.001, x / coarse));
      const gy = Math.max(0, Math.min(h - 1.001, y / coarse));
      const at = (gy | 0) * w + (gx | 0);
      const wx = gx - (gx | 0);
      const wy = gy - (gy | 0);
      const level = z / density / gap;
      if (level >= layers) return 0;
      const lower = level | 0;
      const own = flat(maps[lower], at, wx, wy);
      if (level === lower) return own;
      // Nothing hangs above the highest layer.
      const next = lower === layers - 1 ? 0 : flat(maps[lower + 1], at, wx, wy);
      return own + (next - own) * (level - lower);
    },
  };
}

const THREAD = 0.00165;
const TURN = Math.PI * 2;
const RING_PARTS = 90;
/** Place on a ring; `share` runs once around it. */
const ringPoint = ({ x, y, radius, high }, share) => [
  x + Math.cos(share * TURN) * radius,
  y + Math.sin(share * TURN) * radius,
  high,
];

/** Threads around an upright, narrow-waisted body. */
function waist(random, wide, tall, quiet) {
  const count = 150;
  const x = quiet ? 0.215 * wide : 0.02;
  const end = tall / 2 + 0.16;
  const spread = random.range(0.34, 0.39);
  const deep = 0.12;
  const middle = 0.17;
  const twist = random.range(2.25, 2.55) * random.sign();
  const lean = random.range(0.05, 0.12) * random.sign();
  const accent = random.range(0, 1);
  const threads = Array.from({ length: count }, (_, index) => {
    const share = index / count;
    const angle = share * TURN;
    return {
      from: [x - lean + Math.cos(angle) * spread, -end, middle + Math.sin(angle) * deep],
      to: [x + lean + Math.cos(angle + twist) * spread, end, middle + Math.sin(angle + twist) * deep],
      paint: (share - accent + 1) % 1 < 0.12 ? 1 : 0,
      tone: random.next(),
      radius: THREAD,
    };
  });
  // The bundle is widest at both ends and thin in between.
  const outline = threads.flatMap(({ from, to }) =>
    [0.04, 0.1, 0.2, 0.35, 0.65, 0.8, 0.9, 0.96].map(share =>
      from.map((value, axis) => value + (to[axis] - value) * share),
    ),
  );
  return { threads, rings: [], outline };
}

/** Chords in two hoops: every thread passes the middle at the same distance, so a round opening stays free. */
function hoop(random, wide, tall, free) {
  const x = free < Infinity ? 0.24 * wide : 0.03;
  const y = random.range(-0.04, 0.04);
  // It touches the edges of the picture, unless the text beside it needs the room.
  const radius = Math.min(Math.max(0.5, tall / 2 + 0.02), free * 0.75);
  // The coloured threads touch the opening on the side that faces the light.
  const accent = random.range(2.7, 4.3);
  const rings = [
    { x, y, radius, high: 0.045, thick: 0.008, reach: random.range(2.35, 2.5), count: 96 },
    { x, y, radius, high: 0.125, thick: 0.0085, reach: random.range(1.85, 2.05), count: 112 },
  ];
  const threads = rings.flatMap((ring, layer) =>
    Array.from({ length: ring.count }, (_, index) => {
      const share = index / ring.count;
      const touch = (((share * TURN + ring.reach / 2 - accent) / TURN + 1.5) % 1) - 0.5;
      return {
        from: ringPoint(ring, share),
        to: ringPoint(ring, share + ring.reach / TURN),
        paint: layer && Math.abs(touch) < 0.062 ? 1 : 0,
        tone: random.next(),
        radius: THREAD,
      };
    }),
  );
  const outline = rings.flatMap(ring =>
    Array.from({ length: 24 }, (_, index) => ringPoint({ ...ring, radius: radius + ring.thick }, index / 24)),
  );
  return { threads, rings, outline };
}
