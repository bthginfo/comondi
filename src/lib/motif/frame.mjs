/**
 * The picture before anything is drawn: format, calm side for text, position of the motif and the camera that belongs
 * to it. All lengths are world units; a unit is a fixed share of the picture area, so a motif has the same scale in a
 * wide, a tall and a square format and in the small preview.
 */
import { createCamera } from './camera.mjs';
import { toEncoded, toLinear } from './color.mjs';
import { smoothstep } from './shapes.mjs';

/** @typedef {'left' | 'right' | 'top' | 'bottom' | 'none'} Calm side that stays free for text */
/**
 * @typedef {object} Frame
 * @property {number} width @property {number} height picture in pixels
 * @property {number} density surface points per world unit
 * @property {number} spanX @property {number} spanY picture in world units
 * @property {Calm} calm
 * @property {number} edge where the text area ends, in the unit of `along`
 * @property {number} zoom 1 = whole motif, larger = closer
 * @property {number[]} centre where the motif sits, in world units from the middle of the picture
 * @property {number} drop how much lower than usual the whole motif appears, as a share of the height
 * @property {(x: number, y: number) => number} along position between the calm edge (-0.5) and the opposite edge (0.5)
 * @property {boolean} mirrored window on the right, for pictures that are turned upside down afterwards
 * @property {boolean} draft quick preview: kinds may calculate more coarsely
 */

/**
 * The promise "room for text": this share of the picture, counted from the calm edge, shows nothing but the plain
 * material. It holds for every kind, format and seed as long as the whole motif is shown (`zoom` up to 1).
 * @type {Record<Calm, number>}
 */
export const textRoom = { left: 0.4, right: 0.4, top: 0.27, bottom: 0.27, none: 0 };

/**
 * @param {{ width: number, height: number, calm: Calm, detail: number, room?: number, zoom?: number, drop?: number, mirrored?: boolean, draft?: boolean }} options
 * @returns {Frame}
 */
export function createFrame({
  width,
  height,
  calm,
  detail,
  room = textRoom[calm],
  zoom = 1,
  drop = 0,
  mirrored = false,
  draft = false,
}) {
  let unit = Math.sqrt((width * height) / 1.6) * zoom;
  // Beside the text a motif needs at least this much width. If the format leaves less, it is shown a little smaller.
  if (calm !== 'none' && zoom <= 1) {
    const free = ((1 - room) * (calm === 'left' || calm === 'right' ? width : height)) / unit;
    unit *= Math.min(1, free / 0.8);
  }
  const spanX = width / unit;
  const spanY = height / unit;
  const centre =
    calm === 'left'
      ? [spanX * 0.2, 0]
      : calm === 'right'
        ? [spanX * -0.2, 0]
        : calm === 'top'
          ? [spanX * 0.03, spanY * 0.19]
          : calm === 'bottom'
            ? [spanX * 0.03, spanY * -0.17]
            : [0, 0];
  const along =
    calm === 'left'
      ? x => x / spanX
      : calm === 'right'
        ? x => -x / spanX
        : calm === 'top'
          ? (x, y) => y / spanY
          : calm === 'bottom'
            ? (x, y) => -y / spanY
            : () => 0.5;
  const edge = calm === 'none' ? -Infinity : room - 0.5;
  return {
    width,
    height,
    density: unit * detail,
    spanX,
    spanY,
    calm,
    edge,
    zoom,
    centre,
    drop,
    along,
    mirrored,
    draft,
  };
}

/**
 * Places the camera and cuts the field to exactly what it sees.
 * @param {Frame} frame
 * @param {{ target?: number[], angle: number, yaw?: number, pitch?: number, roll?: number, low?: number, high?: number, margin?: number }} options
 *   `yaw` moves the camera to the right and `pitch` towards the viewer (radians, 0 = straight from above or in front),
 *   `low` and `high` are the lowest and highest point of the relief, `margin` is added around the visible part
 */
export function setStage(
  frame,
  { target = [0, 0, 0], angle, yaw = 0, pitch = 0, roll = 0, low = 0, high = 0, margin = 0.05 },
) {
  const { density, width, height, spanY } = frame;
  const aspect = width / height;
  // The camera looks further up, so everything appears lower.
  const look = [target[0], target[1] - (frame.drop * spanY) / Math.cos(pitch), target[2]];
  const distance = spanY / 2 / Math.tan(angle / 2);
  const eye = [
    look[0] + Math.sin(yaw) * Math.cos(pitch) * distance,
    look[1] + Math.sin(pitch) * distance,
    look[2] + Math.cos(yaw) * Math.cos(pitch) * distance,
  ];
  const camera = createCamera({ eye, target: look, angle, aspect, roll });
  let left = Infinity;
  let right = -Infinity;
  let far = Infinity;
  let near = -Infinity;
  for (const px of [-1, 1])
    for (const py of [-1, 1])
      for (const level of [low, high]) {
        const ray = camera.forward.map(
          (value, axis) =>
            value + camera.right[axis] * px * camera.halfWidth - camera.up[axis] * py * camera.halfHeight,
        );
        const length = (level - eye[2]) / ray[2];
        const x = eye[0] + ray[0] * length;
        const y = eye[1] + ray[1] * length;
        left = Math.min(left, x);
        right = Math.max(right, x);
        far = Math.min(far, y);
        near = Math.max(near, y);
      }
  left -= margin;
  right += margin;
  far -= margin;
  near += margin;
  const place = ([x, y, z]) => [(x - left) * density, (y - far) * density, z * density];
  const toward = (point, axis) => point.reduce((sum, value, index) => sum + (value - eye[index]) * axis[index], 0);
  return {
    w: Math.round((right - left) * density),
    h: Math.round((near - far) * density),
    step: 1 / density,
    left,
    far,
    /** From the camera to the motif: here the picture is sharp. */
    distance: toward(target, camera.forward) * density,
    /** World position to field position. */
    place,
    /** Where a world position appears between the calm edge (-0.5) and the opposite edge (0.5) of the picture. */
    seen: point => {
      const depth = toward(point, camera.forward) * 2;
      const across = toward(point, camera.right) / depth / camera.halfWidth;
      const down = -toward(point, camera.up) / depth / camera.halfHeight;
      return frame.calm === 'right' ? -across : frame.calm === 'top' ? down : frame.calm === 'bottom' ? -down : across;
    },
    view: { eye: place(eye), target: place(look), angle, aspect, roll },
  };
}

/**
 * How far a motif has to move away from the calm side until none of these points lies in the text area.
 * @param {Frame} frame @param {Pick<ReturnType<typeof setStage>, 'seen'>} stage @param {number[][]} points outermost points of the motif
 * @returns {[number, number]} movement in world units
 */
export function keepClear(frame, { seen }, points) {
  const [ax, ay] = { left: [1, 0], right: [-1, 0], top: [0, 1], bottom: [0, -1], none: [0, 0] }[frame.calm];
  let move = 0;
  if (frame.calm !== 'none')
    for (let round = 0; round < 4; round++) {
      let missing = 0;
      for (const [x, y, z = 0] of points)
        missing = Math.max(missing, frame.edge + 0.012 - seen([x + ax * move, y + ay * move, z]));
      move += missing * (ax ? frame.spanX : frame.spanY);
    }
  return [ax * move, ay * move];
}

/**
 * Moves a motif away from the calm side until its outline leaves the text area free. A close-up stays where it is.
 * @param {Frame} frame @param {Pick<ReturnType<typeof setStage>, 'seen'>} stage @param {number[]} centre
 * @param {(centre: [number, number]) => number[][]} outline outermost points for a centre
 * @returns {[number, number]}
 */
export function settle(frame, stage, [x, y], outline) {
  if (frame.calm !== 'none' && frame.zoom <= 1)
    for (let round = 0; round < 4; round++) {
      const [dx, dy] = keepClear(frame, stage, outline([x, y]));
      x += dx;
      y += dy;
      if (Math.abs(dx) + Math.abs(dy) < 0.002) break;
    }
  return [x, y];
}

/**
 * The text area is lit evenly, whatever the pool of light around the motif does. Share of full light at a field position,
 * for `windowLight`. @param {Frame} frame @param {ReturnType<typeof setStage>} stage
 */
export function evenLight(frame, { seen, left, far, step }) {
  if (frame.calm === 'none') return undefined;
  const middle = seen([0, 0, 0]);
  const across = (seen([0.1, 0, 0]) - middle) * 10;
  const down = (seen([0, 0.1, 0]) - middle) * 10;
  return (x, y) =>
    1 - smoothstep(frame.edge, frame.edge + 0.32, middle + across * (left + x * step) + down * (far + y * step));
}

/** Mirrors finished pixels, so that the calm side changes from left to right. */
export function mirrorPicture({ data, width, height }) {
  const pixels = new Uint32Array(data.buffer, data.byteOffset, width * height);
  for (let y = 0; y < height; y++) pixels.subarray(y * width, (y + 1) * width).reverse();
  return { data, width, height };
}

/** Swaps rows and columns (calm left becomes calm top); `upwards` also turns the result upside down. */
export function turnPicture({ data, width, height }, upwards = false) {
  const source = new Uint32Array(data.buffer, data.byteOffset, width * height);
  const turned = new Uint8ClampedArray(data.length);
  const target = new Uint32Array(turned.buffer);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) target[(upwards ? width - 1 - x : x) * height + y] = source[y * width + x];
  return { data: turned, width: height, height: width };
}

/**
 * Lets a picture grow out of a coloured area: its calm side is brought to exactly this colour and ends in it, so that no
 * edge remains where picture and area meet.
 * @param {{ data: Uint8ClampedArray, width: number, height: number }} picture
 * @param {ArrayLike<number>} colour of the area, linear light @param {Calm} calm
 */
export function meltInto({ data, width, height }, colour, calm) {
  const across = calm === 'left' || calm === 'right';
  const length = across ? width : height;
  // Distance to the calm edge as a share of the picture.
  const distance = (x, y) => {
    const position = ((across ? x : y) + 0.5) / length;
    return calm === 'right' || calm === 'bottom' ? 1 - position : position;
  };
  const sums = [0, 0, 0];
  let count = 0;
  for (let y = 0; y < height; y += 3)
    for (let x = 0; x < width; x += 3) {
      if (distance(x, y) > 0.2) continue;
      const at = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) sums[channel] += toLinear(data[at + channel] / 255);
      count++;
    }
  const tables = sums.map((sum, channel) => {
    const gain = Math.max(0.5, Math.min(2, (colour[channel] * count) / Math.max(sum, 1e-6)));
    return Float32Array.from({ length: 256 }, (_, value) => 255 * toEncoded(Math.min(1, toLinear(value / 255) * gain)));
  });
  const ground = Array.from(colour, value => 255 * toEncoded(value));
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const at = (y * width + x) * 4;
      const own = smoothstep(0.01, 0.42, distance(x, y));
      for (let channel = 0; channel < 3; channel++)
        data[at + channel] = ground[channel] + (tables[channel][data[at + channel]] - ground[channel]) * own;
    }
  return { data, width, height };
}

/**
 * Soft transition from the plain surface to the motif. It begins where the text area ends.
 * @param {Frame} frame @param {number} width share of the picture @param {number} [lean] tilt of the transition
 */
export const quietEdge = (frame, width, lean = 0) => {
  const from = frame.edge - 0.02 + Math.abs(lean) / 2;
  return frame.calm === 'none'
    ? () => 1
    : (x, y) => smoothstep(from, from + width, frame.along(x, y) + lean * (y / frame.spanY));
};
