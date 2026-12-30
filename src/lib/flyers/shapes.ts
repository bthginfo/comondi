// Geometry of the Flyer Studio's shapes: areas (rectangle, ellipse, polygons, stars and seals, block arrows, speech
// and thought bubbles, bands and labels, symbols such as heart, cloud, moon or flower), lines and curves with
// arrowheads, and the wave. Millimetres in the element's frame (origin
// top-left, y down) unless a function says otherwise. Pure functions, shared by the editor (SVG), the PDF renderer
// and the tests.
//
// Path data uses only M, L, H, V, C and Z: pdf-lib turns SVG "Q" into the PDF operator "v", which is a different
// curve, so quadratic curves are written as the equivalent cubic ones. Editor and PDF draw exactly the same outline.
//
// Lines and curves keep their end points (and the bend of a curve) as fractions of their frame, so moving and
// resizing the frame moves the drawing with it. After an end point is dragged, `lineFrame` fits the frame tightly
// around what is visible (stroke and arrowheads included), which is what snapping and alignment use.

import { fitPath } from "./custom-path";
import { ellipsePath, num, rectPath } from "./paths";
import type { Rect } from "./geometry";
import { ptToMm } from "./units";

export const SHAPE_KINDS = [
  "rect",
  "ellipse",
  "line",
  "curve",
  "wave",
  "triangle",
  "diamond",
  "pentagon",
  "hexagon",
  "star",
  "bubble",
  "banner",
  "heart",
  "semicircle",
  "arrow-right",
  "arrow-left",
  "arrow-up",
  "arrow-down",
  "arrow-double",
  "chevron",
  "right-triangle",
  "parallelogram",
  "trapezoid",
  "octagon",
  "quarter-circle",
  "arch",
  "ring",
  "frame",
  "star-4",
  "sparkle",
  "star-6",
  "star-8",
  "seal",
  "burst",
  "arrow-double-v",
  "chevron-double",
  "arrow-pentagon",
  "arrow-uturn",
  "bubble-round",
  "thought",
  "ribbon",
  "bookmark",
  "tag",
  "ticket",
  "shield",
  "cross",
  "check",
  "lightning",
  "moon",
  "cloud",
  "drop",
  "leaf",
  "flower",
  // Eigene Form aus einem SVG-Pfad (Feld "path", siehe custom-path.ts und docs/ERWEITERN.md)
  "custom",
] as const;
export type ShapeKind = (typeof SHAPE_KINDS)[number];
export const ARROW_HEADS = ["none", "open", "filled", "circle", "bar"] as const;
export type ArrowHead = (typeof ARROW_HEADS)[number];
export const LINE_CAPS = ["butt", "round"] as const;
export type LineCap = (typeof LINE_CAPS)[number];
export type DashStyle = "solid" | "dashed" | "dotted";

/** "line": drawn between two end points with handles (straight or bent); "stroke": a stroked figure in its frame; "area": a filled outline. */
export type ShapeNature = "line" | "stroke" | "area";
export interface ShapeInfo {
  label: string;
  nature: ShapeNature;
  radius: boolean;
}
export const SHAPE_INFO: Record<ShapeKind, ShapeInfo> = {
  rect: { label: "Rechteck", nature: "area", radius: true },
  ellipse: { label: "Ellipse", nature: "area", radius: false },
  line: { label: "Linie", nature: "line", radius: false },
  curve: { label: "Kurve", nature: "line", radius: false },
  wave: { label: "Welle", nature: "stroke", radius: false },
  triangle: { label: "Dreieck", nature: "area", radius: true },
  diamond: { label: "Raute", nature: "area", radius: true },
  pentagon: { label: "Fünfeck", nature: "area", radius: true },
  hexagon: { label: "Sechseck", nature: "area", radius: true },
  star: { label: "Stern", nature: "area", radius: true },
  bubble: { label: "Sprechblase", nature: "area", radius: true },
  banner: { label: "Band", nature: "area", radius: true },
  heart: { label: "Herz", nature: "area", radius: false },
  semicircle: { label: "Halbkreis", nature: "area", radius: false },
  "arrow-right": { label: "Blockpfeil nach rechts", nature: "area", radius: true },
  "arrow-left": { label: "Blockpfeil nach links", nature: "area", radius: true },
  "arrow-up": { label: "Blockpfeil nach oben", nature: "area", radius: true },
  "arrow-down": { label: "Blockpfeil nach unten", nature: "area", radius: true },
  "arrow-double": { label: "Doppelpfeil", nature: "area", radius: true },
  chevron: { label: "Chevron", nature: "area", radius: true },
  "right-triangle": { label: "Rechtwinkliges Dreieck", nature: "area", radius: true },
  parallelogram: { label: "Parallelogramm", nature: "area", radius: true },
  trapezoid: { label: "Trapez", nature: "area", radius: true },
  octagon: { label: "Achteck", nature: "area", radius: true },
  "quarter-circle": { label: "Viertelkreis", nature: "area", radius: false },
  arch: { label: "Bogen", nature: "area", radius: false },
  ring: { label: "Ring", nature: "area", radius: false },
  frame: { label: "Rahmen", nature: "area", radius: true },
  "star-4": { label: "Stern mit 4 Zacken", nature: "area", radius: true },
  sparkle: { label: "Funkeln", nature: "area", radius: false },
  "star-6": { label: "Stern mit 6 Zacken", nature: "area", radius: true },
  "star-8": { label: "Stern mit 8 Zacken", nature: "area", radius: true },
  seal: { label: "Siegel", nature: "area", radius: true },
  burst: { label: "Explosion", nature: "area", radius: true },
  "arrow-double-v": { label: "Doppelpfeil senkrecht", nature: "area", radius: true },
  "chevron-double": { label: "Doppel-Chevron", nature: "area", radius: true },
  "arrow-pentagon": { label: "Pfeilschild", nature: "area", radius: true },
  "arrow-uturn": { label: "Wendepfeil", nature: "area", radius: false },
  "bubble-round": { label: "Sprechblase, rund", nature: "area", radius: false },
  thought: { label: "Gedankenblase", nature: "area", radius: false },
  ribbon: { label: "Schmuckband", nature: "area", radius: true },
  bookmark: { label: "Lesezeichen", nature: "area", radius: true },
  tag: { label: "Preisschild", nature: "area", radius: true },
  ticket: { label: "Ticket", nature: "area", radius: false },
  shield: { label: "Wappen", nature: "area", radius: false },
  cross: { label: "Plus", nature: "area", radius: true },
  check: { label: "Haken", nature: "area", radius: true },
  lightning: { label: "Blitz", nature: "area", radius: true },
  moon: { label: "Mond", nature: "area", radius: false },
  cloud: { label: "Wolke", nature: "area", radius: false },
  drop: { label: "Tropfen", nature: "area", radius: false },
  leaf: { label: "Blatt", nature: "area", radius: false },
  flower: { label: "Blume", nature: "area", radius: false },
  custom: { label: "Eigene Form", nature: "area", radius: false },
};
export const isLineShape = (shape: ShapeKind) => SHAPE_INFO[shape].nature === "line";
export const isStrokeShape = (shape: ShapeKind) => SHAPE_INFO[shape].nature !== "area";

export const ARROW_HEAD_LABELS: Record<ArrowHead, string> = {
  none: "Keine",
  open: "Offen",
  filled: "Gefüllt",
  circle: "Kreis",
  bar: "Balken",
};

export interface Point {
  x: number;
  y: number;
}
const add = (a: Point, b: Point): Point => ({ x: a.x + b.x, y: a.y + b.y });
const sub = (a: Point, b: Point): Point => ({ x: a.x - b.x, y: a.y - b.y });
const mul = (a: Point, k: number): Point => ({ x: a.x * k, y: a.y * k });
const len = (a: Point) => Math.hypot(a.x, a.y);
const unit = (a: Point, fallback: Point = { x: 1, y: 0 }): Point => {
  const l = len(a);
  return l > 1e-9 ? mul(a, 1 / l) : fallback;
};
const normal = (a: Point): Point => ({ x: -a.y, y: a.x });
const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
export const midpoint = (a: Point, b: Point) => lerp(a, b, 0.5);
const p = (point: Point) => `${num(point.x)} ${num(point.y)}`;

// ---- Areas ----------------------------------------------------------------------------------------------------

/** Corner points of the polygon shapes, fitted into `frame`. Null for shapes with curved outlines. */
export function polygonPoints(shape: ShapeKind, frame: Rect): Point[] | null {
  const { x, y, w, h } = frame;
  const at = (u: number, v: number): Point => ({ x: x + u * w, y: y + v * h });
  switch (shape) {
    case "triangle":
      return [at(0.5, 0), at(1, 1), at(0, 1)];
    case "diamond":
      return [at(0.5, 0), at(1, 0.5), at(0.5, 1), at(0, 0.5)];
    case "pentagon":
      return fitted(regular(5, 1), frame);
    case "hexagon":
      return [at(0.25, 0), at(0.75, 0), at(1, 0.5), at(0.75, 1), at(0.25, 1), at(0, 0.5)];
    case "star":
      return fitted(regular(5, 0.4), frame);
    case "banner": {
      const notch = Math.min(h * 0.35, w * 0.2);
      return [
        { x, y },
        { x: x + w, y },
        { x: x + w - notch, y: y + h / 2 },
        { x: x + w, y: y + h },
        { x, y: y + h },
        { x: x + notch, y: y + h / 2 },
      ];
    }
    case "chevron": {
      const tip = Math.min(w * 0.45, h * 0.5);
      return [
        { x, y },
        { x: x + w - tip, y },
        { x: x + w, y: y + h / 2 },
        { x: x + w - tip, y: y + h },
        { x, y: y + h },
        { x: x + tip, y: y + h / 2 },
      ];
    }
    case "arrow-right":
    case "arrow-left":
    case "arrow-up":
    case "arrow-down":
    case "arrow-double":
    case "arrow-double-v":
      return blockArrow(shape, frame);
    case "right-triangle":
      return [at(0, 0), at(1, 1), at(0, 1)];
    case "parallelogram": {
      const skew = Math.min(w * 0.3, h * 0.6);
      return [
        { x: x + skew, y },
        { x: x + w, y },
        { x: x + w - skew, y: y + h },
        { x, y: y + h },
      ];
    }
    case "trapezoid": {
      const inset = Math.min(w * 0.22, h * 0.6);
      return [
        { x: x + inset, y },
        { x: x + w - inset, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ];
    }
    case "octagon":
      return fitted(regular(8, 1, Math.PI / 8), frame);
    case "star-4":
      return fitted(regular(4, 0.38), frame);
    case "star-6":
      return fitted(regular(6, 0.55), frame);
    case "star-8":
      return fitted(regular(8, 0.55), frame);
    case "seal":
      return fitted(regular(20, 0.84), frame);
    case "burst":
      return fitted(BURST, frame);
    case "arrow-pentagon": {
      const tip = Math.min(w * 0.4, h * 0.5);
      return [
        { x, y },
        { x: x + w - tip, y },
        { x: x + w, y: y + h / 2 },
        { x: x + w - tip, y: y + h },
        { x, y: y + h },
      ];
    }
    case "cross": {
      const half = Math.min(w, h) * 0.17;
      const cx = x + w / 2;
      const cy = y + h / 2;
      return [
        { x: cx - half, y },
        { x: cx + half, y },
        { x: cx + half, y: cy - half },
        { x: x + w, y: cy - half },
        { x: x + w, y: cy + half },
        { x: cx + half, y: cy + half },
        { x: cx + half, y: y + h },
        { x: cx - half, y: y + h },
        { x: cx - half, y: cy + half },
        { x, y: cy + half },
        { x, y: cy - half },
        { x: cx - half, y: cy - half },
      ];
    }
    case "check":
      return [at(0, 0.51), at(0.14, 0.33), at(0.38, 0.63), at(0.86, 0), at(1, 0.18), at(0.38, 1)];
    case "lightning":
      return [at(0.38, 0), at(0.84, 0), at(0.6, 0.38), at(0.9, 0.38), at(0.24, 1), at(0.42, 0.56), at(0.1, 0.56)];
    case "ribbon":
      return [
        at(0.12, 0),
        at(0.88, 0),
        at(0.88, 0.25),
        at(1, 0.25),
        at(0.93, 0.625),
        at(1, 1),
        at(0.78, 1),
        at(0.78, 0.75),
        at(0.22, 0.75),
        at(0.22, 1),
        at(0, 1),
        at(0.07, 0.625),
        at(0, 0.25),
        at(0.12, 0.25),
      ];
    case "bookmark":
      return [at(0, 0), at(1, 0), at(1, 1), at(0.5, 0.76), at(0, 1)];
    case "tag": {
      const tip = Math.min(h * 0.5, w * 0.3);
      return [
        { x, y: y + h / 2 },
        { x: x + tip, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x: x + tip, y: y + h },
      ];
    }
    default:
      return null;
  }
}

/** Spikes of the "burst" (an explosion for "SALE"): uneven on purpose, outer and inner corners alternating. */
const BURST: Point[] = [1, 0.8, 0.95, 0.78, 1, 0.84, 0.93, 0.79, 1, 0.83, 0.96, 0.8].flatMap((outer, index, all) => {
  const step = (2 * Math.PI) / all.length;
  const angle = -Math.PI / 2 + index * step + (index % 3 === 1 ? step * 0.08 : index % 3 === 2 ? -step * 0.06 : 0);
  const inner = index % 2 ? 0.6 : 0.64;
  return [
    { x: Math.cos(angle) * outer, y: Math.sin(angle) * outer },
    { x: Math.cos(angle + step / 2) * inner, y: Math.sin(angle + step / 2) * inner },
  ];
});

/** Points of a regular polygon (inner = 1) or star (inner < 1) around the origin, first point at the top (turned by `turn`). */
function regular(corners: number, inner: number, turn = 0): Point[] {
  const count = inner < 1 ? corners * 2 : corners;
  const points: Point[] = [];
  for (let index = 0; index < count; index++) {
    const angle = -Math.PI / 2 + turn + (index * 2 * Math.PI) / count;
    const radius = inner < 1 && index % 2 ? inner : 1;
    points.push({ x: Math.cos(angle) * radius, y: Math.sin(angle) * radius });
  }
  return points;
}
/** Scales points so their bounding box fills `frame`. */
function fitted(points: Point[], frame: Rect): Point[] {
  const box = boundsOf(points);
  return points.map(point => ({
    x: frame.x + ((point.x - box.x) / (box.w || 1)) * frame.w,
    y: frame.y + ((point.y - box.y) / (box.h || 1)) * frame.h,
  }));
}
function blockArrow(shape: ShapeKind, frame: Rect): Point[] {
  const vertical = shape === "arrow-up" || shape === "arrow-down" || shape === "arrow-double-v";
  const double = shape === "arrow-double" || shape === "arrow-double-v";
  // Draw it pointing right in a frame of length × thickness, then turn it.
  const length = vertical ? frame.h : frame.w;
  const thick = vertical ? frame.w : frame.h;
  const head = Math.min(length * (double ? 0.4 : 0.5), thick * 0.9);
  const shaft = thick * 0.25;
  const right: Point[] = double
    ? [
        { x: 0, y: thick / 2 },
        { x: head, y: 0 },
        { x: head, y: shaft },
        { x: length - head, y: shaft },
        { x: length - head, y: 0 },
        { x: length, y: thick / 2 },
        { x: length - head, y: thick },
        { x: length - head, y: thick - shaft },
        { x: head, y: thick - shaft },
        { x: head, y: thick },
      ]
    : [
        { x: 0, y: shaft },
        { x: length - head, y: shaft },
        { x: length - head, y: 0 },
        { x: length, y: thick / 2 },
        { x: length - head, y: thick },
        { x: length - head, y: thick - shaft },
        { x: 0, y: thick - shaft },
      ];
  const turn = (point: Point): Point => {
    if (shape === "arrow-left") return { x: length - point.x, y: point.y };
    if (shape === "arrow-down" || shape === "arrow-double-v") return { x: thick - point.y, y: point.x };
    if (shape === "arrow-up") return { x: point.y, y: length - point.x };
    return point;
  };
  return right.map(turn).map(point => ({ x: frame.x + point.x, y: frame.y + point.y }));
}

/**
 * A closed polygon with rounded corners: each corner becomes a circular arc of `radius` (drawn as a cubic curve),
 * smaller where the neighbouring edges are too short. `radii` can give single corners their own radius.
 */
export function polygonPath(points: Point[], radius = 0, radii?: (number | undefined)[]): string {
  const count = points.length;
  if (count < 3) return "";
  const corners = points.map((vertex, index) => {
    const r = Math.max(0, radii?.[index] ?? radius);
    const previous = points[(index + count - 1) % count];
    const next = points[(index + 1) % count];
    if (!r) return { a: vertex, b: vertex, c1: vertex, c2: vertex, round: false };
    const toPrevious = sub(previous, vertex);
    const toNext = sub(next, vertex);
    const u = unit(toPrevious);
    const v = unit(toNext);
    const angle = Math.acos(Math.max(-1, Math.min(1, u.x * v.x + u.y * v.y)));
    if (angle < 1e-3 || Math.PI - angle < 1e-3) return { a: vertex, b: vertex, c1: vertex, c2: vertex, round: false };
    // Distance from the corner to where the arc meets each edge, at most 45 % of the shorter edge.
    const tangent = Math.min(r / Math.tan(angle / 2), len(toPrevious) * 0.45, len(toNext) * 0.45);
    const effective = tangent * Math.tan(angle / 2);
    const handle = (4 / 3) * Math.tan((Math.PI - angle) / 4) * effective;
    const a = add(vertex, mul(u, tangent));
    const b = add(vertex, mul(v, tangent));
    return { a, b, c1: sub(a, mul(u, handle)), c2: sub(b, mul(v, handle)), round: true };
  });
  let d = `M${p(corners[0].a)}`;
  corners.forEach((corner, index) => {
    if (index > 0) d += `L${p(corner.a)}`;
    if (corner.round) d += `C${p(corner.c1)} ${p(corner.c2)} ${p(corner.b)}`;
  });
  return `${d}Z`;
}

/** Heart in the unit square, as cubic curves. */
const HEART: [number, number][][] = [
  [[0.5, 0.22]],
  [
    [0.5, 0.08],
    [0.38, 0],
    [0.25, 0],
  ],
  [
    [0.1, 0],
    [0, 0.12],
    [0, 0.3],
  ],
  [
    [0, 0.56],
    [0.27, 0.73],
    [0.5, 1],
  ],
  [
    [0.73, 0.73],
    [1, 0.56],
    [1, 0.3],
  ],
  [
    [1, 0.12],
    [0.9, 0],
    [0.75, 0],
  ],
  [
    [0.62, 0],
    [0.5, 0.08],
    [0.5, 0.22],
  ],
];

const insetFrame = (w: number, h: number, strokeMm: number) => ({
  x: strokeMm / 2,
  y: strokeMm / 2,
  w: Math.max(0, w - strokeMm),
  h: Math.max(0, h - strokeMm),
});

/** Outline of an area shape in a frame of w × h; the stroke lies inside the frame, like the rectangle's. */
export function areaPath(shape: ShapeKind, w: number, h: number, radius: number, strokeMm: number): string {
  const inset = strokeMm / 2;
  const frame = { x: inset, y: inset, w: Math.max(0, w - 2 * inset), h: Math.max(0, h - 2 * inset) };
  const r = Math.max(0, radius - (shape === "rect" ? inset : 0));
  if (shape === "rect") return rectPath(frame.x, frame.y, frame.w, frame.h, r);
  if (shape === "ellipse") return ellipsePath(frame.x, frame.y, frame.w, frame.h);
  if (shape === "heart") {
    const at = ([u, v]: [number, number]) => `${num(frame.x + u * frame.w)} ${num(frame.y + v * frame.h)}`;
    return `M${at(HEART[0][0])}${HEART.slice(1)
      .map(segment => `C${segment.map(at).join(" ")}`)
      .join("")}Z`;
  }
  if (shape === "semicircle") {
    const { x, y, w: fw, h: fh } = frame;
    const k = 0.5523;
    return `M${num(x)} ${num(y + fh)}C${num(x)} ${num(y + fh - k * fh)} ${num(x + fw / 2 - (k * fw) / 2)} ${num(y)} ${num(x + fw / 2)} ${num(y)}C${num(x + fw / 2 + (k * fw) / 2)} ${num(y)} ${num(x + fw)} ${num(y + fh - k * fh)} ${num(x + fw)} ${num(y + fh)}Z`;
  }
  if (shape === "bubble") return bubblePath(frame, r);
  const curved = curvedOutline(shape, frame, r);
  if (curved !== null) return curved;
  const points = polygonPoints(shape, frame);
  return points ? polygonPath(points, r) : rectPath(frame.x, frame.y, frame.w, frame.h, 0);
}

// ---- Curved and multi-part outlines -----------------------------------------------------------------------------
//
// Built from pieces (move, line, cubic curve, close); arcs become cubic curves of at most a quarter turn. Outlines
// with a hole (ring, frame, the tag's eyelet) draw the hole in the opposite direction, so the non-zero fill rule of
// SVG and PDF leaves it empty. Several pieces of the same direction (thought bubble, double chevron) simply add up.

type Seg = { c: "M" | "L"; p: Point } | { c: "C"; c1: Point; c2: Point; p: Point } | { c: "Z" };
const TAU = 2 * Math.PI;
const angleOf = (center: Point, point: Point) => Math.atan2(point.y - center.y, point.x - center.x);

/** Cubic curves along an ellipse from angle a0 to a1 (y down: growing angles run clockwise on screen). */
function arcSegs(c: Point, rx: number, ry: number, a0: number, a1: number): Seg[] {
  const pieces = Math.max(1, Math.ceil(Math.abs(a1 - a0) / (Math.PI / 2) - 1e-9));
  const step = (a1 - a0) / pieces;
  const k = (4 / 3) * Math.tan(step / 4);
  const at = (a: number): Point => ({ x: c.x + rx * Math.cos(a), y: c.y + ry * Math.sin(a) });
  const tangent = (a: number): Point => ({ x: -rx * Math.sin(a), y: ry * Math.cos(a) });
  const segs: Seg[] = [];
  for (let index = 0; index < pieces; index++) {
    const s = a0 + index * step;
    const e = s + step;
    segs.push({ c: "C", c1: add(at(s), mul(tangent(s), k)), c2: sub(at(e), mul(tangent(e), k)), p: at(e) });
  }
  return segs;
}
/** The arc of an ellipse from angle `from` to angle `to` that passes the angle `via`. */
function arcVia(c: Point, rx: number, ry: number, from: number, to: number, via: number): Seg[] {
  const norm = (a: number) => ((a % TAU) + TAU) % TAU;
  const forward = norm(to - from) || TAU;
  return arcSegs(c, rx, ry, from, from + (norm(via - from) < forward ? forward : forward - TAU));
}
/** A whole ellipse as its own closed piece, clockwise on screen or (for holes) counter-clockwise. */
function ellipseSegs(c: Point, rx: number, ry: number, clockwise = true): Seg[] {
  const start = { x: c.x - rx, y: c.y };
  return [{ c: "M", p: start }, ...arcSegs(c, rx, ry, Math.PI, clockwise ? 3 * Math.PI : -Math.PI), { c: "Z" }];
}
/** The two points where two circles cross (they must overlap). */
function circleCross(c1: Point, r1: number, c2: Point, r2: number): [Point, Point] {
  const d = Math.max(1e-9, len(sub(c2, c1)));
  const a = (d * d + r1 * r1 - r2 * r2) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const u = unit(sub(c2, c1));
  const base = add(c1, mul(u, a));
  return [add(base, mul(normal(u), h)), sub(base, mul(normal(u), h))];
}
const cubicAt = (p0: Point, c1: Point, c2: Point, p3: Point, t: number): Point => {
  const s = 1 - t;
  return {
    x: s * s * s * p0.x + 3 * s * s * t * c1.x + 3 * s * t * t * c2.x + t * t * t * p3.x,
    y: s * s * s * p0.y + 3 * s * s * t * c1.y + 3 * s * t * t * c2.y + t * t * t * p3.y,
  };
};
function segsPath(segs: Seg[], map: (point: Point) => Point = point => point): string {
  return segs
    .map(seg =>
      seg.c === "Z"
        ? "Z"
        : seg.c === "C"
          ? `C${p(map(seg.c1))} ${p(map(seg.c2))} ${p(map(seg.p))}`
          : `${seg.c}${p(map(seg.p))}`,
    )
    .join("");
}
/** Path data of pieces drawn in their own units, scaled so the drawn outline (not its control points) fills `frame`. */
function fitSegs(segs: Seg[], frame: Rect): string {
  const points: Point[] = [];
  let current: Point = { x: 0, y: 0 };
  for (const seg of segs) {
    if (seg.c === "Z") continue;
    if (seg.c === "C") for (let t = 1; t < 32; t++) points.push(cubicAt(current, seg.c1, seg.c2, seg.p, t / 32));
    points.push(seg.p);
    current = seg.p;
  }
  const box = boundsOf(points);
  return segsPath(segs, point => ({
    x: frame.x + ((point.x - box.x) / (box.w || 1)) * frame.w,
    y: frame.y + ((point.y - box.y) / (box.h || 1)) * frame.h,
  }));
}

/** Overlapping circles along a flat bottom, left to right: the outline of a cloud (clockwise). */
function bumpsSegs(circles: [number, number, number][]): Seg[] {
  const list = circles.map(([x, y, r]) => ({ c: { x, y }, r }));
  const segs: Seg[] = [{ c: "M", p: { x: list[0].c.x, y: list[0].c.y + list[0].r } }];
  let from = Math.PI / 2;
  list.forEach((circle, index) => {
    const next = list[index + 1];
    let to = Math.PI / 2;
    let upper: Point | null = null;
    if (next) {
      const [a, b] = circleCross(circle.c, circle.r, next.c, next.r);
      upper = a.y < b.y ? a : b;
      to = angleOf(circle.c, upper);
    }
    const via = index === 0 ? Math.PI : next ? -Math.PI / 2 : 0;
    segs.push(...arcVia(circle.c, circle.r, circle.r, from, to, via));
    if (next && upper) from = angleOf(next.c, upper);
  });
  segs.push({ c: "Z" });
  return segs;
}
const CLOUD: [number, number, number][] = [
  [18, 46, 16],
  [38, 30, 18],
  [62, 24, 22],
  [82, 46, 16],
];

/** Outlines of the shapes that are not plain polygons; null for every other shape. */
function curvedOutline(shape: ShapeKind, frame: Rect, radius: number): string | null {
  const { x, y, w, h } = frame;
  const unitAt = (u: number, v: number): Point => ({ x: u, y: v });
  switch (shape) {
    case "quarter-circle":
      // The corner of the quarter sits bottom left.
      return segsPath([
        { c: "M", p: { x, y: y + h } },
        { c: "L", p: { x, y } },
        ...arcSegs({ x, y: y + h }, w, h, -Math.PI / 2, 0),
        { c: "Z" },
      ]);
    case "arch": {
      const ry = Math.min(w / 2, h);
      return segsPath([
        { c: "M", p: { x, y: y + h } },
        { c: "L", p: { x, y: y + ry } },
        ...arcSegs({ x: x + w / 2, y: y + ry }, w / 2, ry, Math.PI, 2 * Math.PI),
        { c: "L", p: { x: x + w, y: y + h } },
        { c: "Z" },
      ]);
    }
    case "ring": {
      const t = Math.min(w, h) * 0.2;
      const c = { x: x + w / 2, y: y + h / 2 };
      return segsPath([...ellipseSegs(c, w / 2, h / 2), ...ellipseSegs(c, w / 2 - t, h / 2 - t, false)]);
    }
    case "frame": {
      const t = Math.min(w, h) * 0.16;
      const outer = [
        { x, y },
        { x: x + w, y },
        { x: x + w, y: y + h },
        { x, y: y + h },
      ];
      const inner = [
        { x: x + t, y: y + t },
        { x: x + t, y: y + h - t },
        { x: x + w - t, y: y + h - t },
        { x: x + w - t, y: y + t },
      ];
      return polygonPath(outer, radius) + polygonPath(inner, Math.max(0, radius - t));
    }
    case "tag": {
      const hole = Math.min(h * 0.1, w * 0.08);
      const tip = Math.min(h * 0.5, w * 0.3);
      const outline = polygonPath(polygonPoints("tag", frame) ?? [], radius);
      return outline + segsPath(ellipseSegs({ x: x + tip * 0.85, y: y + h / 2 }, hole, hole, false));
    }
    case "chevron-double": {
      const part = { x, y, w: w * 0.56, h };
      const second = { ...part, x: x + w * 0.44 };
      return (
        polygonPath(polygonPoints("chevron", part) ?? [], radius) +
        polygonPath(polygonPoints("chevron", second) ?? [], radius)
      );
    }
    case "ticket": {
      const notch = Math.min(h * 0.18, w * 0.12);
      const cy = y + h / 2;
      return segsPath([
        { c: "M", p: { x, y } },
        { c: "L", p: { x: x + w, y } },
        { c: "L", p: { x: x + w, y: cy - notch } },
        ...arcVia({ x: x + w, y: cy }, notch, notch, -Math.PI / 2, Math.PI / 2, Math.PI),
        { c: "L", p: { x: x + w, y: y + h } },
        { c: "L", p: { x, y: y + h } },
        { c: "L", p: { x, y: cy + notch } },
        ...arcVia({ x, y: cy }, notch, notch, Math.PI / 2, -Math.PI / 2, 0),
        { c: "Z" },
      ]);
    }
    case "arrow-uturn": {
      // An arch whose left leg stands on the ground and whose right leg ends in an arrowhead pointing down.
      const t = Math.min(w * 0.16, h * 0.2);
      const headW = Math.min(t * 2.4, w * 0.4);
      const headL = Math.min(headW * 0.75, h * 0.35);
      const legX = x + w - headW / 2; // middle of the right leg
      const outerRight = legX + t / 2;
      const rx = (outerRight - x) / 2;
      const ry = Math.max(t * 1.2, Math.min(rx, (h - headL) * 0.7));
      const c = { x: x + rx, y: y + ry };
      return segsPath([
        { c: "M", p: { x, y: y + h } },
        { c: "L", p: { x, y: y + ry } },
        ...arcSegs(c, rx, ry, Math.PI, 2 * Math.PI),
        { c: "L", p: { x: outerRight, y: y + h - headL } },
        { c: "L", p: { x: legX + headW / 2, y: y + h - headL } },
        { c: "L", p: { x: legX, y: y + h } },
        { c: "L", p: { x: legX - headW / 2, y: y + h - headL } },
        { c: "L", p: { x: outerRight - t, y: y + h - headL } },
        { c: "L", p: { x: outerRight - t, y: y + ry } },
        ...arcSegs(c, rx - t, ry - t, 2 * Math.PI, Math.PI),
        { c: "L", p: { x: x + t, y: y + h } },
        { c: "Z" },
      ]);
    }
    case "bubble-round": {
      // An oval over the upper four fifths with a tail at the lower left.
      const c = { x: x + w / 2, y: y + h * 0.4 };
      const deg = Math.PI / 180;
      const start = { x: c.x + (w / 2) * Math.cos(140 * deg), y: c.y + h * 0.4 * Math.sin(140 * deg) };
      return segsPath([
        { c: "M", p: start },
        // Split at the quarter points, so no control point reaches beyond the oval's box.
        ...[140, 180, 270, 360, 450].flatMap((from, index, all) =>
          arcSegs(c, w / 2, h * 0.4, from * deg, (all[index + 1] ?? 475) * deg),
        ),
        { c: "L", p: { x: x + w * 0.08, y: y + h } },
        { c: "Z" },
      ]);
    }
    case "thought":
      return fitSegs(
        [...bumpsSegs(CLOUD), ...ellipseSegs({ x: 22, y: 73 }, 6, 6), ...ellipseSegs({ x: 11, y: 85 }, 3.6, 3.6)],
        frame,
      );
    case "cloud":
      return fitSegs(bumpsSegs(CLOUD), frame);
    case "sparkle": {
      const tips = [0, 1, 2, 3].map(index => ({
        x: Math.cos(-Math.PI / 2 + (index * Math.PI) / 2),
        y: Math.sin(-Math.PI / 2 + (index * Math.PI) / 2),
      }));
      return fitSegs(
        [
          { c: "M", p: tips[0] },
          ...tips.map((tip, index): Seg => {
            const next = tips[(index + 1) % 4];
            return { c: "C", c1: mul(tip, 0.2), c2: mul(next, 0.2), p: next };
          }),
          { c: "Z" },
        ],
        frame,
      );
    }
    case "flower": {
      const petals = 5;
      const step = TAU / petals;
      const polar = (r: number, a: number): Point => ({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      const segs: Seg[] = [{ c: "M", p: polar(0.42, -Math.PI / 2 - step / 2) }];
      for (let index = 0; index < petals; index++) {
        const a = -Math.PI / 2 + index * step;
        segs.push({
          c: "C",
          c1: polar(1.32, a - step * 0.42),
          c2: polar(1.32, a + step * 0.42),
          p: polar(0.42, a + step / 2),
        });
      }
      segs.push({ c: "Z" });
      return fitSegs(segs, frame);
    }
    case "moon": {
      const o = { x: 0, y: 0 };
      const inner = { x: 0.45, y: -0.3 };
      const ri = 0.85;
      const [a, b] = circleCross(o, 1, inner, ri);
      const facing = angleOf(inner, o); // the outer arc and the inner arc both bulge this way
      return fitSegs(
        [
          { c: "M", p: a },
          ...arcVia(o, 1, 1, angleOf(o, a), angleOf(o, b), facing),
          ...arcVia(inner, ri, ri, angleOf(inner, b), angleOf(inner, a), facing),
          { c: "Z" },
        ],
        frame,
      );
    }
    case "drop":
      return fitSegs(
        [
          { c: "M", p: unitAt(0.5, 0) },
          { c: "C", c1: unitAt(0.38, 0.22), c2: unitAt(0, 0.42), p: unitAt(0, 0.66) },
          ...arcSegs(unitAt(0.5, 0.66), 0.5, 0.34, Math.PI, 0),
          { c: "C", c1: unitAt(1, 0.42), c2: unitAt(0.62, 0.22), p: unitAt(0.5, 0) },
          { c: "Z" },
        ],
        frame,
      );
    case "leaf":
      return fitSegs(
        [
          { c: "M", p: unitAt(0, 1) },
          { c: "C", c1: unitAt(0, 0.42), c2: unitAt(0.42, 0), p: unitAt(1, 0) },
          { c: "C", c1: unitAt(1, 0.58), c2: unitAt(0.58, 1), p: unitAt(0, 1) },
          { c: "Z" },
        ],
        frame,
      );
    case "shield":
      return fitSegs(
        [
          { c: "M", p: unitAt(0, 0) },
          { c: "L", p: unitAt(1, 0) },
          { c: "L", p: unitAt(1, 0.42) },
          { c: "C", c1: unitAt(1, 0.72), c2: unitAt(0.78, 0.9), p: unitAt(0.5, 1) },
          { c: "C", c1: unitAt(0.22, 0.9), c2: unitAt(0, 0.72), p: unitAt(0, 0.42) },
          { c: "Z" },
        ],
        frame,
      );
    default:
      return null;
  }
}

/** Speech bubble: a rounded body over the upper three quarters with a pointed tail at the lower left. */
function bubblePath(frame: Rect, radius: number): string {
  const { x, y, w, h } = frame;
  const body = h * 0.75;
  const r = Math.min(radius, w / 2, body / 2);
  const points: Point[] = [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + body },
    { x: x + w * 0.4, y: y + body },
    { x: x + w * 0.12, y: y + h },
    { x: x + w * 0.2, y: y + body },
    { x, y: y + body },
  ];
  return polygonPath(points, r, [r, r, r, 0, 0, 0, r]);
}

/** Wave of two full periods across the frame, centred vertically; amplitude from the frame height. */
export function wavePath(w: number, h: number, strokeMm: number): string {
  const amplitude = Math.max(0, h / 2 - strokeMm / 2);
  const middle = h / 2;
  const halves = 4;
  const step = w / halves;
  let d = `M0 ${num(middle)}`;
  for (let index = 0; index < halves; index++) {
    const x0 = index * step;
    const sign = index % 2 ? 1 : -1;
    const peak = middle + sign * amplitude * (4 / 3);
    d += `C${num(x0 + step * 0.36)} ${num(peak)} ${num(x0 + step * 0.64)} ${num(peak)} ${num(x0 + step)} ${num(middle)}`;
  }
  return d;
}

// ---- Lines and curves -----------------------------------------------------------------------------------------

/** End points and, for a curve, the point the curve passes through halfway (its bend handle). */
export interface LineGeometry {
  p1: Point;
  p2: Point;
  bend?: Point;
}

/** Control point of the quadratic curve that runs through p1, `bend` (at t = 0.5) and p2. */
export const curveControl = (g: LineGeometry): Point | null =>
  g.bend ? { x: 2 * g.bend.x - (g.p1.x + g.p2.x) / 2, y: 2 * g.bend.y - (g.p1.y + g.p2.y) / 2 } : null;
export function quadPoint(p0: Point, q: Point, p2: Point, t: number): Point {
  const s = 1 - t;
  return { x: s * s * p0.x + 2 * s * t * q.x + t * t * p2.x, y: s * s * p0.y + 2 * s * t * q.y + t * t * p2.y };
}
/** The piece of a quadratic curve between t = a and t = b, again as a quadratic curve [start, control, end]. */
export function quadSegment(p0: Point, q: Point, p2: Point, a: number, b: number): [Point, Point, Point] {
  const blossom = (u: number, v: number): Point => ({
    x: (1 - u) * (1 - v) * p0.x + ((1 - u) * v + u * (1 - v)) * q.x + u * v * p2.x,
    y: (1 - u) * (1 - v) * p0.y + ((1 - u) * v + u * (1 - v)) * q.y + u * v * p2.y,
  });
  return [blossom(a, a), blossom(a, b), blossom(b, b)];
}
/** The cubic curve identical to a quadratic one: its two control points. */
export const quadToCubic = (p0: Point, q: Point, p2: Point): [Point, Point] => [lerp(p0, q, 2 / 3), lerp(p2, q, 2 / 3)];

/** Bounding box of a quadratic curve, from its end points and the extremes inside the curve. */
export function quadBounds(p0: Point, q: Point, p2: Point): Rect {
  const points = [p0, p2];
  for (const axis of ["x", "y"] as const) {
    const denominator = p0[axis] - 2 * q[axis] + p2[axis];
    if (Math.abs(denominator) < 1e-12) continue;
    const t = (p0[axis] - q[axis]) / denominator;
    if (t > 0 && t < 1) points.push(quadPoint(p0, q, p2, t));
  }
  return boundsOf(points);
}
export function boundsOf(points: Point[]): Rect {
  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
const grow = (rect: Rect, by: number): Rect => ({
  x: rect.x - by,
  y: rect.y - by,
  w: rect.w + 2 * by,
  h: rect.h + 2 * by,
});
const unite = (rects: Rect[]): Rect => {
  const x = Math.min(...rects.map(rect => rect.x));
  const y = Math.min(...rects.map(rect => rect.y));
  return {
    x,
    y,
    w: Math.max(...rects.map(rect => rect.x + rect.w)) - x,
    h: Math.max(...rects.map(rect => rect.y + rect.h)) - y,
  };
};

/** Parameter t at which a quadratic curve is `distance` away from its start (from its end with `fromEnd`). */
function paramAt(p0: Point, q: Point, p2: Point, distance: number, fromEnd: boolean): number {
  const origin = fromEnd ? p2 : p0;
  let lo = 0;
  let hi = 1;
  for (let step = 0; step < 32; step++) {
    const middle = (lo + hi) / 2;
    const t = fromEnd ? 1 - middle : middle;
    if (len(sub(quadPoint(p0, q, p2, t), origin)) < distance) lo = middle;
    else hi = middle;
  }
  const middle = (lo + hi) / 2;
  return fromEnd ? 1 - middle : middle;
}

/** Size of the arrowheads for a stroke width: they grow with the line, so thin and thick arrows look alike. */
export function headSize(strokeMm: number) {
  const length = 1.2 + 3.4 * strokeMm;
  return { length, half: length * 0.45, radius: 0.6 + 1.3 * strokeMm };
}
const HEAD_TAN = 0.45; // half-width / length of the arrowheads
const HEAD_SIN = HEAD_TAN / Math.hypot(1, HEAD_TAN);

/** How far the line stops short of its end point, so it ends inside the arrowhead instead of poking out of the tip. */
export function headInset(head: ArrowHead, strokeMm: number): number {
  const size = headSize(strokeMm);
  return head === "open"
    ? strokeMm * 1.25
    : head === "filled"
      ? size.length * 0.5
      : head === "circle"
        ? size.radius * 0.5
        : 0;
}

/** One drawn part of a shape. `mode` says whether `d` is filled or stroked; arrowheads are never dashed. */
export interface HeadPart {
  d: string;
  mode: "fill" | "stroke";
  join: "miter" | "round";
  extent: Rect;
}
/** An arrowhead whose tip lies on `tip`, pointing along `direction`. */
export function arrowHead(head: ArrowHead, tip: Point, direction: Point, strokeMm: number): HeadPart | null {
  if (head === "none") return null;
  const size = headSize(strokeMm);
  const along = unit(direction);
  const across = normal(along);
  if (head === "filled") {
    const base = sub(tip, mul(along, size.length));
    const points = [tip, add(base, mul(across, size.half)), sub(base, mul(across, size.half))];
    return { d: `M${points.map(p).join("L")}Z`, mode: "fill", join: "miter", extent: boundsOf(points) };
  }
  if (head === "open") {
    // The mitred outer corner of the stroke lands on the tip.
    const apex = sub(tip, mul(along, strokeMm / 2 / HEAD_SIN));
    const base = sub(apex, mul(along, size.length));
    const points = [add(base, mul(across, size.half)), apex, sub(base, mul(across, size.half))];
    return {
      d: `M${points.map(p).join("L")}`,
      mode: "stroke",
      join: "miter",
      extent: grow(boundsOf([...points, tip]), strokeMm / 2),
    };
  }
  if (head === "circle") {
    const r = size.radius;
    return {
      d: ellipsePath(tip.x - r, tip.y - r, 2 * r, 2 * r),
      mode: "fill",
      join: "miter",
      extent: { x: tip.x - r, y: tip.y - r, w: 2 * r, h: 2 * r },
    };
  }
  const points = [add(tip, mul(across, size.half)), sub(tip, mul(across, size.half))];
  return {
    d: `M${p(points[0])}L${p(points[1])}`,
    mode: "stroke",
    join: "miter",
    extent: grow(boundsOf(points), strokeMm / 2),
  };
}

export interface LineArt {
  d: string;
  heads: HeadPart[];
  extent: Rect;
}
/**
 * Drawing of a line or curve: the stroke, shortened where an arrowhead sits, and the arrowheads along the direction of
 * the line at each end. `extent` is what is visible, stroke and arrowheads included.
 */
export function lineArt(
  g: LineGeometry,
  strokeMm: number,
  start: ArrowHead = "none",
  end: ArrowHead = "none",
): LineArt {
  const q = curveControl(g);
  const length = len(sub(g.p2, g.p1));
  let inStart = headInset(start, strokeMm);
  let inEnd = headInset(end, strokeMm);
  const room = Math.max(0, length * 0.9);
  if (inStart + inEnd > room) {
    const k = room / (inStart + inEnd || 1);
    inStart *= k;
    inEnd *= k;
  }
  let d: string;
  let body: Rect;
  // Directions at the ends point outwards, along the tangent of a curve.
  let outStart: Point;
  let outEnd: Point;
  if (q && len(sub(q, midpoint(g.p1, g.p2))) > 1e-6) {
    const a = inStart > 0 ? paramAt(g.p1, q, g.p2, inStart, false) : 0;
    const b = inEnd > 0 ? paramAt(g.p1, q, g.p2, inEnd, true) : 1;
    const [s0, sq, s2] = quadSegment(g.p1, q, g.p2, a, Math.max(a, b));
    const [c1, c2] = quadToCubic(s0, sq, s2);
    d = `M${p(s0)}C${p(c1)} ${p(c2)} ${p(s2)}`;
    body = quadBounds(g.p1, q, g.p2);
    outStart = unit(sub(g.p1, q), unit(sub(g.p1, g.p2)));
    outEnd = unit(sub(g.p2, q), unit(sub(g.p2, g.p1)));
  } else {
    const direction = unit(sub(g.p2, g.p1));
    d = `M${p(add(g.p1, mul(direction, inStart)))}L${p(sub(g.p2, mul(direction, inEnd)))}`;
    body = boundsOf([g.p1, g.p2]);
    outStart = mul(direction, -1);
    outEnd = direction;
  }
  const heads = [arrowHead(start, g.p1, outStart, strokeMm), arrowHead(end, g.p2, outEnd, strokeMm)].filter(
    (part): part is HeadPart => Boolean(part),
  );
  return { d, heads, extent: unite([grow(body, strokeMm / 2), ...heads.map(head => head.extent)]) };
}

/** The full centre line (without shortening), used as the wide invisible hit area of a line in the editor. */
export function lineCenterPath(g: LineGeometry): string {
  const q = curveControl(g);
  if (!q) return `M${p(g.p1)}L${p(g.p2)}`;
  const [c1, c2] = quadToCubic(g.p1, q, g.p2);
  return `M${p(g.p1)}C${p(c1)} ${p(c2)} ${p(g.p2)}`;
}

// ---- Shape elements ---------------------------------------------------------------------------------------------

/** What the geometry needs of a shape element (structurally, so this module does not depend on the schema). */
export interface ShapeLike {
  shape: ShapeKind;
  /** Nur bei "custom": SVG-Pfad und optional der Bereich des Pfads, der den Rahmen füllt. */
  path?: string;
  pathBox?: { x: number; y: number; w: number; h: number };
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  fill: string | null;
  stroke: string | null;
  strokeWidth: number;
  radius: number;
  dash: DashStyle;
  ends?: { x1: number; y1: number; x2: number; y2: number };
  bend?: { x: number; y: number };
  arrowStart?: ArrowHead;
  arrowEnd?: ArrowHead;
  cap?: LineCap;
}

/** End points (and bend) of a line in its frame. Lines saved before end points existed run across the middle. */
export function lineGeometry(element: Pick<ShapeLike, "shape" | "w" | "h" | "ends" | "bend">): LineGeometry {
  const ends = element.ends ?? { x1: 0, y1: 0.5, x2: 1, y2: 0.5 };
  const p1 = { x: ends.x1 * element.w, y: ends.y1 * element.h };
  const p2 = { x: ends.x2 * element.w, y: ends.y2 * element.h };
  if (element.shape !== "curve") return { p1, p2 };
  return {
    p1,
    p2,
    bend: element.bend ? { x: element.bend.x * element.w, y: element.bend.y * element.h } : midpoint(p1, p2),
  };
}
/** From the frame to the page: rotation around the frame's centre, then its position. */
export function toPage(element: Pick<ShapeLike, "x" | "y" | "w" | "h" | "rotation">, point: Point): Point {
  const angle = (element.rotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const dx = point.x - element.w / 2;
  const dy = point.y - element.h / 2;
  return { x: element.x + element.w / 2 + dx * cos - dy * sin, y: element.y + element.h / 2 + dx * sin + dy * cos };
}
/** A line's end points and bend on the page. */
export function linePageGeometry(
  element: Pick<ShapeLike, "shape" | "x" | "y" | "w" | "h" | "rotation" | "ends" | "bend">,
): LineGeometry {
  const local = lineGeometry(element);
  return {
    p1: toPage(element, local.p1),
    p2: toPage(element, local.p2),
    ...(local.bend ? { bend: toPage(element, local.bend) } : {}),
  };
}

const round2 = (value: number) => Math.round(value * 100) / 100;
const round4 = (value: number) => Math.round(value * 10000) / 10000;
const MIN_FRAME = 0.5;
/**
 * The frame of a line drawn at `g` (page millimetres): tightly around the stroke and arrowheads, never rotated, at
 * least 0.5 mm in each direction. End points and bend become fractions of that frame.
 */
export function lineFrame(
  g: LineGeometry,
  style: Pick<ShapeLike, "stroke" | "strokeWidth" | "arrowStart" | "arrowEnd">,
): Pick<ShapeLike, "x" | "y" | "w" | "h" | "rotation" | "ends"> & { bend?: { x: number; y: number } } {
  const strokeMm = style.stroke ? ptToMm(style.strokeWidth) : 0;
  const extent = lineArt(g, Math.max(strokeMm, 0), style.arrowStart, style.arrowEnd).extent;
  let { x, y, w, h } = extent;
  if (w < MIN_FRAME) {
    x -= (MIN_FRAME - w) / 2;
    w = MIN_FRAME;
  }
  if (h < MIN_FRAME) {
    y -= (MIN_FRAME - h) / 2;
    h = MIN_FRAME;
  }
  x = round2(x);
  y = round2(y);
  w = Math.max(MIN_FRAME, round2(w));
  h = Math.max(MIN_FRAME, round2(h));
  const fraction = (point: Point) => ({ x: round4((point.x - x) / w), y: round4((point.y - y) / h) });
  const a = fraction(g.p1);
  const b = fraction(g.p2);
  return {
    x,
    y,
    w,
    h,
    rotation: 0,
    ends: { x1: a.x, y1: a.y, x2: b.x, y2: b.y },
    ...(g.bend ? { bend: fraction(g.bend) } : {}),
  };
}
/** Fits the frame of a line again, e.g. after the stroke width or an arrowhead changed. Areas stay as they are. */
export function refitLine<T extends ShapeLike>(element: T): T {
  if (!isLineShape(element.shape)) return element;
  return { ...element, ...lineFrame(linePageGeometry(element), element) };
}

export type LinePoint = "start" | "end" | "bend";
/**
 * Moves one end point of a line or curve to `target` (page millimetres). A curve keeps its bend relative to the line
 * between its ends, so it turns and stretches with them; moving the bend handle bends the curve through `target`.
 */
export function moveLinePoint(g: LineGeometry, point: LinePoint, target: Point): LineGeometry {
  if (point === "bend") return { ...g, bend: target };
  const next = point === "start" ? { ...g, p1: target } : { ...g, p2: target };
  if (!g.bend) return next;
  const chord = sub(g.p2, g.p1);
  const l = len(chord);
  if (l < 1e-9) return { ...next, bend: midpoint(next.p1, next.p2) };
  const u = unit(chord);
  const offset = sub(g.bend, g.p1);
  const along = (offset.x * u.x + offset.y * u.y) / l;
  const across = (offset.x * -u.y + offset.y * u.x) / l;
  const nextChord = sub(next.p2, next.p1);
  return { ...next, bend: add(add(next.p1, mul(nextChord, along)), mul(normal(nextChord), across)) };
}

/** With Shift: the direction from `from` to `to` in steps of `step` degrees, keeping the length. */
export function constrainAngle(from: Point, to: Point, step = 15): Point {
  const vector = sub(to, from);
  const length = len(vector);
  const angle = Math.round((Math.atan2(vector.y, vector.x) * 180) / Math.PI / step) * step * (Math.PI / 180);
  return { x: from.x + Math.cos(angle) * length, y: from.y + Math.sin(angle) * length };
}
/** Length in millimetres and angle in degrees (0° to the right, counter-clockwise positive as on a protractor). */
export function lineMeasure(g: LineGeometry): { length: number; angle: number } {
  const vector = sub(g.p2, g.p1);
  const angle = Math.round(((-Math.atan2(vector.y, vector.x) * 180) / Math.PI) * 10) / 10;
  return { length: len(vector), angle: angle === -180 ? 180 : angle || 0 };
}

/** Dash pattern in millimetres. Round caps lengthen every dash by one stroke width, so the pattern makes room for them. */
export function strokeDash(dash: DashStyle, width: number, cap: LineCap): number[] | undefined {
  if (dash === "dotted") return [0.001, width * 2];
  if (dash === "dashed") return cap === "round" ? [width * 2, width * 3] : [width * 3, width * 2];
  return undefined;
}

/** One part of a drawn shape, in the frame of the element. */
export interface ShapePart {
  d: string;
  fill: string | null;
  stroke: string | null;
  width: number;
  dash?: number[];
  cap: LineCap;
  join: "miter" | "round";
}
/** Miter limit of every stroke in editor and PDF (the SVG default; the PDF default would be 10). */
export const MITER_LIMIT = 4;

/** What to draw for a shape element, in order: the area or line, then the arrowheads. */
export function shapeParts(element: ShapeLike): ShapePart[] {
  const width = element.stroke ? ptToMm(element.strokeWidth) : 0;
  const stroke = element.stroke && width > 0 ? element.stroke : null;
  const cap: LineCap = element.dash === "dotted" ? "round" : (element.cap ?? "butt");
  const dash = stroke ? strokeDash(element.dash, width, cap) : undefined;
  const nature = SHAPE_INFO[element.shape]?.nature ?? "area";
  if (nature === "line") {
    if (!stroke) return [];
    const art = lineArt(lineGeometry(element), width, element.arrowStart, element.arrowEnd);
    return [
      { d: art.d, fill: null, stroke, width, dash, cap, join: "round" },
      ...art.heads.map(head =>
        head.mode === "fill"
          ? { d: head.d, fill: stroke, stroke: null, width: 0, cap, join: head.join }
          : { d: head.d, fill: null, stroke, width, cap, join: head.join },
      ),
    ];
  }
  if (nature === "stroke")
    return stroke
      ? [{ d: wavePath(element.w, element.h, width), fill: null, stroke, width, dash, cap, join: "round" }]
      : [];
  return [
    {
      d:
        element.shape === "custom"
          ? fitPath(element.path ?? "", insetFrame(element.w, element.h, width), element.pathBox)
          : areaPath(element.shape, element.w, element.h, element.radius, width),
      fill: element.fill,
      stroke,
      width,
      dash,
      cap,
      join: "miter",
    },
  ];
}

/** Hit area of lines and the wave (their frame may be mostly empty); null for areas, whose whole frame counts. */
export function shapeHitPath(element: ShapeLike): string | null {
  const nature = SHAPE_INFO[element.shape]?.nature ?? "area";
  if (nature === "line") return lineCenterPath(lineGeometry(element));
  if (nature === "stroke") return wavePath(element.w, element.h, 0);
  return null;
}
