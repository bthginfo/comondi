import { coachFieldLayout } from "./field-layout";
import {
  movesBetweenPhases,
  PITCH_HEIGHT,
  PITCH_WIDTH,
  type CoachFrame,
  type CoachKind,
  type CoachPiece,
  type CoachPlay,
} from "./model";
import { coachSport, keeperGoals } from "./sports";
import { applyMatrix, invertMatrix, type Matrix } from "./view";

/**
 * Drawing instead of setting values: a stroke becomes an arrow, and the arrow becomes what happens next. All functions
 * return a new play in board units and leave the given one alone, so every stroke is one step of undo.
 */
export type BoardPoint = { x: number; y: number };
const edge = 6;
const round = (value: number) => Math.round(value * 10) / 10;
export const boardPoint = ({ x, y }: BoardPoint): BoardPoint => ({
  x: round(Math.min(PITCH_WIDTH - edge, Math.max(edge, x))),
  y: round(Math.min(PITCH_HEIGHT - edge, Math.max(edge, y))),
});
const gap = (a: BoardPoint, b: BoardPoint) => Math.hypot(a.x - b.x, a.y - b.y);
const isPlayer = (piece: CoachPiece) => piece.kind === "attack" || piece.kind === "defence";
const isRoute = (kind: CoachKind) => kind === "run" || kind === "pass" || kind === "kick";

export const MAX_PIECES = 100;
export const MAX_PHASES = 24;
/** A ball this close belongs to the player; the same distance as in motion.ts. */
const carried = 44;
const linked = 9;

/**
 * The arrow behind a freehand line: from its start to its end with one even bend. The bend is the best fit through all
 * points, so a shaky line and a quick flick both give the curve that was meant.
 */
export function fitStroke(points: readonly BoardPoint[]): { x2: number; y2: number; curve: number } {
  const start = points[0] ?? { x: 0, y: 0 };
  const end = points.at(-1) ?? start;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const length = Math.hypot(dx, dy);
  if (length < 1) return { x2: end.x, y2: end.y, curve: 0 };
  let sum = 0;
  let weight = 0;
  for (const point of points) {
    const t = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / length ** 2));
    const across = ((point.y - start.y) * dx - (point.x - start.x) * dy) / length;
    const share = 2 * t * (1 - t);
    sum += across * share;
    weight += share ** 2;
  }
  const bend = weight ? sum / weight : 0;
  // A bend one cannot see is a straight line; more than the board stores is a loop nobody runs.
  const visible = Math.abs(bend) < Math.max(9, length * 0.07) ? 0 : bend;
  return { x2: end.x, y2: end.y, curve: Math.round(Math.max(-250, Math.min(250, visible))) };
}

const withFrame = (play: CoachPlay, index: number, change: (frame: CoachFrame) => CoachFrame): CoachPlay => ({
  ...play,
  frames: play.frames.map((frame, at) => (at === index ? change(frame) : frame)),
});

/** The player who has the ball in this phase. */
export function ballCarrier(items: readonly CoachPiece[], ball: BoardPoint): CoachPiece | undefined {
  let nearest = carried;
  let result: CoachPiece | undefined;
  for (const piece of items) {
    if (!isPlayer(piece)) continue;
    const distance = gap(piece, ball);
    if (distance >= nearest) continue;
    nearest = distance;
    result = piece;
  }
  return result;
}

/** The figure an arrow starts from: a run belongs to a player, a pass or a shot to the ball. */
export function routeMover(items: readonly CoachPiece[], route: CoachPiece): CoachPiece | undefined {
  return items.find(
    item => (route.kind === "run" ? isPlayer(item) : item.kind === "ball") && gap(item, route) <= linked,
  );
}

/** An arrow leads to where its figure stands in the next phase, also when that place is moved afterwards. */
function retarget(before: readonly CoachFrame[], after: CoachFrame[]): CoachFrame[] {
  return after.map((frame, at) => {
    const was = before[at + 1]?.items;
    const now = after[at + 1]?.items;
    if (!was || !now || was === now) return frame;
    let changed = false;
    const items = frame.items.map(route => {
      if (!isRoute(route.kind) || route.x2 === undefined) return route;
      const end = { x: route.x2, y: route.y2 ?? route.y };
      const mover = routeMover(frame.items, route);
      const old = was.find(item => (mover ? item.id === mover.id : !isRoute(item.kind) && gap(item, end) <= linked));
      const next = old && now.find(item => item.id === old.id);
      if (!old || !next || gap(old, end) > carried || gap(old, next) < 0.05) return route;
      changed = true;
      const to = boardPoint({ x: end.x + next.x - old.x, y: end.y + next.y - old.y });
      return { ...route, x2: to.x, y2: to.y };
    });
    return changed ? { ...frame, items } : frame;
  });
}

/**
 * Moves a piece from a phase onwards. Later phases follow as long as the piece had not been moved there itself; a ball
 * at the player's feet comes along.
 */
function relocate(frames: CoachFrame[], from: number, id: string, to: BoardPoint): CoachFrame[] {
  const start = frames[from]?.items.find(item => item.id === id);
  if (!start) return frames;
  const old = { x: start.x, y: start.y };
  const delta = { x: to.x - old.x, y: to.y - old.y };
  let following = true;
  const moved = frames.map((frame, index) => {
    if (index < from || !following) return frame;
    const piece = frame.items.find(item => item.id === id);
    if (!piece || gap(piece, old) > 0.5) {
      following = false;
      return frame;
    }
    const balls = isPlayer(piece)
      ? frame.items.filter(item => item.kind === "ball" && ballCarrier(frame.items, item)?.id === id)
      : [];
    // Arrows stay tied to what they start from: a run to the player, a pass to the ball at his feet.
    const follows = (item: CoachPiece) =>
      balls.includes(item) ||
      (isRoute(item.kind) &&
        (gap(item, old) <= linked || (item.kind !== "run" && balls.some(ball => gap(item, ball) <= linked))));
    return {
      ...frame,
      items: frame.items.map(item => {
        if (item.id === id) return { ...item, ...to };
        return follows(item) ? { ...item, ...boardPoint({ x: item.x + delta.x, y: item.y + delta.y }) } : item;
      }),
    };
  });
  return retarget(frames, moved);
}

/** A figure put somewhere else by hand. Arrows that led to it in the phase before now lead to the new place. */
export function movePiece(play: CoachPlay, index: number, id: string, target: BoardPoint): CoachPlay {
  const piece = play.frames[index]?.items.find(item => item.id === id);
  if (!piece) return play;
  const to = boardPoint(target);
  if (gap(piece, to) < 0.05) return play;
  if (movesBetweenPhases(piece.kind)) return { ...play, frames: relocate(play.frames, index, id, to) };
  const put = (frame: CoachFrame): CoachFrame => ({
    ...frame,
    items: frame.items.map(item => (item.id === id ? { ...item, ...to } : item)),
  });
  return { ...play, frames: retarget(play.frames, withFrame(play, index, put).frames) };
}

export interface Movement {
  kind: "run" | "pass" | "kick";
  end: BoardPoint;
  curve: number;
}
export interface Ids {
  route: string;
  phase: string;
}

/** Where a pass is caught: the nearest player at the end of the line, a rival included, in the phase that follows. */
export function receiver(play: CoachPlay, index: number, end: BoardPoint, reach = 58): CoachPiece | undefined {
  const items = (play.frames[index + 1] ?? play.frames[index])?.items ?? [];
  let nearest = reach;
  let result: CoachPiece | undefined;
  for (const piece of items) {
    if (!isPlayer(piece)) continue;
    const distance = gap(piece, end);
    if (distance >= nearest) continue;
    nearest = distance;
    result = piece;
  }
  return result;
}

/**
 * Puts a movement into the play: the arrow into this phase, the new position into the next one. Without a next phase
 * one is created, so the first stroke already gives something to play.
 */
export function addMovement(
  play: CoachPlay,
  index: number,
  id: string,
  { kind, end, curve }: Movement,
  ids: Ids,
  phaseTitle: (number: number) => string,
): CoachPlay {
  const frame = play.frames[index];
  const piece = frame?.items.find(item => item.id === id);
  if (!frame || !piece) return play;
  let target = boardPoint(end);
  if (piece.kind === "ball" && kind === "pass") {
    const player = receiver(play, index, target);
    // The ball arrives at the feet, on the side it comes from.
    if (player) {
      const distance = gap(piece, player) || 1;
      target = boardPoint({
        x: player.x + ((piece.x - player.x) / distance) * 10,
        y: player.y + ((piece.y - player.y) / distance) * 10,
      });
    }
  }
  const route: CoachPiece = {
    id: ids.route,
    kind,
    x: piece.x,
    y: piece.y,
    x2: target.x,
    y2: target.y,
    label: "",
    ...(curve ? { curve } : {}),
  };
  // One movement per figure and phase: drawing again corrects the first line.
  const previous = frame.items.find(
    item =>
      isRoute(item.kind) &&
      gap(item, piece) <= linked &&
      (piece.kind === "ball" ? item.kind !== "run" : item.kind === "run"),
  );
  const items = frame.items.filter(item => item !== previous);
  if (items.length >= MAX_PIECES) return play;
  let { frames } = withFrame(play, index, entry => ({ ...entry, items }));
  const drawn = (result: CoachFrame[]) =>
    withFrame({ ...play, frames: result }, index, entry => ({ ...entry, items: [...entry.items, route] }));
  if (!frames[index + 1]) {
    if (frames.length >= MAX_PHASES) return drawn(frames);
    frames = [
      ...frames,
      {
        id: ids.phase,
        title: phaseTitle(index + 2),
        notes: "",
        seconds: frame.seconds,
        items: items.filter(item => !isRoute(item.kind)),
      },
    ];
  }
  if (!frames[index + 1].items.some(item => item.id === id))
    frames = frames.map((entry, at) => (at === index + 1 ? { ...entry, items: [...entry.items, piece] } : entry));
  // The new arrow comes last: it already ends where the figure arrives.
  return drawn(relocate(frames, index + 1, id, target));
}

/* ---------- Shapes: arrows and zones taken by hand ---------------------------------------------------------------- */

const within = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value));

/** Moves a whole arrow, zone or figure and keeps all of it on the board. */
export function shiftPiece(piece: CoachPiece, dx: number, dy: number): CoachPiece {
  const xs = [piece.x, piece.x2 ?? piece.x + (piece.width ?? 0)];
  const ys = [piece.y, piece.y2 ?? piece.y + (piece.height ?? 0)];
  const across = within(dx, Math.min(0, edge - Math.min(...xs)), Math.max(0, PITCH_WIDTH - edge - Math.max(...xs)));
  const down = within(dy, Math.min(0, edge - Math.min(...ys)), Math.max(0, PITCH_HEIGHT - edge - Math.max(...ys)));
  return {
    ...piece,
    x: round(piece.x + across),
    y: round(piece.y + down),
    ...(piece.x2 !== undefined && { x2: round(piece.x2 + across) }),
    ...(piece.y2 !== undefined && { y2: round(piece.y2 + down) }),
  };
}

export const ZONE = { width: 150, height: 90, ring: 112, min: 26 };
/** Corners in the order top left, top right, bottom right, bottom left (as the board is stored). */
export function areaCorners(piece: CoachPiece): BoardPoint[] {
  const { x, y, width = ZONE.width, height = ZONE.height } = piece;
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}
/** The rectangle between two fingers. */
export function areaBetween(first: BoardPoint, second: BoardPoint) {
  const [a, b] = [boardPoint(first), boardPoint(second)];
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: round(Math.max(ZONE.min, Math.abs(a.x - b.x))),
    height: round(Math.max(ZONE.min, Math.abs(a.y - b.y))),
  };
}
/** Pulls one corner; the opposite one stays where it is. */
export const resizeArea = (piece: CoachPiece, corner: number, to: BoardPoint): CoachPiece => ({
  ...piece,
  ...areaBetween(areaCorners(piece)[(corner + 2) % 4], to),
});

/** The middle of an arrow, where it is bent. */
export function routeMiddle(route: CoachPiece): BoardPoint {
  const { x, y, x2 = x, y2 = y, curve = 0 } = route;
  const length = Math.hypot(x2 - x, y2 - y) || 1;
  return { x: (x + x2) / 2 - ((y2 - y) / length) * (curve / 2), y: (y + y2) / 2 + ((x2 - x) / length) * (curve / 2) };
}
/** The bend that brings the middle of an arrow to this point; nearly straight becomes straight. */
export function bendTo(route: CoachPiece, to: BoardPoint): number {
  const { x, y, x2 = x, y2 = y } = route;
  const length = Math.hypot(x2 - x, y2 - y) || 1;
  const across = (to.x - (x + x2) / 2) * (-(y2 - y) / length) + (to.y - (y + y2) / 2) * ((x2 - x) / length);
  return Math.abs(across) < 6 ? 0 : Math.round(within(across * 2, -250, 250));
}

/** An arrow taken by its head, or turned from a pass into a shot. The figure it moves arrives where it now points. */
export function aimRoute(
  play: CoachPlay,
  index: number,
  route: CoachPiece,
  { kind, end, curve }: Movement,
  ids: Ids,
  phaseTitle: (number: number) => string,
): CoachPlay {
  const frame = play.frames[index];
  if (!frame?.items.some(item => item.id === route.id)) return play;
  const change = (item: CoachPiece, to: BoardPoint): CoachPiece => {
    const next: CoachPiece = { ...route, kind, x: item.x, y: item.y, x2: to.x, y2: to.y };
    if (curve) next.curve = curve;
    else delete next.curve;
    return next;
  };
  const mover = kind === "run" || kind === "pass" || kind === "kick" ? routeMover(frame.items, route) : undefined;
  if (!mover) return changePiece(play, index, change(route, boardPoint(end)));
  const next = addMovement(play, index, mover.id, { kind, end, curve }, { ...ids, route: route.id }, phaseTitle);
  // The new arrow keeps the name, the colour and the place in the order of the old one.
  const at = frame.items.findIndex(item => item.id === route.id);
  return withFrame(next, index, entry => {
    const drawn = entry.items.find(item => item.id === route.id);
    if (!drawn) return entry;
    const others = entry.items.filter(item => item.id !== route.id);
    const kept = change(drawn, { x: drawn.x2 ?? drawn.x, y: drawn.y2 ?? drawn.y });
    return { ...entry, items: [...others.slice(0, at), kept, ...others.slice(at)] };
  });
}

/** A new figure stands in this phase and in all later ones; arrows, zones and texts belong to one phase. */
export function placePiece(play: CoachPlay, index: number, piece: CoachPiece): CoachPlay {
  const stays = movesBetweenPhases(piece.kind);
  return {
    ...play,
    frames: play.frames.map((frame, at) =>
      (at === index || (stays && at > index)) && frame.items.length < MAX_PIECES
        ? { ...frame, items: [...frame.items, piece] }
        : frame,
    ),
  };
}

/** Number, colour and name belong to the figure, everything else to the phase. */
export function changePiece(play: CoachPlay, index: number, piece: CoachPiece): CoachPlay {
  const before = play.frames[index]?.items.find(item => item.id === piece.id);
  if (!before) return play;
  const identity = movesBetweenPhases(piece.kind) && (before.label !== piece.label || before.tone !== piece.tone);
  const change = (item: CoachPiece): CoachPiece => {
    const next = { ...item, label: piece.label, tone: piece.tone };
    if (!piece.tone) delete next.tone;
    return next;
  };
  return {
    ...play,
    frames: play.frames.map((frame, at) => {
      if (at === index) return { ...frame, items: frame.items.map(item => (item.id === piece.id ? piece : item)) };
      if (!identity) return frame;
      return { ...frame, items: frame.items.map(item => (item.id === piece.id ? change(item) : item)) };
    }),
  };
}

/** Takes a figure off the board from this phase on. An arrow takes its movement with it. */
export function removePiece(play: CoachPlay, index: number, id: string, onlyHere = false): CoachPlay {
  const piece = play.frames[index]?.items.find(item => item.id === id);
  if (!piece) return play;
  const drop = (frame: CoachFrame): CoachFrame => ({ ...frame, items: frame.items.filter(item => item.id !== id) });
  if (isRoute(piece.kind)) {
    const next = withFrame(play, index, drop);
    const mover = routeMover(play.frames[index].items, piece);
    const later = mover && play.frames[index + 1]?.items.find(item => item.id === mover.id);
    if (!mover || !later || gap(later, { x: piece.x2 ?? piece.x, y: piece.y2 ?? piece.y }) > carried) return next;
    return { ...next, frames: relocate(next.frames, index + 1, mover.id, { x: mover.x, y: mover.y }) };
  }
  if (onlyHere || !movesBetweenPhases(piece.kind)) return withFrame(play, index, drop);
  return { ...play, frames: play.frames.map((frame, at) => (at >= index ? drop(frame) : frame)) };
}

/** Whether this is where a goalkeeper stands. */
function inGoal(play: CoachPlay, at: BoardPoint) {
  const keeping = keeperGoals[coachSport(play)];
  if (!keeping || play.pitch === "whiteboard") return false;
  const { matrix } = coachFieldLayout(coachSport(play), play.pitch);
  const { x, y } = applyMatrix(invertMatrix(matrix as unknown as Matrix), at.x, at.y);
  return keeping.goals.some(([goalX, goalY]) => Math.hypot(goalX - x, goalY - y) <= keeping.reach);
}
/**
 * The lowest number of this team that is not on the board yet. In sports with a goalkeeper the 1 is kept for whoever is
 * put into the goal.
 */
export function nextNumber(play: CoachPlay, index: number, kind: "attack" | "defence", at?: BoardPoint): string {
  const taken = new Set(
    (play.frames[index]?.items ?? [])
      .filter(item => item.kind === kind)
      .map(item => Number.parseInt(item.label, 10))
      .filter(Number.isFinite),
  );
  let number = coachSport(play) in keeperGoals && !(at && inGoal(play, at)) ? 2 : 1;
  while (taken.has(number)) number++;
  return String(number);
}

/** Another one of the same kind right beside it. Two players never share a number. */
export function copyPiece(play: CoachPlay, index: number, piece: CoachPiece, id: string): CoachPiece {
  const copy = { ...shiftPiece(piece, 26, 22), id };
  return piece.kind === "attack" || piece.kind === "defence"
    ? { ...copy, label: nextNumber(play, index, piece.kind) }
    : copy;
}

/** Everything a phase hands on to the next one: figures at the place they moved to, without the arrows. */
export function followingPhase(play: CoachPlay, index: number, id: string, title: string): CoachFrame {
  const frame = play.frames[index];
  const next: CoachFrame = { id, title, notes: "", seconds: frame.seconds, items: [] };
  next.items = frame.items
    .filter(item => !isRoute(item.kind))
    .map(item => {
      if (!movesBetweenPhases(item.kind)) return item;
      const route = frame.items.find(
        other =>
          isRoute(other.kind) &&
          other.x2 !== undefined &&
          gap(other, item) <= linked &&
          (item.kind === "ball" ? other.kind !== "run" : isPlayer(item) && other.kind === "run"),
      );
      return route ? { ...item, x: route.x2!, y: route.y2 ?? item.y } : item;
    });
  return next;
}
