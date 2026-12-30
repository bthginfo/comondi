import type { CoachView, Inset, Point, Span } from "./view";

/**
 * Where one sits while looking at the board: straight above it, or in the stand. The picture stays the same flat
 * drawing; the browser tilts it (CSS perspective), and this file does the same calculation, so a finger always lands
 * on the spot of the field it points at.
 */
export interface Camera {
  width: number;
  height: number;
  /** Radians. 0 is the view from above. */
  tilt: number;
  /** Distance of the eye from the screen, in pixels. */
  distance: number;
  scale: number;
  x: number;
  y: number;
}
/** Zoom on top of it, by two fingers or the wheel. */
export interface Lens {
  zoom: number;
  x: number;
  y: number;
}

export const STAND_TILT = 0.68;
export const MAX_ZOOM = 4;
export const wideLens: Lens = { zoom: 1, x: 0, y: 0 };

export const flatCamera = (width: number, height: number): Camera => ({
  width,
  height,
  tilt: 0,
  distance: 1.7 * Math.max(width, height),
  scale: 1,
  x: 0,
  y: 0,
});

/** Picture to screen; `depth` is how much larger or smaller things are drawn there. */
export function toScreen(camera: Camera, x: number, y: number, lens: Lens = wideLens): Point & { depth: number } {
  const across = (x - camera.width / 2) * camera.scale;
  const down = (y - camera.height / 2) * camera.scale;
  const near = camera.distance / (camera.distance - down * Math.sin(camera.tilt));
  return {
    x: camera.width / 2 + (across + camera.x) * near * lens.zoom + lens.x,
    y: camera.height / 2 + (down * Math.cos(camera.tilt) + camera.y) * near * lens.zoom + lens.y,
    depth: camera.scale * near * lens.zoom,
  };
}

/** Screen to picture. */
export function toPicture(camera: Camera, x: number, y: number, lens: Lens = wideLens): Point {
  const sx = (x - camera.width / 2 - lens.x) / lens.zoom;
  const sy = (y - camera.height / 2 - lens.y) / lens.zoom;
  // Above the horizon there is no ground; the far edge of the field is the last thing one can point at.
  const slope = Math.max(camera.distance * 0.08, camera.distance * Math.cos(camera.tilt) + sy * Math.sin(camera.tilt));
  const down = (camera.distance * (sy - camera.y)) / slope;
  const near = camera.distance / Math.max(1, camera.distance - down * Math.sin(camera.tilt));
  return {
    x: camera.width / 2 + (sx / near - camera.x) / camera.scale,
    y: camera.height / 2 + down / camera.scale,
  };
}

/** The seat from which the whole framed field is seen between the controls. */
export function standCamera(view: CoachView, inset: Inset, tilt = STAND_TILT): Camera {
  const { width, height, frame } = view;
  const camera: Camera = { ...flatCamera(width, height), tilt };
  const corners = [
    [frame.x, frame.y],
    [frame.x + frame.width, frame.y],
    [frame.x, frame.y + frame.height],
    [frame.x + frame.width, frame.y + frame.height],
  ];
  const room = {
    width: Math.max(40, width - inset.left - inset.right),
    height: Math.max(40, height - inset.top - inset.bottom),
  };
  const middle = { x: inset.left + room.width / 2, y: inset.top + room.height / 2 };
  const place = (scale: number) => {
    const next = { ...camera, scale, x: 0, y: 0 };
    let size = { width: 0, height: 0 };
    // Moving the plane changes the perspective a little: a few rounds settle it.
    for (let round = 0; round < 6; round++) {
      const points = corners.map(([x, y]) => toScreen(next, x, y));
      const [left, right] = [Math.min(...points.map(point => point.x)), Math.max(...points.map(point => point.x))];
      const [top, bottom] = [Math.min(...points.map(point => point.y)), Math.max(...points.map(point => point.y))];
      size = { width: right - left, height: bottom - top };
      next.x += middle.x - (left + right) / 2;
      next.y += middle.y - (top + bottom) / 2;
    }
    return { next, fits: size.width <= room.width + 0.5 && size.height <= room.height + 0.5 };
  };
  let [low, high] = [0.2, 3];
  for (let step = 0; step < 20; step++) {
    const scale = (low + high) / 2;
    if (place(scale).fits) low = scale;
    else high = scale;
  }
  return place(low).next;
}

/** How much ground must be drawn beyond the picture so that no edge of it shows. */
export function groundBleed(camera: Camera, reserve = 24): Inset {
  if (!camera.tilt) return { top: 0, right: 0, bottom: 0, left: 0 };
  const { width, height } = camera;
  const points = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
  ].map(([x, y]) => toPicture(camera, x, y));
  const beyond = (value: number) => Math.min(2 * Math.max(width, height), Math.max(0, Math.ceil(value) + reserve));
  return {
    left: beyond(-Math.min(...points.map(point => point.x))),
    right: beyond(Math.max(...points.map(point => point.x)) - width),
    top: beyond(-Math.min(...points.map(point => point.y))),
    bottom: beyond(Math.max(...points.map(point => point.y)) - height),
  };
}

/** Keeps the zoomed picture inside the stage: its edges never come loose. */
export function boundLens(lens: Lens, width: number, height: number): Lens {
  const zoom = Math.min(MAX_ZOOM, Math.max(1, lens.zoom));
  if (zoom < 1.02) return wideLens;
  const [x, y] = [((zoom - 1) * width) / 2, ((zoom - 1) * height) / 2];
  return { zoom, x: Math.min(x, Math.max(-x, lens.x)), y: Math.min(y, Math.max(-y, lens.y)) };
}

/** Zooms while the point under the fingers stays where it is. */
export function zoomAt(lens: Lens, zoom: number, x: number, y: number, width: number, height: number): Lens {
  const next = Math.min(MAX_ZOOM, Math.max(1, zoom));
  const share = next / lens.zoom;
  const [cx, cy] = [x - width / 2, y - height / 2];
  return boundLens({ zoom: next, x: cx - (cx - lens.x) * share, y: cy - (cy - lens.y) * share }, width, height);
}

/** The lens that fills the free area with one part of the picture, or none where that brings it hardly closer. */
export function aimLens(camera: Camera, inset: Inset, span: Span, air: number, most = 1.6): Lens {
  const { width, height } = camera;
  const points = [
    [span.left, span.top],
    [span.right, span.top],
    [span.left, span.bottom],
    [span.right, span.bottom],
  ].map(([x, y]) => toScreen(camera, x, y));
  const [left, right] = [Math.min(...points.map(point => point.x)), Math.max(...points.map(point => point.x))];
  const [top, bottom] = [Math.min(...points.map(point => point.y)), Math.max(...points.map(point => point.y))];
  const room = { left: inset.left, right: width - inset.right, top: inset.top, bottom: height - inset.bottom };
  let zoom = Math.min(
    most,
    (room.right - room.left) / (right - left + 2 * air),
    (room.bottom - room.top) / (bottom - top + 2 * air),
  );
  // The edges of the picture must not come loose, so near an edge a part cannot move to the middle: then less closely.
  for (; zoom >= 1.1; zoom -= 0.05) {
    const across = (x: number) => width / 2 + (x - width / 2) * zoom;
    const down = (y: number) => height / 2 + (y - height / 2) * zoom;
    const lens = boundLens(
      {
        zoom,
        x: (room.left + room.right) / 2 - across((left + right) / 2),
        y: (room.top + room.bottom) / 2 - down((top + bottom) / 2),
      },
      width,
      height,
    );
    const free = air * zoom - 1;
    if (
      across(left) + lens.x >= room.left + free &&
      across(right) + lens.x <= room.right - free &&
      down(top) + lens.y >= room.top + free &&
      down(bottom) + lens.y <= room.bottom - free
    )
      return lens;
  }
  return wideLens;
}

export const cameraTransform = (camera: Camera) =>
  camera.tilt
    ? `translate(${camera.x.toFixed(2)}px, ${camera.y.toFixed(2)}px) rotateX(${camera.tilt}rad) scale(${camera.scale.toFixed(4)})`
    : "translate(0px, 0px) rotateX(0rad) scale(1)";
export const lensTransform = (lens: Lens) =>
  lens.zoom === 1 ? "none" : `translate(${lens.x.toFixed(2)}px, ${lens.y.toFixed(2)}px) scale(${lens.zoom.toFixed(4)})`;
