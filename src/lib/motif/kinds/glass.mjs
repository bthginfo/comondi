/** Glass: heavy cast bodies on ruled paper. The light goes through them and lies behind them in their colour. */
import { createCamera } from '../camera.mjs';
import { blendRgb } from '../color.mjs';
import { evenLight, quietEdge, setStage, settle } from '../frame.mjs';
import { createOptics } from '../optics.mjs';
import { createRandom } from '../random.mjs';
import { clamp, smoothstep } from '../shapes.mjs';
import { finish, mood, shadowTip, studioWindow, windowLight } from '../stage.mjs';
import { clouds, cotton } from '../textures.mjs';
import { randomWaves } from '../waves.mjs';

export const glassVariants = ['duo', 'trio', 'cube'];

/** Outermost points of a body, seen from the centre of the group. */
function outline({ form, at, a, b = a, high, turn = 0 }) {
  const cosine = Math.cos(turn);
  const sine = Math.sin(turn);
  const corners =
    form === 'bar'
      ? [
          [-a, -b],
          [a, -b],
          [a, b],
          [-a, b],
        ]
      : Array.from({ length: 13 }, (_, index) => {
          const angle = (index / 12) * Math.PI * (form === 'arch' ? 1 : 2);
          return [Math.cos(angle) * a, -Math.sin(angle) * a];
        });
  return corners.map(([x, y]) => [at[0] + x * cosine - y * sine, at[1] + x * sine + y * cosine, high]);
}

/** @param {import('../index.mjs').Scene} scene */
export function glass({ seed, palette, frame, light: brightness, timing, variant }) {
  const random = createRandom(seed + ':glass');
  const start = timing ? performance.now() : 0;
  const { spanX, spanY, density, zoom, width, height } = frame;
  const form = variant ?? random.pick(glassVariants);
  const { base, deep, signal } = palette;
  const middle = [frame.centre[0] * zoom, frame.centre[1] * zoom * 1.15];
  const stage = setStage(frame, {
    target: zoom > 1 ? [middle[0], middle[1], 0.05] : [0, 0, 0],
    angle: 0.3,
    yaw: -0.1,
    pitch: 0.58,
    low: 0,
    high: 0.24,
    margin: 0.02,
  });
  const { w, h } = stage;
  // Light loses exactly as much on its way through a body that paper behind it appears in the wanted colour.
  const tint = (colour, way) => colour.map(value => -Math.log(clamp(value, 0.012, 0.985)) / (way * density));
  const smoke = blendRgb(base, deep, 0.42);
  const clear = palette.dark
    ? [0.86, 0.92, 0.91]
    : blendRgb(base, deep, 0.1).map((value, index) => Math.min(0.96, value + [0, 0.05, 0.04][index]));
  const sway = random.range(-0.03, 0.03);
  const plans = {
    duo: [
      { form: 'disc', at: [-0.08, 0.07 + sway], a: 0.25, high: 0.15, colour: signal, way: 0.34 },
      {
        form: 'bar',
        at: [0.25, -0.2 + sway],
        a: 0.115,
        b: 0.115,
        round: 0.008,
        high: 0.22,
        turn: 0.5 + sway * 5,
        colour: clear,
        way: 0.5,
      },
    ],
    trio: [
      {
        form: 'arch',
        at: [-0.06, 0.12 + sway],
        a: 0.29,
        high: 0.15,
        turn: -0.42 + sway * 4,
        colour: signal,
        way: 0.34,
      },
      { form: 'disc', at: [0.25, 0.17], a: 0.115, high: 0.2, colour: clear, way: 0.5 },
      {
        form: 'bar',
        at: [0.17, -0.28 + sway],
        a: 0.26,
        b: 0.055,
        round: 0.055,
        high: 0.12,
        turn: 0.42,
        colour: smoke,
        way: 0.42,
      },
    ],
    cube: [
      {
        form: 'bar',
        at: [-0.03, 0.03 + sway],
        a: 0.185,
        b: 0.185,
        round: 0.01,
        high: 0.3,
        turn: 0.56 + sway * 5,
        colour: signal,
        way: 0.5,
      },
      { form: 'disc', at: [0.3, -0.24 + sway], a: 0.1, high: 0.1, colour: clear, way: 0.5 },
    ],
  };
  const light = studioWindow({ elevation: 0.62, spread: 0.1, share: 0.74 });
  const shadow = shadowTip(light);
  const [mx, my] = settle(frame, stage, middle, ([x, y]) =>
    plans[form].flatMap(body =>
      outline(body).flatMap(([px, py, pz]) => {
        const tip = [x + px, y + py, pz];
        return [[tip[0], tip[1], 0], tip, shadow(tip)];
      }),
    ),
  );
  const optics = createOptics(
    plans[form].map(({ at, a, b, round, high, turn = 0, colour, way, form: shape }) => {
      const [x, y] = stage.place([mx + at[0], my + at[1], 0]);
      const cast = randomWaves(random, { count: 3, length: 0.42 * density, spread: 1.7, size: 0.0016 * density });
      return {
        form: /** @type {'disc' | 'bar' | 'arch'} */ (shape),
        x,
        y,
        turn,
        a: a * density,
        b: b && b * density,
        round: round && round * density,
        high: high * density,
        edge: 0.015 * density,
        absorb: tint(colour, way),
        opal: palette.dark ? colour.map(value => value * (colour === signal ? 0.62 : 0.07)) : [0, 0, 0],
        cast,
      };
    }),
  );
  const { exposure, dim } = mood(brightness);
  const [cx, cy] = stage.place([-0.05 * spanX, 0, 0]);
  const pattern = windowLight(
    {
      centre: [cx, cy],
      size: [spanX * density * 1.4, spanY * density * 1.7],
      turn: 0.4,
      soft: 0.5 * density,
      dim,
      even: evenLight(frame, stage),
    },
    light,
  );
  // The preview gets by with fewer rays and a coarser grid.
  const flux = gatherLight(
    optics,
    light,
    w,
    h,
    frame.draft ? density / 85 : Math.max(1, density / 380),
    frame.draft ? 8 : 20,
  );
  if (timing) timing.light = Math.round(performance.now() - start);

  // The paper: fine ruled lines that fade out towards the calm side.
  const felt = cotton();
  const cloud = clouds();
  const ink = blendRgb(base, deep, 0.72);
  const angle = random.range(0.2, 0.42) * random.sign();
  const [lx, ly] = [Math.sin(angle), Math.cos(angle)];
  const gap = 0.036 * density;
  const line = Math.max(0.7, 0.0017 * density);
  const quiet = quietEdge(frame, 0.3);
  const [kr, kg, kb] = light.keyColour.map(value => value * light.key * Math.sin(light.elevation));
  const [ar, ag, ab] = light.windowColour.map((value, index) => ((value + light.roomColour[index]) / 2) * light.fill);
  const paper = (x, y, out) => {
    const px = x < 0 ? 0 : x > w - 1.001 ? w - 1.001 : x;
    const py = y < 0 ? 0 : y > h - 1.001 ? h - 1.001 : y;
    const at = ((py & 511) << 9) + (px & 511);
    const relief =
      felt[at] - felt[((py & 511) << 9) + ((px + 1) & 511)] + (felt[at] - felt[(((py + 1) & 511) << 9) + (px & 511)]);
    const surface = 1 - relief * 0.035 + cloud[(((py * 4) >> 5) & 255) * 256 + (((px * 4) >> 5) & 255)] * 0.008;
    const across = x * lx + y * ly;
    const distance = Math.abs(across - Math.round(across / gap) * gap);
    const reach = quiet((x / density + stage.left) / zoom, (y / density + stage.far) / zoom);
    const ruled = reach * clamp(line - distance + 0.5, 0, 1) * 0.66;
    const key = pattern(px, py, 0);
    flux.read(px, py);
    const { sample } = flux;
    out[0] = (base[0] + (ink[0] - base[0]) * ruled) * surface * (sample[0] * key * kr + sample[3] * ar);
    out[1] = (base[1] + (ink[1] - base[1]) * ruled) * surface * (sample[1] * key * kg + sample[4] * ag);
    out[2] = (base[2] + (ink[2] - base[2]) * ruled) * surface * (sample[2] * key * kb + sample[5] * ab);
  };

  // The room: a tall window with a cross in it, a bright ceiling and dark walls.
  const view = [
    Math.cos(light.elevation) * Math.cos(light.azimuth),
    Math.cos(light.elevation) * Math.sin(light.azimuth),
    Math.sin(light.elevation),
  ];
  const right = [-Math.sin(light.azimuth), Math.cos(light.azimuth), 0];
  const up = [
    view[1] * right[2] - view[2] * right[1],
    view[2] * right[0] - view[0] * right[2],
    view[0] * right[1] - view[1] * right[0],
  ];
  const room = (dx, dy, dz, out, bright) => {
    const towards = dx * view[0] + dy * view[1] + dz * view[2];
    let glow = 0;
    if (towards > 0.2) {
      const a = Math.abs((dx * right[0] + dy * right[1]) / towards);
      const b = (dx * up[0] + dy * up[1] + dz * up[2]) / towards;
      const pane = smoothstep(0.36, 0.33, a) * smoothstep(0.56, 0.53, Math.abs(b));
      glow = bright * pane * smoothstep(0.012, 0.03, a) * smoothstep(0.012, 0.03, Math.abs(b - 0.08));
    }
    const around = light.fill * (0.45 + 1.1 * Math.max(0, dz)) * (0.75 + 0.6 * Math.max(0, towards));
    out[0] = glow * light.keyColour[0] + around * light.windowColour[0];
    out[1] = glow * light.keyColour[1] + around * light.windowColour[1];
    out[2] = glow * light.keyColour[2] + around * light.windowColour[2];
  };

  const behind = new Float64Array(3);
  const mirrored = new Float64Array(3);
  /** Colour in one direction, without looking into another body. The window is softer when it is seen through glass. */
  const plain = (x, y, z, dx, dy, dz, out, bright) => {
    if (dz < -1e-6) paper(x - (dx * z) / dz, y - (dy * z) / dz, out);
    else room(dx, dy, dz, out, bright);
  };
  /** Colour along a ray; bodies seen through another body are followed as well. */
  const see = (x, y, z, dx, dy, dz, level, out) => {
    const ground = dz < -1e-6 ? -z / dz : 1e9;
    if (level > 5 || !optics.enter(x, y, z, dx, dy, dz, ground)) {
      plain(x, y, z, dx, dy, dz, out, 4);
      return level ? 0 : ground;
    }
    const { body, t, x: ex, y: ey, z: ez, reflected, rx, ry, rz, dx: ix, dy: iy, dz: iz } = optics.entry;
    const landed = optics.follow(body, ex, ey, ez, ix, iy, iz);
    const { exit } = optics;
    const { length } = exit;
    const share = exit.share * (1 - reflected);
    if (landed) paper(exit.x, exit.y, out);
    else see(exit.x, exit.y, exit.z, exit.dx, exit.dy, exit.dz, level + 1, out);
    const [a, b, c] = body.absorb;
    // Clear glass vanishes on dark paper; there it is slightly opal and glows in its own colour.
    const { sample } = flux;
    const inside = landed ? 0.45 + 0.55 * Math.min(1.5, Math.max(sample[0], sample[1], sample[2])) : 0.75;
    const cloudy = inside * (1 - Math.exp((-3.2 * length) / density));
    const [oa, ob, oc] = body.opal;
    out[0] = share * (out[0] * Math.exp(-a * length) + oa * cloudy);
    out[1] = share * (out[1] * Math.exp(-b * length) + ob * cloudy);
    out[2] = share * (out[2] * Math.exp(-c * length) + oc * cloudy);
    if (level < 2) {
      plain(ex, ey, ez, rx, ry, rz, mirrored, 16);
      out[0] += mirrored[0] * reflected;
      out[1] += mirrored[1] * reflected;
      out[2] += mirrored[2] * reflected;
    }
    return -t;
  };

  const camera = createCamera(stage.view);
  const { eye, forward, right: across, up: above, halfWidth, halfHeight } = camera;
  const colour = new Float32Array(width * height * 3);
  const depth = new Float32Array(width * height);
  const solid = new Uint8Array(width * height);
  const shoot = (px, py) => {
    const sx = ((px / width) * 2 - 1) * halfWidth;
    const sy = (1 - (py / height) * 2) * halfHeight;
    let dx = forward[0] + across[0] * sx + above[0] * sy;
    let dy = forward[1] + across[1] * sx + above[1] * sy;
    let dz = forward[2] + across[2] * sx + above[2] * sy;
    const length = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
    dx *= length;
    dy *= length;
    dz *= length;
    return see(eye[0], eye[1], eye[2], dx, dy, dz, 0, behind) * length;
  };
  for (let y = 0, index = 0; y < height; y++)
    for (let x = 0; x < width; x++, index++) {
      const t = shoot(x + 0.5, y + 0.5);
      depth[index] = Math.abs(t);
      if (t < 0) solid[index] = 1;
      colour[index * 3] = behind[0];
      colour[index * 3 + 1] = behind[1];
      colour[index * 3 + 2] = behind[2];
    }
  // Glass and its outline are full of fine detail: four more rays each, two in the preview.
  const offsets = frame.draft ? [0.25, 0.25, 0.75, 0.75] : [0.125, 0.375, 0.625, 0.125, 0.875, 0.625, 0.375, 0.875];
  const rays = offsets.length / 2;
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const index = y * width + x;
      const own = solid[index];
      if (!own && !solid[index - 1] && !solid[index + 1] && !solid[index - width] && !solid[index + width]) continue;
      let [r, g, b] = [0, 0, 0];
      for (let ray = 0; ray < offsets.length; ray += 2) {
        shoot(x + offsets[ray], y + offsets[ray + 1]);
        // A single glint must not outshine its pixel.
        r += Math.min(behind[0], 4);
        g += Math.min(behind[1], 4);
        b += Math.min(behind[2], 4);
      }
      colour[index * 3] = r / rays;
      colour[index * 3 + 1] = g / rays;
      colour[index * 3 + 2] = b / rays;
    }
  if (timing) timing.camera = Math.round(performance.now() - start) - timing.light;
  return finish({
    colour,
    depth,
    width,
    height,
    focus: { depth: stage.distance * 0.97, strength: 0.06 * zoom },
    film: { exposure, vignette: 0.05 },
    timing,
  });
}

/**
 * Direct light on the paper, with everything the bodies do to it: rays from every part of the window are sent down on a
 * regular grid, bent and tinted on their way through the glass and collected where they land.
 */
function gatherLight(optics, light, width, height, coarse, samples) {
  const w = Math.ceil(width / coarse) + 1;
  const h = Math.ceil(height / coarse) + 1;
  const flux = new Float32Array(w * h * 6);
  const { entry, exit, bodies } = optics;
  const highest = Math.max(...bodies.map(body => body.high)) + 1;
  const reach = highest / Math.tan(light.elevation - light.spread);
  const throwX = -Math.cos(light.azimuth) * reach;
  const throwY = -Math.sin(light.azimuth) * reach;
  // Only rays near the shadow of a body need to be followed; everywhere else the light arrives untouched.
  const busy = new Uint8Array(w * h);
  for (const body of bodies)
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const px = x * coarse - body.x;
        const py = y * coarse - body.y;
        const along = Math.max(0, Math.min(1, (px * throwX + py * throwY) / (reach * reach)));
        const dx = px - along * throwX;
        const dy = py - along * throwY;
        const wide = body.reach + 4 * coarse + along * reach * light.spread * 1.3;
        if (dx * dx + dy * dy < wide * wide) busy[y * w + x] = 1;
      }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = y * w + x;
      if (!busy[at]) flux[at * 6] = flux[at * 6 + 1] = flux[at * 6 + 2] = 1;
    }
  for (let sample = 0; sample < samples; sample++) {
    const radius = Math.sqrt((sample + 0.5) / samples) * light.spread;
    const turn = sample * 2.399963;
    const azimuth = light.azimuth + (radius * Math.cos(turn)) / Math.cos(light.elevation);
    const elevation = light.elevation + radius * Math.sin(turn);
    const dx = -Math.cos(elevation) * Math.cos(azimuth);
    const dy = -Math.cos(elevation) * Math.sin(azimuth);
    const dz = -Math.sin(elevation);
    const shiftX = (sample * 0.7549) % 1;
    const shiftY = (sample * 0.5698) % 1;
    const back = highest / dz;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const own = y * w + x;
        // Rays from the neighbours complete the border of the region.
        if (!busy[own] && !(busy[own + 1] || busy[own - 1] || busy[own + w] || busy[own - w] || busy[own + w + 1]))
          continue;
        let lx = (x + shiftX - 0.5) * coarse;
        let ly = (y + shiftY - 0.5) * coarse;
        let [red, green, blue] = [1, 1, 1];
        let [ox, oy, oz, rx, ry, rz] = [lx + dx * back, ly + dy * back, highest, dx, dy, dz];
        let lost = false;
        let passed = 0;
        for (; passed < 6 && optics.enter(ox, oy, oz, rx, ry, rz, passed ? -oz / rz : 1e9); passed++) {
          const { body } = entry;
          const share = 1 - entry.reflected;
          const landed = optics.follow(body, entry.x, entry.y, entry.z, entry.dx, entry.dy, entry.dz);
          const left = share * exit.share;
          red *= left * Math.exp(-body.absorb[0] * exit.length);
          green *= left * Math.exp(-body.absorb[1] * exit.length);
          blue *= left * Math.exp(-body.absorb[2] * exit.length);
          if (!landed && exit.dz > -0.05) {
            lost = true;
            break;
          }
          lx = landed ? exit.x : exit.x - (exit.dx * exit.z) / exit.dz;
          ly = landed ? exit.y : exit.y - (exit.dy * exit.z) / exit.dz;
          if (landed) {
            passed++;
            break;
          }
          [ox, oy, oz, rx, ry, rz] = [exit.x, exit.y, exit.z, exit.dx, exit.dy, exit.dz];
        }
        if (lost) continue;
        const gx = lx / coarse;
        const gy = ly / coarse;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        if (x0 < 0 || y0 < 0 || x0 >= w - 1 || y0 >= h - 1) continue;
        const wx = gx - x0;
        const wy = gy - y0;
        for (let corner = 0; corner < 4; corner++) {
          const cell = (y0 + (corner >> 1)) * w + x0 + (corner & 1);
          if (!passed && !busy[cell]) continue;
          const weight = ((corner & 1 ? wx : 1 - wx) * (corner & 2 ? wy : 1 - wy)) / samples;
          const at = cell * 6;
          flux[at] += red * weight;
          flux[at + 1] += green * weight;
          flux[at + 2] += blue * weight;
        }
      }
  }
  // Room light: dimmed next to a body, tinted under it.
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const at = (y * w + x) * 6 + 3;
      flux[at] = flux[at + 1] = flux[at + 2] = 1;
      for (const body of optics.bodies) {
        const wx = x * coarse - body.x;
        const wy = y * coarse - body.y;
        const distance = outside(body, wx * body.c + wy * body.s, wy * body.c - wx * body.s) / body.high;
        if (distance > 2.5) continue;
        for (let channel = 0; channel < 3; channel++) {
          const through = 0.25 + 0.65 * Math.exp(-body.absorb[channel] * body.high * 1.25);
          const near = 1 - (1 - through) * 0.62 * Math.exp(-Math.max(0, distance) * 2.6);
          flux[at + channel] *= distance < 0 ? through : near;
        }
      }
    }
  const sample = new Float64Array(6);
  return {
    sample,
    read(x, y) {
      const gx = x / coarse;
      const gy = y / coarse;
      const x0 = gx | 0;
      const y0 = gy | 0;
      const wx = gx - x0;
      const wy = gy - y0;
      const at = (y0 * w + x0) * 6;
      const under = at + w * 6;
      for (let channel = 0; channel < 6; channel++) {
        const top = flux[at + channel] + (flux[at + 6 + channel] - flux[at + channel]) * wx;
        const bottom = flux[under + channel] + (flux[under + 6 + channel] - flux[under + channel]) * wx;
        sample[channel] = top + (bottom - top) * wy;
      }
    },
  };
}

/** Distance to the outline of a body, negative inside. */
function outside(body, x, y) {
  if (body.form === 'bar') {
    const qx = Math.abs(x) - (body.a - body.round);
    const qy = Math.abs(y) - (body.b - body.round);
    return Math.hypot(Math.max(0, qx), Math.max(0, qy)) + Math.min(0, Math.max(qx, qy)) - body.round;
  }
  const round = Math.hypot(x, y) - body.a;
  return body.form === 'arch' ? Math.max(round, y) : round;
}
