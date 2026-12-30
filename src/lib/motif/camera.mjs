/**
 * Perspective view of a height field. Coordinates are texels of the field: x to the right, y towards the viewer, z up.
 */

/** @typedef {import('./light.mjs').Field} Field */
/** @typedef {{ eye: number[], forward: number[], right: number[], up: number[], halfWidth: number, halfHeight: number }} Camera */

const minus = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => {
  const length = Math.hypot(v[0], v[1], v[2]);
  return [v[0] / length, v[1] / length, v[2] / length];
};

/**
 * @param {{ eye: number[], target: number[], angle: number, aspect: number, roll?: number }} options
 *   `angle` is the vertical field of view in radians, `roll` turns the picture clockwise
 * @returns {Camera}
 */
export function createCamera({ eye, target, angle, aspect, roll = 0 }) {
  const forward = unit(minus(target, eye));
  // The far side of the field is up in the picture, for a table as well as for a wall.
  const along = -forward[1];
  let up = unit([-along * forward[0], -1 - along * forward[1], -along * forward[2]]);
  let right = cross(up, forward);
  if (roll) {
    const cosine = Math.cos(roll);
    const sine = Math.sin(roll);
    const turned = right.map((value, index) => value * cosine + up[index] * sine);
    up = up.map((value, index) => value * cosine - right[index] * sine);
    right = turned;
  }
  const halfHeight = Math.tan(angle / 2);
  return { eye, forward, right, up, halfWidth: halfHeight * aspect, halfHeight };
}

const BLOCK = 8;

/** Highest point of each block of texels (with one texel of overlap), to skip empty space quickly. @param {Field} field */
export function blockPeaks({ width, height, z }) {
  const columns = Math.ceil(width / BLOCK);
  const rows = Math.ceil(height / BLOCK);
  const peaks = new Float32Array(columns * rows);
  let low = Infinity;
  let high = -Infinity;
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      let peak = -Infinity;
      const yEnd = Math.min(height - 1, (row + 1) * BLOCK);
      const xEnd = Math.min(width - 1, (column + 1) * BLOCK);
      for (let y = row * BLOCK; y <= yEnd; y++)
        for (let x = column * BLOCK; x <= xEnd; x++) {
          const value = z[y * width + x];
          if (value > peak) peak = value;
          if (value < low) low = value;
        }
      peaks[row * columns + column] = peak;
      if (peak > high) high = peak;
    }
  return { columns, rows, peaks, low, high };
}

/**
 * Prepares rays into a field. The returned function writes field column, field row and depth of the first surface that
 * the ray through image point (px, py) meets, followed by the direction of the ray; px and py range from -1 to 1.
 * @param {Field} field @param {Camera} camera
 */
export function createTracer(field, camera) {
  const { width, height, z } = field;
  const { columns, peaks, low, high } = blockPeaks(field);
  const [ex, ey, ez] = camera.eye;
  const [fx, fy, fz] = camera.forward;
  const [rx, ry, rz] = camera.right;
  const [vx, vy, vz] = camera.up;
  const maxX = width - 1.001;
  const maxY = height - 1.001;
  const hit = new Float64Array(6);

  const surface = (x, y) => {
    const cx = x < 0 ? 0 : x > maxX ? maxX : x;
    const cy = y < 0 ? 0 : y > maxY ? maxY : y;
    const x0 = cx | 0;
    const y0 = cy | 0;
    const wx = cx - x0;
    const wy = cy - y0;
    const at = y0 * width + x0;
    const top = z[at] + (z[at + 1] - z[at]) * wx;
    const bottom = z[at + width] + (z[at + width + 1] - z[at + width]) * wx;
    return top + (bottom - top) * wy;
  };

  /** @param {number} px @param {number} py @param {number} [from] skips what lies before this depth */
  const trace = (px, py, from = 0) => {
    const sx = px * camera.halfWidth;
    const sy = -py * camera.halfHeight;
    const dx = fx + rx * sx + vx * sy;
    const dy = fy + ry * sx + vy * sy;
    let dz = fz + rz * sx + vz * sy;
    if (dz > -1e-6) dz = -1e-6;
    hit[3] = dx;
    hit[4] = dy;
    hit[5] = dz;
    let t = (high + 0.01 - ez) / dz;
    const tEnd = (low - 0.01 - ez) / dz;
    if (t < from) t = from;
    const speed = Math.sqrt(dx * dx + dy * dy);
    const pace = speed > 1e-7 ? 1 / speed : 1e9;
    let x = ex + t * dx;
    let y = ey + t * dy;
    let previous = t;
    let found = false;
    for (let guard = 0; guard < 4000 && t < tEnd; guard++) {
      if (x >= 0 && y >= 0 && x < width - 1 && y < height - 1) {
        const column = (x | 0) >> 3;
        const row = (y | 0) >> 3;
        // Where does the ray leave this block, and is it still above everything in it?
        const tx = dx > 0 ? ((column + 1) * BLOCK - x) / dx : dx < 0 ? (column * BLOCK - x) / dx : 1e9;
        const ty = dy > 0 ? ((row + 1) * BLOCK - y) / dy : dy < 0 ? (row * BLOCK - y) / dy : 1e9;
        let leave = t + (tx < ty ? tx : ty);
        if (leave > tEnd) leave = tEnd;
        if (ez + leave * dz > peaks[row * columns + column]) {
          previous = leave;
          t = leave + 0.002 * pace;
          x = ex + t * dx;
          y = ey + t * dy;
          continue;
        }
        // Walk through the block, one texel at a time.
        while (t < leave) {
          if (ez + t * dz <= surface(x, y)) {
            found = true;
            break;
          }
          previous = t;
          t += pace;
          if (t > leave) t = leave;
          x = ex + t * dx;
          y = ey + t * dy;
        }
        if (found) break;
        if (ez + t * dz <= surface(x, y)) {
          found = true;
          break;
        }
        previous = t;
        t += 0.002 * pace;
        x = ex + t * dx;
        y = ey + t * dy;
      } else {
        // Outside the field the border heights continue.
        if (ez + t * dz <= surface(x, y)) {
          found = true;
          break;
        }
        previous = t;
        t += pace * 4;
        x = ex + t * dx;
        y = ey + t * dy;
      }
    }
    if (!found) {
      t = tEnd;
      hit[0] = ex + t * dx;
      hit[1] = ey + t * dy;
      hit[2] = t;
      return hit;
    }
    // Refine between the last point above and the first point below the surface.
    let a = previous;
    let b = t;
    let fa = ez + a * dz - surface(ex + a * dx, ey + a * dy);
    let fb = ez + b * dz - surface(x, y);
    for (let round = 0; round < 4 && fa - fb > 1e-6; round++) {
      let middle = a + ((b - a) * fa) / (fa - fb);
      if (round === 1) middle = (a + b) / 2;
      const value = ez + middle * dz - surface(ex + middle * dx, ey + middle * dy);
      if (value > 0) {
        a = middle;
        fa = value;
      } else {
        b = middle;
        fb = value;
      }
    }
    t = fa - fb > 1e-9 ? a + ((b - a) * fa) / (fa - fb) : b;
    hit[0] = ex + t * dx;
    hit[1] = ey + t * dy;
    hit[2] = t;
    return hit;
  };
  return trace;
}

/**
 * Photographs a lit field: colour per texel in, linear picture and depth out. Edges and creases are sampled again with
 * several rays, so they stay smooth without a larger picture.
 *
 * Fields with cut edges carry `rim`, the distance to the nearest cut in texels (positive on the upper sheet). The grid
 * itself only knows that a cut runs somewhere between two texels; with `rim` the camera finds its exact course and sees
 * the cut face as a clean wall. The upper sheet has to reach at least one texel beyond the cut in heights and colours.
 * @param {Field} field @param {Camera} camera
 * @param {Float32Array} colour three values per texel
 * @param {number} width @param {number} height
 * @param {Walls} [walls]
 * @returns {{ colour: Float32Array, depth: Float32Array }}
 *
 * @typedef {object} Walls
 * @property {Uint8Array} sheet for each texel the number of its pigment
 * @property {number[][]} colours pigments
 * @property {(x: number, y: number, up: number, lit: number, out: Float64Array) => void} shade light on a surface that
 *   faces (x, y), split into red, green and blue; `up` 0 = wall, 1 = turned halfway to the top, `lit` share of direct light
 * @property {(x: number, y: number, z: number) => number} [lit] share of direct light on a wall, for tall objects
 * @property {number} [thickness] of a sheet in texels; below it the wall is open and dark (sheets on spacers)
 * @property {number} [ground] how much of the ground is seen in that gap
 * @property {number[]} [tint] colour of the cut face as a factor on the pigment
 */
export function exposeField(field, camera, colour, width, height, walls) {
  const trace = createTracer(field, camera);
  const { z, rim } = field;
  const picture = new Float32Array(width * height * 3);
  const depth = new Float32Array(width * height);
  const column = new Float32Array(width * height);
  const row = new Float32Array(width * height);
  const part = new Uint8Array(width * height);
  const texels = field.width;
  const maxX = field.width - 1.001;
  const maxY = field.height - 1.001;
  const stride = field.width * 3;
  const sample = new Float64Array(3);
  /** Reads the colour at a position and returns the height there. */
  const look = (x, y) => {
    const cx = x < 0 ? 0 : x > maxX ? maxX : x;
    const cy = y < 0 ? 0 : y > maxY ? maxY : y;
    const x0 = cx | 0;
    const y0 = cy | 0;
    const wx = cx - x0;
    const wy = cy - y0;
    const a = (1 - wx) * (1 - wy);
    const b = wx * (1 - wy);
    const c = (1 - wx) * wy;
    const d = wx * wy;
    const at = y0 * stride + x0 * 3;
    const under = at + stride;
    sample[0] = colour[at] * a + colour[at + 3] * b + colour[under] * c + colour[under + 3] * d;
    sample[1] = colour[at + 1] * a + colour[at + 4] * b + colour[under + 1] * c + colour[under + 4] * d;
    sample[2] = colour[at + 2] * a + colour[at + 5] * b + colour[under + 2] * c + colour[under + 5] * d;
    const first = y0 * texels + x0;
    return z[first] * a + z[first + 1] * b + z[first + texels] * c + z[first + texels + 1] * d;
  };
  const thin = walls?.thickness ?? Infinity;
  const open = walls?.ground ?? 0.4;
  const tint = walls?.tint ?? [1, 1, 1];
  const glow = new Float64Array(3);
  const eyeZ = camera.eye[2];
  /** Pigment of the sheet at a position. */
  const pigment = (x, y) => walls.colours[walls.sheet[Math.round(y) * texels + Math.round(x)]];
  /**
   * Colour where a ray meets the field; returns 0 for a surface, 1 for a wall, 2 for what is seen behind or below an
   * edge. `passed` counts the edges the ray has already passed.
   */
  const read = (hit, px, py, passed = 0) => {
    const x = hit[0];
    const y = hit[1];
    const floor = look(x, y);
    if (!rim || !walls) return 0;
    const x0 = x | 0;
    const y0 = y | 0;
    if (x0 < 3 || y0 < 3 || x0 > texels - 5 || y0 > field.height - 5) return 0;
    const at = y0 * texels + x0;
    const h0 = z[at];
    const h1 = z[at + 1];
    const h2 = z[at + texels];
    const h3 = z[at + texels + 1];
    const wx = x - x0;
    const wy = y - y0;
    const r0 = rim[at];
    const r1 = rim[at + 1];
    const r2 = rim[at + texels];
    const r3 = rim[at + texels + 1];
    const nearest = Math.min(r0, r1, r2, r3);
    if (nearest > 1.6 || nearest < -5.6) return 0;
    const distance = (r0 * (1 - wx) + r1 * wx) * (1 - wy) + (r2 * (1 - wx) + r3 * wx) * wy;
    if (distance >= 1.6 || distance < -4.2) return 0;
    // The height comes from the ray: on the steep flank of the grid the position alone says little about it.
    const height = eyeZ + hit[2] * hit[5];
    const flat = Math.max(h0, h1, h2, h3) - Math.min(h0, h1, h2, h3) < 1.5 && height - floor < 0.8;
    if (distance < 0 && nearest < -2.5 && flat) return 0;
    // Direction from the upper to the lower side.
    let gx = -((r1 - r0) * (1 - wy) + (r3 - r2) * wy);
    let gy = -((r2 - r0) * (1 - wx) + (r3 - r1) * wx);
    const length = Math.sqrt(gx * gx + gy * gy);
    if (length < 0.2) return 0;
    gx /= length;
    gy /= length;
    if (distance >= 0) {
      // The rim of a cut is broken a little: it catches the light on one side and loses it on the other.
      walls.shade(gx, gy, 0.55, 1, glow);
      const share = (1 - distance / 1.6) * 0.75;
      sample[0] *= 1 + (glow[0] - 1) * share;
      sample[1] *= 1 + (glow[1] - 1) * share;
      sample[2] *= 1 + (glow[2] - 1) * share;
      return 0;
    }
    const outward = distance + 4.2;
    const low = look(x + gx * outward, y + gy * outward);
    const inward = 2 - distance;
    const hx = x - gx * inward;
    const hy = y - gy * inward;
    const high = look(hx, hy);
    if (high - low < 1.5) {
      look(x, y);
      return 0;
    }
    const dx = hit[3];
    const dy = hit[4];
    const dz = hit[5];
    const towards = -(dx * gx + dy * gy);
    const level = Math.max(low, Math.min(high, height));
    if (towards < -1e-9 && distance > -2.2) {
      // It passes the edge from above: what lies behind it, may be another object.
      const beyond = (2.3 + distance) / -towards;
      if (passed < 3 && beyond * -dz < high - low) {
        read(trace(px, py, hit[2] + beyond), px, py, passed + 1);
        return 2;
      }
    }
    // How deep the ray gets until it reaches the plane of the cut.
    const depthAtWall = towards > 1e-9 ? level + (dz * -distance) / towards : -Infinity;
    if (depthAtWall <= low) {
      // It meets the ground first.
      const travel = Math.max(0, (level - low) / -dz);
      let tx = x + dx * travel;
      let ty = y + dy * travel;
      const reached = (tx - x) * gx + (ty - y) * gy - distance;
      if (reached < 4.2) {
        tx += gx * (4.2 - reached);
        ty += gy * (4.2 - reached);
      }
      look(tx, ty);
      return 2;
    }
    const paint = pigment(hx, hy);
    look(x + gx * outward, y + gy * outward);
    const below = high - depthAtWall;
    const share = Math.min(1, Math.max(0, below / (high - low)));
    walls.shade(gx, gy, 0, walls.lit ? walls.lit(x + gx * outward, y + gy * outward, depthAtWall) : 1, glow);
    // Light fades towards the foot of the wall and comes back from the ground in front of it. Under a thin sheet lies the
    // dark space between the spacers.
    const gap = Math.min(1, Math.max(0, below - thin));
    const fade = (1 - 0.3 * share) * (1 - gap);
    const back = (0.1 + 0.2 * share) * (1 - gap);
    const seen = open * gap;
    for (let channel = 0; channel < 3; channel++)
      sample[channel] =
        paint[channel] * tint[channel] * (glow[channel] * fade + sample[channel] * back) + sample[channel] * seen;
    return 1;
  };
  for (let y = 0, index = 0; y < height; y++) {
    const py = ((y + 0.5) / height) * 2 - 1;
    for (let x = 0; x < width; x++, index++) {
      const px = ((x + 0.5) / width) * 2 - 1;
      const hit = trace(px, py);
      column[index] = hit[0];
      row[index] = hit[1];
      depth[index] = hit[2];
      part[index] = read(hit, px, py);
      picture[index * 3] = sample[0];
      picture[index * 3 + 1] = sample[1];
      picture[index * 3 + 2] = sample[2];
    }
  }
  const offsets = [-0.375, -0.125, 0.125, -0.375, 0.375, 0.125, -0.125, 0.375];
  const limit = 0.7;
  const jump = (a, b, c) => {
    const bend = a - 2 * b + c;
    return bend > limit || bend < -limit;
  };
  for (let y = 1; y < height - 1; y++)
    for (let x = 1; x < width - 1; x++) {
      const index = y * width + x;
      const own = part[index];
      if (
        own === part[index - 1] &&
        own === part[index + 1] &&
        own === part[index - width] &&
        own === part[index + width] &&
        !jump(column[index - 1], column[index], column[index + 1]) &&
        !jump(row[index - 1], row[index], row[index + 1]) &&
        !jump(column[index - width], column[index], column[index + width]) &&
        !jump(row[index - width], row[index], row[index + width])
      )
        continue;
      let r = 0;
      let g = 0;
      let b = 0;
      for (let ray = 0; ray < 8; ray += 2) {
        const px = ((x + 0.5 + offsets[ray]) / width) * 2 - 1;
        const py = ((y + 0.5 + offsets[ray + 1]) / height) * 2 - 1;
        read(trace(px, py), px, py);
        r += sample[0];
        g += sample[1];
        b += sample[2];
      }
      picture[index * 3] = r / 4;
      picture[index * 3 + 1] = g / 4;
      picture[index * 3 + 2] = b / 4;
    }
  return { colour: picture, depth };
}
