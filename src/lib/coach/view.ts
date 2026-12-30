import { coachFieldLayout } from "./field-layout";
import { PITCH_HEIGHT, PITCH_WIDTH, type CoachPiece, type CoachPlay } from "./model";
import { coachSport } from "./sports";

/**
 * A play stores its figures on a board of 1000 × 620 units. How that board is looked at is a separate step: the camera
 * places the field true to scale in a picture of any size, lengthwise or with the attack pointing up, and always
 * keeps every figure inside. Stored coordinates never change with it.
 */

/** Same order as SVG `matrix(a b c d e f)`. */
export type Matrix = readonly [number, number, number, number, number, number];
export type Point = { x: number; y: number };
export interface Inset {
  top: number;
  right: number;
  bottom: number;
  left: number;
}
export interface CoachView {
  width: number;
  height: number;
  /** Board units to picture units. */
  board: Matrix;
  /** Picture units to board units. */
  inverse: Matrix;
  /** Metres (yards for gridiron) to picture units; undefined on an empty board. */
  metric?: Matrix;
  /** Picture units per metre. */
  scale: number;
  /** The attack points up instead of right. */
  turned: boolean;
  /** Size of the figures in the picture. */
  figure: number;
  /** Seen from the stand, everything upright is drawn taller by this factor, because the tilt makes it shorter again. */
  rise?: number;
  /** The framed part of the field in picture units. */
  frame: { x: number; y: number; width: number; height: number };
}

export const applyMatrix = (m: Matrix, x: number, y: number): Point => ({
  x: m[0] * x + m[2] * y + m[4],
  y: m[1] * x + m[3] * y + m[5],
});
/** Direction and distance only, without the offset. */
export const applyLinear = (m: Matrix, x: number, y: number): Point => ({
  x: m[0] * x + m[2] * y,
  y: m[1] * x + m[3] * y,
});
export function composeMatrix(outer: Matrix, inner: Matrix): Matrix {
  const origin = applyMatrix(outer, inner[4], inner[5]);
  const right = applyLinear(outer, inner[0], inner[1]);
  const down = applyLinear(outer, inner[2], inner[3]);
  return [right.x, right.y, down.x, down.y, origin.x, origin.y];
}
export function invertMatrix([a, b, c, d, e, f]: Matrix): Matrix {
  const determinant = a * d - b * c || 1;
  return [
    d / determinant,
    -b / determinant,
    -c / determinant,
    a / determinant,
    (c * f - d * e) / determinant,
    (b * e - a * f) / determinant,
  ];
}

const isRoute = (piece: CoachPiece) => piece.x2 !== undefined && piece.y2 !== undefined;

export interface Span {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/**
 * Everything the camera has to keep in view, in board units. A line drawn across the whole field, like the line of
 * scrimmage, is understood without its ends: without `lines` the figures and their ways decide.
 */
function extent(play: Pick<CoachPlay, "frames">, lines = true): Span | null {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  const include = (x: number, y: number) => {
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  };
  for (const frame of play.frames)
    for (const piece of frame.items) {
      if (!lines && piece.kind === "line") continue;
      include(piece.x, piece.y);
      if (isRoute(piece)) include(piece.x2!, piece.y2!);
      if (piece.kind === "zone" || piece.kind === "ring")
        include(piece.x + (piece.width ?? 150), piece.y + (piece.height ?? 90));
    }
  return Number.isFinite(left) ? { left, top, right, bottom } : null;
}

/**
 * Players stand closer in a scrum than in a rondo: their size follows the tightest pairs of the play, down to `least`.
 * A small picture of two full teams (`figure` is the size it asks for) goes further, so the line-up can still be read.
 */
function crowding(play: Pick<CoachPlay, "frames">, matrix: Matrix, least: number, figure = 0) {
  const gaps: number[] = [];
  let most = 0;
  for (const frame of play.frames) {
    const players = frame.items
      .filter(piece => piece.kind === "attack" || piece.kind === "defence")
      .map(piece => applyLinear(matrix, piece.x, piece.y));
    most = Math.max(most, players.length);
    for (const [index, player] of players.entries()) {
      let nearest = Infinity;
      for (const [other, position] of players.entries())
        if (other !== index) nearest = Math.min(nearest, Math.hypot(position.x - player.x, position.y - player.y));
      if (Number.isFinite(nearest)) gaps.push(nearest);
    }
  }
  if (gaps.length < 4) return 1;
  gaps.sort((a, b) => a - b);
  const typical = gaps[Math.floor(gaps.length * 0.2)];
  const full = figure > 0 && most >= 14;
  return Math.min(1, Math.max(full ? 0.36 : least, typical / (full ? 42 * figure : 34)));
}

/** What one phase needs in the picture: its figures, their ways, and where they stand in the next phase. */
export function phaseSpan(play: Pick<CoachPlay, "frames">, index: number, view: CoachView): Span | null {
  const used = extent({ frames: play.frames.slice(index, index + 2) }, false);
  if (!used) return null;
  const [from, to] = [applyMatrix(view.board, used.left, used.top), applyMatrix(view.board, used.right, used.bottom)];
  return {
    left: Math.min(from.x, to.x),
    top: Math.min(from.y, to.y),
    right: Math.max(from.x, to.x),
    bottom: Math.max(from.y, to.y),
  };
}

export interface ViewOptions {
  width?: number;
  height?: number;
  inset?: Partial<Inset>;
  /** true: attack points up. Left out: whichever way shows the field larger. */
  turned?: boolean;
  /** Size of a figure in picture units per 46 units of a jersey. */
  figure?: number;
  /** For small pictures: the part of the field where the play happens instead of all of it. */
  close?: boolean;
  /** For a large picture: the same with this much room around the outermost figures, if it brings the play closer. */
  crop?: number;
}

type Range = readonly [number, number];
/** A stretch of the given length around the middle of `range`, kept on the field while it fits there. */
function stretch([from, to]: Range, length: number, [start, end]: Range): Range {
  const middle = (from + to) / 2;
  if (length >= end - start) return [(start + end - length) / 2, (start + end + length) / 2];
  const first = Math.min(Math.max(middle - length / 2, start), end - length);
  return [first, first + length];
}

export function coachView(
  play: Pick<CoachPlay, "sport" | "pitch" | "frames">,
  { width = PITCH_WIDTH, height = PITCH_HEIGHT, inset, turned, figure = 1.12, close, crop }: ViewOptions = {},
): CoachView {
  const { top = 14, right = 14, bottom = 14, left = 14 } = inset ?? {};
  const blank = play.pitch === "whiteboard";
  const layout = blank ? null : coachFieldLayout(coachSport(play), play.pitch);
  // Metres to board; an empty board is measured in its own units.
  const toBoard: Matrix = layout ? (layout.matrix as unknown as Matrix) : [1, 0, 0, 1, 0, 0];
  const fromBoard = invertMatrix(toBoard);
  let { x0, x1, y0, y1 } = layout ? layout.box : { x0: 0, x1: PITCH_WIDTH, y0: 0, y1: PITCH_HEIGHT };
  const cornersOf = (used: Span | null) =>
    used
      ? [
          applyMatrix(fromBoard, used.left, used.top),
          applyMatrix(fromBoard, used.right, used.top),
          applyMatrix(fromBoard, used.left, used.bottom),
          applyMatrix(fromBoard, used.right, used.bottom),
        ]
      : [];
  const corners = cornersOf(extent(play));
  if (layout) {
    const pad = layout.field.margin * 0.62;
    for (const metres of corners) {
      x0 = Math.min(x0, metres.x - pad);
      x1 = Math.max(x1, metres.x + pad);
      y0 = Math.min(y0, metres.y - pad);
      y1 = Math.max(y1, metres.y + pad);
    }
  }
  const roomX = Math.max(40, width - left - right);
  const roomY = Math.max(40, height - top - bottom);
  const fit = (stands: boolean) =>
    stands ? Math.min(roomX / (y1 - y0), roomY / (x1 - x0)) : Math.min(roomX / (x1 - x0), roomY / (y1 - y0));
  const whole = blank || play.pitch === "full" || play.pitch === "doubles" || play.pitch === "service";
  let up = turned ?? fit(true) > fit(false) * (whole ? 1.04 : 0.9);
  const needed = close || crop !== undefined ? cornersOf(extent(play, false)) : [];
  if (needed.length) {
    const rangeOf = (values: number[]): Range => [Math.min(...values), Math.max(...values)];
    const [inX, inY] = [rangeOf(needed.map(({ x }) => x)), rangeOf(needed.map(({ y }) => y))];
    // Enough of the lines to know where one is, and room for the bodies around the outermost points.
    const least = Math.max(x1 - x0, y1 - y0) * (close ? 0.46 : 0.34);
    const share = (room: number) => (crop === undefined ? 1 / 1.34 : Math.max(0.4, 1 - (2 * crop) / room));
    /** Metres along the field, their ratio to those across it, and picture units per metre, lying or standing. */
    const near = (stands: boolean) => {
      const [along, across] = stands ? [roomY, roomX] : [roomX, roomY];
      const ratio = along / across;
      const metres = Math.max(
        (inX[1] - inX[0]) / share(along),
        ((inY[1] - inY[0]) / share(across)) * ratio,
        least * Math.min(1, ratio),
      );
      return { metres, ratio, scale: along / metres };
    };
    // A large picture lies the way the whole field would, so that nobody has to think about it twice.
    const next =
      turned ??
      (close ? near(true).scale > near(false).scale * 1.12 : near(!up).scale > near(up).scale * 1.25 ? !up : up);
    const { metres, ratio, scale } = near(next);
    if (close || scale > fit(up) * 1.08) {
      up = next;
      [x0, x1] = stretch(inX, metres, [x0, x1]);
      [y0, y1] = stretch(inY, metres / ratio, [y0, y1]);
    }
  }
  const scale = fit(up);
  const spanX = (up ? y1 - y0 : x1 - x0) * scale;
  const spanY = (up ? x1 - x0 : y1 - y0) * scale;
  const x = left + (roomX - spanX) / 2;
  const y = top + (roomY - spanY) / 2;
  const metric: Matrix = up
    ? [0, -scale, scale, 0, x - y0 * scale, y + x1 * scale]
    : [scale, 0, 0, scale, x - x0 * scale, y - y0 * scale];
  const board = composeMatrix(metric, fromBoard);
  return {
    width,
    height,
    board,
    inverse: invertMatrix(board),
    metric: layout ? metric : undefined,
    scale,
    turned: up,
    // Whoever only watches wants to read the numbers; whoever draws has to get hold of every single shirt.
    figure: figure * crowding(play, board, crop === undefined ? 0.68 : 0.85, close ? figure : 0),
    frame: { x, y, width: spanX, height: spanY },
  };
}
