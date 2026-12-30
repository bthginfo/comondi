/**
 * Solid glass bodies: where a ray meets them, how it bends on the way in and out, and how much light is left of it.
 * All bodies are upright prisms with a convex outline and softly rounded edges, so every ray has one way in and one way
 * out and no searching is needed.
 */

const GLASS = 1.5;
/** Faces of a body. */
const TOP = 1;
const SIDE = 2;
const FOOT = 3;

/**
 * @typedef {object} Body
 * @property {'disc' | 'bar' | 'arch'} form a cylinder, a bar with rounded corners or half a cylinder
 * @property {number} x @property {number} y centre @property {number} turn in radians
 * @property {number} a radius or half length @property {number} [b] half width of a bar @property {number} [round] corners
 * @property {number} high @property {number} edge width of the rounded edge
 * @property {number[]} absorb loss per unit of length for red, green and blue
 * @property {number[]} [opal] own glow of a slightly cloudy glass
 * @property {import('./waves.mjs').Wave[]} [cast] unevenness of the cast surface as slopes
 */

/** @param {Body[]} list */
export function createOptics(list) {
  const bodies = list.map(body => ({
    b: body.a,
    round: 0,
    cast: [],
    opal: [0, 0, 0],
    ...body,
    c: Math.cos(body.turn),
    s: Math.sin(body.turn),
    reach: Math.hypot(body.a, body.b ?? 0),
  }));
  let low = 0;
  let high = 0;
  const circle = (ox, oy, dx, dy, r) => {
    const a = dx * dx + dy * dy;
    const c = ox * ox + oy * oy - r * r;
    if (a < 1e-14) {
      low = -1e9;
      high = c < 0 ? 1e9 : -2e9;
      return c < 0;
    }
    const b = ox * dx + oy * dy;
    const q = b * b - a * c;
    if (q <= 0) return false;
    const root = Math.sqrt(q);
    low = (-b - root) / a;
    high = (-b + root) / a;
    return true;
  };
  const box = (ox, oy, dx, dy, a, b) => {
    let from = -1e9;
    let to = 1e9;
    if (dx > 1e-12 || dx < -1e-12) {
      const first = (-a - ox) / dx;
      const second = (a - ox) / dx;
      from = first < second ? first : second;
      to = first < second ? second : first;
    } else if (ox < -a || ox > a) return false;
    if (dy > 1e-12 || dy < -1e-12) {
      const first = (-b - oy) / dy;
      const second = (b - oy) / dy;
      const near = first < second ? first : second;
      const far = first < second ? second : first;
      if (near > from) from = near;
      if (far < to) to = far;
    } else if (oy < -b || oy > b) return false;
    if (from >= to) return false;
    low = from;
    high = to;
    return true;
  };
  /** Stretch of a ray inside the outline, in the coordinates of the body. */
  const outline = (body, ox, oy, dx, dy) => {
    if (body.form === 'disc') return circle(ox, oy, dx, dy, body.a);
    if (body.form === 'arch') {
      if (!circle(ox, oy, dx, dy, body.a)) return false;
      if (dy > 1e-12) high = Math.min(high, -oy / dy);
      else if (dy < -1e-12) low = Math.max(low, -oy / dy);
      else if (oy > 0) return false;
      return low < high;
    }
    // A bar is a convex union of two boxes and four circles: from the first way in to the last way out.
    const { a, b, round } = body;
    let from = 1e9;
    let to = -1e9;
    const add = () => {
      if (low < from) from = low;
      if (high > to) to = high;
    };
    if (box(ox, oy, dx, dy, a, b - round)) add();
    if (box(ox, oy, dx, dy, a - round, b)) add();
    for (let corner = 0; corner < 4; corner++) {
      const cx = corner & 1 ? a - round : round - a;
      const cy = corner & 2 ? b - round : round - b;
      if (circle(ox - cx, oy - cy, dx, dy, round)) add();
    }
    low = from;
    high = to;
    return from < to;
  };
  let sideX = 0;
  let sideY = 0;
  let inside = 0;
  /** Direction to the nearest point of the outline and the distance to it. */
  const nearestSide = (body, x, y) => {
    if (body.form === 'bar') {
      const qx = Math.abs(x) - (body.a - body.round);
      const qy = Math.abs(y) - (body.b - body.round);
      if (qx > 0 && qy > 0) {
        const length = Math.sqrt(qx * qx + qy * qy) || 1;
        sideX = ((x < 0 ? -1 : 1) * qx) / length;
        sideY = ((y < 0 ? -1 : 1) * qy) / length;
        inside = body.round - length;
      } else if (qx > qy) {
        sideX = x < 0 ? -1 : 1;
        sideY = 0;
        inside = body.round - qx;
      } else {
        sideX = 0;
        sideY = y < 0 ? -1 : 1;
        inside = body.round - qy;
      }
      return;
    }
    const length = Math.sqrt(x * x + y * y) || 1;
    sideX = x / length;
    sideY = y / length;
    inside = body.a - length;
    if (body.form === 'arch' && -y < inside) {
      sideX = 0;
      sideY = 1;
      inside = -y;
    }
  };
  let nx = 0;
  let ny = 0;
  let nz = 0;
  /** Outward normal in world coordinates. */
  const normal = (body, x, y, z, face) => {
    if (face === FOOT) {
      nx = 0;
      ny = 0;
      nz = -1;
      return;
    }
    nearestSide(body, x, y);
    let out;
    if (face === TOP) {
      const t = inside / body.edge;
      out = t < 1 ? 0.7071 * (1 - (t < 0 ? 0 : t)) : 0;
      nz = Math.sqrt(1 - out * out);
    } else {
      const t = (body.high - z) / body.edge;
      const foot = z / body.edge;
      nz = t < 1 ? 0.7071 * (1 - t) : foot < 1 ? -0.7071 * (1 - foot) : 0;
      out = Math.sqrt(1 - nz * nz);
    }
    let gx = 0;
    let gy = 0;
    for (const wave of body.cast) {
      const slope = wave.size * Math.cos(wave.kx * (x + z * 0.6) + wave.ky * (y - z * 0.5) + wave.phase);
      gx += slope * wave.kx;
      gy += slope * wave.ky;
    }
    nx = (sideX * out - gx) * body.c - (sideY * out - gy) * body.s;
    ny = (sideX * out - gx) * body.s + (sideY * out - gy) * body.c;
    const length = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
    nx *= length;
    ny *= length;
    nz *= length;
  };
  /** Share of light that is reflected, from the cosines on both sides. */
  const mirror = (cosine, beyond, from, to) => {
    const a = (from * cosine - to * beyond) / (from * cosine + to * beyond);
    const b = (from * beyond - to * cosine) / (from * beyond + to * cosine);
    return (a * a + b * b) / 2;
  };
  const optics = {
    bodies,
    /** First body on a ray: distance, face, normal, reflected share and both new directions are kept in `entry`. */
    entry: { body: bodies[0], t: 0, x: 0, y: 0, z: 0, reflected: 0, rx: 0, ry: 0, rz: 0, dx: 0, dy: 0, dz: 0 },
    /** Where a ray leaves a body: place, direction and the remaining light. */
    exit: { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: 0, length: 0, share: 1 },
    /** @returns {boolean} whether a body lies on the ray before `limit` */
    enter(ox, oy, oz, dx, dy, dz, limit) {
      const { entry } = optics;
      let best = limit;
      let found = null;
      let face = SIDE;
      for (const body of bodies) {
        // Quick test against the upright cylinder around the body.
        const wx = ox - body.x;
        const wy = oy - body.y;
        const flat = dx * dx + dy * dy;
        const along = wx * dx + wy * dy;
        const gap = wx * wx + wy * wy - body.reach * body.reach;
        if (gap > 0 && (along > 0 || along * along < flat * gap)) continue;
        const lx = wx * body.c + wy * body.s;
        const ly = wy * body.c - wx * body.s;
        if (!outline(body, lx, ly, dx * body.c + dy * body.s, dy * body.c - dx * body.s)) continue;
        let from = low;
        let to = high;
        let side = SIDE;
        const first = (body.high - oz) / dz;
        const second = -oz / dz;
        const near = first < second ? first : second;
        const far = first < second ? second : first;
        if (near > from) {
          from = near;
          side = dz < 0 ? TOP : FOOT;
        }
        if (far < to) to = far;
        if (from >= to || from < 1e-3 || from >= best) continue;
        best = from;
        found = body;
        face = side;
      }
      if (!found) return false;
      const x = ox + dx * best;
      const y = oy + dy * best;
      const z = oz + dz * best;
      const wx = x - found.x;
      const wy = y - found.y;
      normal(found, wx * found.c + wy * found.s, wy * found.c - wx * found.s, z, face);
      let cosine = -(dx * nx + dy * ny + dz * nz);
      if (cosine < 0.02) cosine = 0.02;
      const beyond = Math.sqrt(1 - (1 - cosine * cosine) / (GLASS * GLASS));
      entry.body = found;
      entry.t = best;
      entry.x = x;
      entry.y = y;
      entry.z = z;
      entry.reflected = mirror(cosine, beyond, 1, GLASS);
      entry.rx = dx + 2 * cosine * nx;
      entry.ry = dy + 2 * cosine * ny;
      entry.rz = dz + 2 * cosine * nz;
      const turn = cosine / GLASS - beyond;
      entry.dx = dx / GLASS + turn * nx;
      entry.dy = dy / GLASS + turn * ny;
      entry.dz = dz / GLASS + turn * nz;
      return true;
    },
    /** Follows a ray inside a body. @returns {boolean} true if it reaches the ground under the body */
    follow(body, x, y, z, dx, dy, dz) {
      const { exit } = optics;
      let length = 0;
      let share = 1;
      for (let bounce = 0; bounce < 8; bounce++) {
        const wx = x - body.x;
        const wy = y - body.y;
        const lx = wx * body.c + wy * body.s;
        const ly = wy * body.c - wx * body.s;
        const ldx = dx * body.c + dy * body.s;
        const ldy = dy * body.c - dx * body.s;
        let way = outline(body, lx, ly, ldx, ldy) && high > 0 ? high : 0;
        let face = SIDE;
        const rise = dz > 0 ? (body.high - z) / dz : dz < 0 ? -z / dz : 1e9;
        if (rise < way) {
          way = rise < 0 ? 0 : rise;
          face = dz > 0 ? TOP : FOOT;
        }
        length += way;
        x += dx * way;
        y += dy * way;
        z += dz * way;
        normal(body, lx + ldx * way, ly + ldy * way, z, face);
        const cosine = dx * nx + dy * ny + dz * nz;
        const bend = 1 - GLASS * GLASS * (1 - cosine * cosine);
        if (cosine > 0 && bend > 0) {
          const beyond = Math.sqrt(bend);
          exit.x = x;
          exit.y = y;
          exit.z = z;
          exit.length = length;
          exit.share = share * (1 - mirror(cosine, beyond, GLASS, 1));
          if (face === FOOT) return true;
          const turn = beyond - GLASS * cosine;
          exit.dx = dx * GLASS + turn * nx;
          exit.dy = dy * GLASS + turn * ny;
          exit.dz = dz * GLASS + turn * nz;
          return false;
        }
        // Too shallow to get out: the face acts as a mirror.
        const twice = 2 * (cosine > 0 ? cosine : 0.02);
        dx -= twice * nx;
        dy -= twice * ny;
        dz -= twice * nz;
        share *= 0.98;
      }
      exit.x = x;
      exit.y = y;
      exit.z = z;
      exit.dx = 0;
      exit.dy = 0;
      exit.dz = 1;
      exit.length = length;
      exit.share = share * 0.4;
      return false;
    },
  };
  return optics;
}
