"use client";

import { Scan } from "lucide-react";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from "react";
import { zoomAt, type Lens } from "@/lib/coach/camera";
import {
  addMovement,
  aimRoute,
  areaBetween,
  areaCorners,
  bendTo,
  boardPoint,
  changePiece,
  fitStroke,
  movePiece,
  nextNumber,
  placePiece,
  receiver,
  resizeArea,
  routeMiddle,
  routeMover,
  shiftPiece,
  ZONE,
  type BoardPoint,
  type Ids,
  type Movement,
} from "@/lib/coach/draw";
import { isAreaKind, isArrowKind, isPlayerKind } from "@/lib/coach/figures";
import { movesBetweenPhases, PITCH_HEIGHT, PITCH_WIDTH, type CoachPiece, type CoachPlay } from "@/lib/coach/model";
import { coachSport } from "@/lib/coach/sports";
import { applyLinear, applyMatrix, invertMatrix, type Point } from "@/lib/coach/view";
import board from "./board.module.css";
import { CoachStage, useStageVersion, type CoachStageProps, type Stage } from "./coach-stage";
import { coachText, pieceName } from "./coach-ui";
import type { CoachKind, CoachLocale } from "./coach-ui";

/** `draw` starts at whatever lies under the finger: a player runs, the ball is passed, free ground becomes a zone. */
export type CoachTool = "select" | "draw" | CoachKind;
export interface BoardStep {
  /** Changes with the same key become one step of undo. */
  group?: string;
  /** What is selected afterwards. */
  select?: string | null;
  /** A movement was drawn: it runs once, so one sees what it does. */
  preview?: boolean;
  /** Something with a text was placed: the cursor belongs into its field. */
  write?: boolean;
}
export type BoardUpdate = (change: (play: CoachPlay) => CoachPlay, step?: BoardStep) => void;
/** One figure waits for the point it goes to: chosen with a tap, drawn with a finger or set with the arrow keys. */
export interface CoachPen {
  id: string;
  kind: Movement["kind"];
}

type Grip = "piece" | "end" | "bend" | "body" | number;
type Task =
  | { do: "move"; piece: CoachPiece; grip: Grip }
  | { do: "draw"; piece: CoachPiece; kind: Movement["kind"] }
  | { do: "arrow"; kind: CoachKind }
  | { do: "area"; kind: "zone" | "ring" }
  | { do: "place"; kind: CoachKind }
  | { do: "pan"; lens: Lens }
  | { do: "rest" };
interface Press {
  pointer: number;
  slop: number;
  start: Point;
  at: Point;
  /** From the finger to the point on the ground it holds, in pixels. */
  offset: Point;
  origin: BoardPoint;
  stroke: BoardPoint[];
  trace: Point[];
  moved: boolean;
  /** A finger that rested: its details open when it lifts, unless it has carried the element away. */
  rested?: boolean;
  task: Task;
  hit: CoachPiece | null;
  ids: Ids;
  shown: CoachPiece[];
}
interface Pair {
  mode: "zoom" | "area";
  lens: Lens;
  distance: number;
  centre: Point;
}

const reach = { touch: 26, mouse: 15 };
const phaseTitle = (number: number) => "Phase " + number;
const newIds = (): Ids => ({ route: crypto.randomUUID(), phase: crypto.randomUUID() });
const ballKind = (piece: CoachPiece): Movement["kind"] => (piece.kind === "ball" ? "pass" : "run");
/** Hidden arrows are not taken by accident. */
const reachable = (items: CoachPiece[], routes = true) =>
  routes ? items : items.filter(piece => !isArrowKind(piece.kind));
const middleOf = (piece: CoachPiece): BoardPoint =>
  isArrowKind(piece.kind)
    ? routeMiddle(piece)
    : isAreaKind(piece.kind)
      ? { x: piece.x + (piece.width ?? ZONE.width) / 2, y: piece.y + (piece.height ?? ZONE.height) / 2 }
      : piece;

function newPiece(kind: CoachKind, at: BoardPoint, play: CoachPlay, phase: number, locale: CoachLocale): CoachPiece {
  const piece: CoachPiece = { id: crypto.randomUUID(), kind, ...boardPoint(at), label: "" };
  if (kind === "attack" || kind === "defence") return { ...piece, label: nextNumber(play, phase, kind, at) };
  if (kind === "label") return { ...piece, label: coachText(locale, "Hinweis", "Note") };
  if (kind === "zone" || kind === "ring") {
    const [width, height] = kind === "ring" ? [ZONE.ring, ZONE.ring] : [ZONE.width, ZONE.height];
    return shiftPiece({ ...piece, x: at.x - width / 2, y: at.y - height / 2, width, height }, 0, 0);
  }
  return piece;
}

/** Points along an arrow, in board units. */
function routeLine(route: CoachPiece, steps = 22): BoardPoint[] {
  const { x, y, x2 = x, y2 = y } = route;
  const middle = routeMiddle(route);
  const control = { x: 2 * middle.x - (x + x2) / 2, y: 2 * middle.y - (y + y2) / 2 };
  return Array.from({ length: steps + 1 }, (_, index) => {
    const t = index / steps;
    const [a, b, c] = [(1 - t) ** 2, 2 * (1 - t) * t, t * t];
    return { x: a * x + b * control.x + c * x2, y: a * y + b * control.y + c * y2 };
  });
}
function gapToLine(point: Point, line: Point[]) {
  let nearest = Infinity;
  for (let index = 1; index < line.length; index++) {
    const [a, b] = [line[index - 1], line[index]];
    const [dx, dy] = [b.x - a.x, b.y - a.y];
    const share = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
    nearest = Math.min(nearest, Math.hypot(point.x - a.x - dx * share, point.y - a.y - dy * share));
  }
  return nearest;
}

export interface CoachCanvasProps extends Omit<
  CoachStageProps,
  "index" | "stage" | "moving" | "children" | "onSelect" | "onToggle"
> {
  phase: number;
  moving: boolean;
  /** What moves is only the short run after a stroke: a touch ends it and counts as the next step. */
  brief?: boolean;
  tool: CoachTool;
  setTool: (tool: CoachTool) => void;
  selectedId: string | null;
  select: (id: string | null) => void;
  update: BoardUpdate;
  /** A tap on the field while the play runs. */
  stop: () => void;
  toggle: () => void;
  remove: () => void;
  goPhase?: (delta: -1 | 1) => void;
  openDetails?: () => void;
  /** The field was touched: whatever plays on its own ends now. */
  onTouch?: () => void;
  stage: Stage;
  pen?: CoachPen | null;
  setPen?: (pen: CoachPen | null) => void;
  /** Tools for the selected element, placed next to it. */
  bar?: ReactNode;
}

export function CoachCanvas({
  play,
  phase,
  moving,
  brief = false,
  tool,
  setTool,
  selectedId,
  select,
  update,
  stop,
  toggle,
  remove,
  goPhase,
  openDetails,
  onTouch,
  stage,
  pen = null,
  setPen,
  bar,
  locale,
  ...view
}: CoachCanvasProps) {
  const t = (de: string, en: string) => coachText(locale, de, en);
  const sport = coachSport(play);
  const frame = play.frames[phase] ?? play.frames[0];
  useStageVersion(stage);
  const [live, setLive] = useState<CoachPiece[] | null>(null);
  const [gesture, setGesture] = useState<"move" | "draw" | "area" | "zoom" | null>(null);
  /** Where the arrow keys are: the place for the next figure or the end of the arrow that is being drawn. */
  const [aim, setAim] = useState<BoardPoint | null>(null);
  const [caught, setCaught] = useState<string | null>(null);
  /** The arrow keys carry the selected element instead of walking on to the next one. */
  const [held, setHeld] = useState(false);
  const [said, setSaid] = useState("");
  const press = useRef<Press | null>(null);
  const pair = useRef<Pair | null>(null);
  const fingers = useRef(new Map<number, Point>());
  const waiting = useRef(0);
  const hovering = useRef<Point | null>(null);
  const ink = useRef<SVGPathElement>(null);
  const place = useRef<HTMLDivElement>(null);
  const typed = useRef({ id: "", text: "", at: 0 });
  const help = useId();

  const items = live ?? frame.items;
  const selected = moving ? undefined : items.find(piece => piece.id === selectedId);
  const penPiece = pen && !moving ? frame.items.find(piece => piece.id === pen.id) : undefined;
  const { routes } = view;
  const latest = useRef({
    play,
    phase,
    tool,
    selectedId,
    pen: penPiece ? pen : null,
    moving,
    aim,
    held,
    locale,
    routes,
  });
  useLayoutEffect(() => {
    latest.current = { play, phase, tool, selectedId, pen: penPiece ? pen : null, moving, aim, held, locale, routes };
  });

  const seen = useCallback((points: BoardPoint[]) => points.map(({ x, y }) => stage.project(x, y)), [stage]);
  const fromWindow = useCallback(
    (point: Point): Point => {
      const box = stage.root?.getBoundingClientRect();
      return { x: point.x - (box?.left ?? 0), y: point.y - (box?.top ?? 0) };
    },
    [stage],
  );

  /* ---------- What lies under the finger ------------------------------------------------------------------------- */

  const pick = useCallback(
    (at: Point, touch: boolean): { piece: CoachPiece; grip: Grip } | null => {
      const { play, phase, selectedId, routes } = latest.current;
      const all = reachable(play.frames[phase]?.items ?? [], routes);
      const point = fromWindow(at);
      const near = touch ? reach.touch : reach.mouse;
      const own = all.find(piece => piece.id === selectedId);
      if (own && (isArrowKind(own.kind) || isAreaKind(own.kind))) {
        const grips: [Grip, BoardPoint][] = isArrowKind(own.kind)
          ? [
              ["end", { x: own.x2 ?? own.x, y: own.y2 ?? own.y }],
              ["bend", routeMiddle(own)],
            ]
          : areaCorners(own).map((corner, index) => [index, corner]);
        let best: { grip: Grip; gap: number } | null = null;
        for (const [grip, corner] of grips) {
          const handle = stage.project(corner.x, corner.y);
          const gap = Math.hypot(handle.x - point.x, handle.y - point.y);
          if (gap <= near && gap < (best?.gap ?? Infinity)) best = { grip, gap };
        }
        if (best) return { piece: own, grip: best.grip };
      }
      let found: CoachPiece | null = null;
      let nearest = 1;
      for (const piece of all) {
        if (isArrowKind(piece.kind) || isAreaKind(piece.kind)) continue;
        const anchor = stage.anchor(piece, all);
        const wide = Math.max(anchor.radius, near);
        // The ball lies on top and is small: it wins against the shirt behind it.
        const gap = Math.hypot(anchor.x - point.x, anchor.y - point.y) / wide - (piece.kind === "ball" ? 0.24 : 0);
        if (gap <= nearest) {
          nearest = gap;
          found = piece;
        }
      }
      if (found) return { piece: found, grip: "piece" };
      let close = touch ? 18 : 11;
      for (const piece of all) {
        if (!isArrowKind(piece.kind)) continue;
        const gap = gapToLine(point, seen(routeLine(piece)));
        if (gap <= close) {
          close = gap;
          found = piece;
        }
      }
      if (found) return { piece: found, grip: "piece" };
      const here = stage.locate(at.x, at.y);
      for (const piece of all) {
        if (!isAreaKind(piece.kind)) continue;
        const { x, y, width = ZONE.width, height = ZONE.height } = piece;
        const inside =
          piece.kind === "ring"
            ? ((here.x - x - width / 2) / (width / 2)) ** 2 + ((here.y - y - height / 2) / (height / 2)) ** 2 <= 1.06
            : here.x >= x - 4 && here.x <= x + width + 4 && here.y >= y - 4 && here.y <= y + height + 4;
        if (inside) found = piece;
      }
      return found ? { piece: found, grip: "piece" } : null;
    },
    [fromWindow, seen, stage],
  );

  /* ---------- What a movement of the hand does ------------------------------------------------------------------- */

  const moved = useCallback((current: CoachPlay, now: Press, here: BoardPoint): CoachPlay => {
    if (now.task.do !== "move") return current;
    const { phase } = latest.current;
    const { piece, grip } = now.task;
    if (grip === "end")
      return aimRoute(
        current,
        phase,
        piece,
        { kind: piece.kind as Movement["kind"], end: here, curve: piece.curve ?? 0 },
        now.ids,
        phaseTitle,
      );
    if (grip === "bend" || grip === "body") {
      const middle = routeMiddle(piece);
      const to = grip === "bend" ? here : { x: middle.x + here.x - now.origin.x, y: middle.y + here.y - now.origin.y };
      const next = { ...piece, curve: bendTo(piece, to) };
      if (!next.curve) delete (next as CoachPiece).curve;
      return changePiece(current, phase, next);
    }
    if (typeof grip === "number") return changePiece(current, phase, resizeArea(piece, grip, here));
    if (isArrowKind(piece.kind) || isAreaKind(piece.kind))
      return changePiece(current, phase, shiftPiece(piece, here.x - now.origin.x, here.y - now.origin.y));
    return movePiece(current, phase, piece.id, here);
  }, []);

  const finger = useCallback((now: Press) => stage.locate(now.at.x + now.offset.x, now.at.y + now.offset.y), [stage]);
  /** The arrow, zone or figure that would result from letting go now. */
  const outcome = useCallback(
    (now: Press): { piece: CoachPiece; catcher?: CoachPiece } | null => {
      const { play, phase, locale } = latest.current;
      const here = finger(now);
      const { task } = now;
      if (task.do === "draw") {
        const stroke = fitStroke([task.piece, ...now.stroke]);
        const end = boardPoint({ x: stroke.x2, y: stroke.y2 });
        const catcher = task.kind === "pass" ? receiver(play, phase, end) : undefined;
        const to = catcher ?? end;
        return {
          catcher,
          piece: {
            id: now.ids.route,
            kind: task.kind,
            x: task.piece.x,
            y: task.piece.y,
            x2: to.x,
            y2: to.y,
            curve: stroke.curve,
            label: "",
          },
        };
      }
      if (task.do === "arrow") {
        const from = boardPoint(now.origin);
        const stroke = fitStroke([from, ...now.stroke]);
        const end = boardPoint({ x: stroke.x2, y: stroke.y2 });
        const curve = task.kind === "line" ? 0 : stroke.curve;
        return {
          piece: {
            id: now.ids.route,
            kind: task.kind,
            ...from,
            x2: end.x,
            y2: end.y,
            label: "",
            ...(curve && { curve }),
          },
        };
      }
      if (task.do === "area")
        return { piece: { id: now.ids.route, kind: task.kind, label: "", ...areaBetween(now.origin, here) } };
      if (task.do === "place") return { piece: newPiece(task.kind, here, play, phase, locale) };
      return null;
    },
    [finger],
  );

  const work = useCallback(() => {
    waiting.current = 0;
    const { play, phase } = latest.current;
    const twins = pair.current;
    if (twins) {
      const [a, b] = [...fingers.current.values()];
      if (!a || !b) return;
      const centre = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (twins.mode === "area") {
        const area = areaBetween(stage.locate(a.x, a.y), stage.locate(b.x, b.y));
        stage.draft(play, { id: "draft", kind: "zone", label: "", ...area });
        return;
      }
      const { width, height } = stage.layout?.view ?? { width: 1, height: 1 };
      const start = fromWindow(twins.centre);
      const next = zoomAt(
        twins.lens,
        (twins.lens.zoom * Math.hypot(a.x - b.x, a.y - b.y)) / twins.distance,
        start.x,
        start.y,
        width,
        height,
      );
      stage.setLens({ ...next, x: next.x + centre.x - twins.centre.x, y: next.y + centre.y - twins.centre.y });
      return;
    }
    const now = press.current;
    if (!now) return;
    if (!now.moved) {
      if (Math.hypot(now.at.x - now.start.x, now.at.y - now.start.y) < now.slop) return;
      now.moved = true;
      if (now.task.do === "move") {
        const { piece, grip } = now.task;
        if (latest.current.selectedId !== piece.id) select(piece.id);
        if (grip === "piece" && !isArrowKind(piece.kind) && !isAreaKind(piece.kind)) stage.hold([piece.id]);
        setGesture("move");
      } else if (now.task.do === "pan") setGesture("zoom");
      else if (now.task.do !== "rest") {
        if (latest.current.selectedId) select(null);
        setGesture(now.task.do === "area" ? "area" : "draw");
      }
    }
    const { task } = now;
    if (task.do === "move") {
      const next = moved(play, now, finger(now)).frames[phase].items;
      stage.patch(play, now.shown, next);
      now.shown = next;
      setLive(next);
    } else if (task.do === "pan") {
      stage.setLens({
        zoom: task.lens.zoom,
        x: task.lens.x + now.at.x - now.start.x,
        y: task.lens.y + now.at.y - now.start.y,
      });
    } else if (task.do !== "rest") {
      const result = outcome(now);
      if (!result) return;
      stage.draft(play, result.piece, play.frames[phase].items);
      setCaught(result.catcher?.id ?? null);
      if (task.do === "draw" || task.do === "arrow")
        ink.current?.setAttribute(
          "d",
          now.trace.map((point, index) => (index ? "L" : "M") + point.x.toFixed(1) + " " + point.y.toFixed(1)).join(""),
        );
    }
  }, [finger, fromWindow, moved, outcome, select, stage]);
  const schedule = () => {
    if (!waiting.current) waiting.current = requestAnimationFrame(work);
  };

  const rest = useCallback(() => {
    if (waiting.current) cancelAnimationFrame(waiting.current);
    waiting.current = 0;
    press.current = null;
    ink.current?.setAttribute("d", "");
    setGesture(null);
    setLive(null);
    setCaught(null);
  }, []);
  /** Puts everything back as if the finger had never touched the field. */
  const cancel = useCallback(() => {
    const now = press.current;
    const { play, phase } = latest.current;
    if (now?.task.do === "move" && now.moved) {
      stage.patch(play, now.shown, play.frames[phase].items);
      stage.hold([]);
    }
    stage.draft(play, null);
    rest();
  }, [rest, stage]);

  /** Lets a figure go somewhere: with a tap, a stroke or the Enter key. */
  const send = useCallback(
    (piece: CoachPiece, kind: Movement["kind"], end: BoardPoint, curve = 0, ids = newIds()) => {
      const { phase, locale, play } = latest.current;
      update(current => addMovement(current, phase, piece.id, { kind, end, curve }, ids, phaseTitle), {
        select: null,
        preview: true,
      });
      const catcher = kind === "pass" ? receiver(play, phase, end) : undefined;
      setSaid(
        coachText(locale, "Gezeichnet: ", "Drawn: ") +
          pieceName(piece, locale, coachSport(play)) +
          (catcher ? coachText(locale, " zu ", " to ") + pieceName(catcher, locale, coachSport(play)) : ""),
      );
    },
    [update],
  );
  const put = useCallback(
    (piece: CoachPiece) => {
      const { phase, locale, play } = latest.current;
      const writes = piece.kind === "label";
      update(current => placePiece(current, phase, piece), {
        select: writes || isAreaKind(piece.kind) ? piece.id : null,
        write: writes,
      });
      // One ball and one note are usually enough; players come in teams.
      if (piece.kind === "ball" || writes) {
        setTool("select");
        setAim(null);
      }
      setHeld(true);
      setSaid(coachText(locale, "Gesetzt: ", "Placed: ") + pieceName(piece, locale, coachSport(play)));
    },
    [setTool, update],
  );

  /* ---------- Fingers and mouse ---------------------------------------------------------------------------------- */

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    const touch = event.pointerType === "touch";
    delete event.currentTarget.dataset.keys;
    if ((!touch && event.button !== 0) || (event.target as Element).closest("button, input, a")) return;
    onTouch?.();
    const at = { x: event.clientX, y: event.clientY };
    fingers.current.set(event.pointerId, at);
    event.currentTarget.setPointerCapture(event.pointerId);
    event.currentTarget.focus({ preventScroll: true });
    if (moving && !brief) {
      press.current = null;
      return;
    }
    if (fingers.current.size === 2) {
      const [a, b] = [...fingers.current.values()];
      cancel();
      const mode = tool === "draw" || tool === "zone" ? "area" : "zoom";
      pair.current = {
        mode,
        lens: stage.lens,
        distance: Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)),
        centre: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      };
      setGesture(mode);
      return;
    }
    if (fingers.current.size > 2) return;
    setAim(null);
    const hit = pick(at, touch);
    const task = taskFor(hit);
    const ground =
      task.do === "move"
        ? task.grip === "piece" && !isArrowKind(task.piece.kind) && !isAreaKind(task.piece.kind)
          ? stage.project(task.piece.x, task.piece.y)
          : null
        : null;
    const point = fromWindow(at);
    press.current = {
      pointer: event.pointerId,
      slop: touch ? 7 : 3,
      // Its own copy: `at` keeps following the finger.
      start: { ...at },
      at,
      offset: ground ? { x: ground.x - point.x, y: ground.y - point.y } : { x: 0, y: 0 },
      origin: stage.locate(at.x, at.y),
      stroke: [],
      trace: [point],
      moved: false,
      task,
      hit: hit?.piece ?? null,
      ids: newIds(),
      shown: frame.items,
    };
    if (task.do === "place") {
      press.current.moved = true;
      setGesture("draw");
      schedule();
    }
  }
  function taskFor(hit: ReturnType<typeof pick>): Task {
    if (penPiece && pen) return { do: "draw", piece: penPiece, kind: pen.kind };
    const figure = hit && hit.grip === "piece" && !isArrowKind(hit.piece.kind) && !isAreaKind(hit.piece.kind);
    if (hit && !figure && hit.grip !== "piece") return { do: "move", ...hit };
    if (tool === "draw") {
      if (figure && movesBetweenPhases(hit.piece.kind))
        return { do: "draw", piece: hit.piece, kind: ballKind(hit.piece) };
      return { do: "area", kind: "zone" };
    }
    if (tool === "zone" || tool === "ring") return { do: "area", kind: tool };
    if (isArrowKind(tool as CoachKind)) {
      const kind = tool as CoachKind;
      const starts = figure && (kind === "run" ? isPlayerKind(hit.piece.kind) : hit.piece.kind === "ball");
      if (starts && kind !== "line") return { do: "draw", piece: hit.piece, kind: kind as Movement["kind"] };
      return { do: "arrow", kind };
    }
    if (hit && (tool === "select" || figure)) {
      // An arrow that starts from a figure stays with it: pulled by its line, it bends.
      const tied = hit.piece.kind !== "line" && isArrowKind(hit.piece.kind) && routeMover(frame.items, hit.piece);
      return { do: "move", piece: hit.piece, grip: tied ? "body" : hit.grip };
    }
    if (tool !== "select") return { do: "place", kind: tool };
    return stage.lens.zoom > 1 ? { do: "pan", lens: stage.lens } : { do: "rest" };
  }

  const hover = () => {
    waiting.current = 0;
    const at = hovering.current;
    const { play, phase, tool, moving, pen } = latest.current;
    const root = stage.root;
    if (!root || press.current) return;
    if (!at || moving) {
      stage.draft(play, null);
      delete root.dataset.cursor;
      return;
    }
    const items = play.frames[phase].items;
    const hit = pick(at, false);
    const figure = hit && hit.grip === "piece" && !isArrowKind(hit.piece.kind) && !isAreaKind(hit.piece.kind);
    const waitingPiece = pen && items.find(piece => piece.id === pen.id);
    if (waitingPiece && pen) {
      const end = boardPoint(stage.locate(at.x, at.y));
      const to = (pen.kind === "pass" && receiver(play, phase, end)) || end;
      stage.draft(
        play,
        { id: "draft", kind: pen.kind, x: waitingPiece.x, y: waitingPiece.y, x2: to.x, y2: to.y, label: "" },
        items,
      );
      root.dataset.cursor = "aim";
      return;
    }
    const places = tool !== "select" && tool !== "draw" && !isArrowKind(tool) && !isAreaKind(tool);
    if (places && !figure) {
      stage.draft(play, { ...newPiece(tool, stage.locate(at.x, at.y), play, phase, locale), id: "draft" }, items);
      root.dataset.cursor = "place";
      return;
    }
    stage.draft(play, null);
    root.dataset.cursor =
      hit && hit.grip !== "piece"
        ? "grip"
        : tool === "draw"
          ? figure
            ? "aim"
            : "draw"
          : hit
            ? "grab"
            : tool === "select"
              ? ""
              : "draw";
  };

  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const at = fingers.current.get(event.pointerId);
    if (!at) {
      if (event.pointerType === "touch") return;
      hovering.current = { x: event.clientX, y: event.clientY };
      if (!waiting.current) waiting.current = requestAnimationFrame(hover);
      return;
    }
    at.x = event.clientX;
    at.y = event.clientY;
    const now = press.current;
    if (now && now.pointer === event.pointerId && (now.task.do === "draw" || now.task.do === "arrow")) {
      const native = event.nativeEvent;
      const steps = typeof native.getCoalescedEvents === "function" ? native.getCoalescedEvents() : [];
      for (const step of steps.length ? steps : [native]) {
        const point = fromWindow({ x: step.clientX, y: step.clientY });
        const last = now.trace.at(-1);
        if (last && Math.hypot(point.x - last.x, point.y - last.y) < 2.5) continue;
        now.trace.push(point);
        now.stroke.push(stage.locate(step.clientX, step.clientY));
      }
    }
    if (now || pair.current) schedule();
  }

  function up(event: ReactPointerEvent<HTMLDivElement>) {
    if (!fingers.current.has(event.pointerId)) return;
    const pointers = [...fingers.current.values()];
    fingers.current.delete(event.pointerId);
    if (moving && !brief) {
      if (!fingers.current.size) stop();
      return;
    }
    const twins = pair.current;
    if (twins) {
      if (twins.mode === "area" && pointers.length === 2) {
        const [a, b] = pointers;
        const area = areaBetween(stage.locate(a.x, a.y), stage.locate(b.x, b.y));
        stage.draft(play, null);
        put({ id: crypto.randomUUID(), kind: "zone", label: "", ...area });
      }
      pair.current = null;
      rest();
      return;
    }
    const now = press.current;
    if (!now || now.pointer !== event.pointerId) return;
    now.at = { x: event.clientX, y: event.clientY };
    if (waiting.current) cancelAnimationFrame(waiting.current);
    work();
    const here = finger(now);
    const { task } = now;
    if (!now.moved) {
      tapped(now);
      if (now.rested && now.hit) openDetails?.();
    } else if (task.do === "move") {
      const { piece } = task;
      stage.hold([]);
      if (!isArrowKind(piece.kind) && !isAreaKind(piece.kind)) stage.landing.add(piece.id);
      setHeld(true);
      update(current => moved(current, now, here), { select: piece.id });
    } else if (task.do === "draw") {
      const result = outcome(now)?.piece;
      stage.draft(play, null);
      const long = result && Math.hypot(result.x2! - result.x, result.y2! - result.y) > 14;
      setPen?.(null);
      if (result && long) send(task.piece, task.kind, { x: result.x2!, y: result.y2! }, result.curve, now.ids);
      else tapped(now);
    } else if (task.do === "arrow" || task.do === "area" || task.do === "place") {
      const result = outcome(now)?.piece;
      stage.draft(play, null);
      if (result) put(result);
    }
    rest();
  }
  function tapped(now: Press) {
    const { task, hit } = now;
    const here = boardPoint(now.origin);
    if (penPiece && pen) {
      setPen?.(null);
      stage.draft(play, null);
      if (hit?.id !== penPiece.id) send(penPiece, pen.kind, here);
      return;
    }
    if (task.do === "area" && tool !== "draw" && !hit) return put(newPiece(task.kind, here, play, phase, locale));
    if (task.do === "arrow" && !hit) {
      const across = here.x > PITCH_WIDTH - 140 ? -116 : 116;
      return put({ id: now.ids.route, kind: task.kind, ...here, x2: here.x + across, y2: here.y, label: "" });
    }
    setHeld(true);
    select(hit?.id ?? null);
    if (hit) setSaid(pieceName(hit, locale, sport));
  }
  function lost(event: ReactPointerEvent<HTMLDivElement>) {
    if (!fingers.current.delete(event.pointerId)) return;
    pair.current = null;
    cancel();
  }

  // Pinch on a trackpad arrives as a wheel with Ctrl (Safari: as a gesture). Page zoom would tear the board apart.
  useEffect(() => {
    const root = stage.root;
    if (!root) return;
    const zoom = (at: Point, value: number) => {
      const size = stage.layout?.view;
      const point = fromWindow(at);
      if (size) stage.setLens(zoomAt(stage.lens, value, point.x, point.y, size.width, size.height));
    };
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        zoom({ x: event.clientX, y: event.clientY }, stage.lens.zoom * Math.exp(-event.deltaY * 0.0085));
      } else if (stage.lens.zoom > 1) {
        event.preventDefault();
        stage.setLens({ ...stage.lens, x: stage.lens.x - event.deltaX, y: stage.lens.y - event.deltaY });
      }
    };
    let from = 1;
    const gesture = (event: Event) => {
      const { scale, clientX, clientY } = event as Event & { scale: number; clientX: number; clientY: number };
      event.preventDefault();
      if (fingers.current.size) return;
      if (event.type === "gesturestart") from = stage.lens.zoom;
      else zoom({ x: clientX, y: clientY }, from * scale);
    };
    root.addEventListener("wheel", wheel, { passive: false });
    root.addEventListener("gesturestart", gesture);
    root.addEventListener("gesturechange", gesture);
    return () => {
      root.removeEventListener("wheel", wheel);
      root.removeEventListener("gesturestart", gesture);
      root.removeEventListener("gesturechange", gesture);
    };
  }, [fromWindow, stage]);
  useEffect(() => () => cancelAnimationFrame(waiting.current), []);

  /* ---------- Keyboard: everything works without dragging ---------------------------------------------------------- */

  /** A step on the screen in board units, however the field is turned. */
  const step = (x: number, y: number, pixels: number) => {
    const inverse = stage.layout?.view.inverse;
    return inverse ? applyLinear(inverse, x * pixels, y * pixels) : { x: x * pixels, y: y * pixels };
  };
  const where = ({ x, y }: BoardPoint) => {
    const { board: field, metric } = stage.layout?.view ?? {};
    if (!field || !metric)
      return t(
        `${Math.round((x / PITCH_WIDTH) * 100)} % von links`,
        `${Math.round((x / PITCH_WIDTH) * 100)}% from the left`,
      );
    const picture = applyMatrix(field, x, y);
    const metres = applyMatrix(invertMatrix(metric), picture.x, picture.y);
    const [along, across] = [metres.x, metres.y].map(value => Math.round(value));
    return t(`${along} Meter, ${across} Meter`, `${along} metres, ${across} metres`);
  };

  /** On a field that is zoomed in, the place the arrow keys lead to comes out from under the bars and an open panel. */
  function bring(point: BoardPoint) {
    if (stage.lens.zoom <= 1 || !stage.layout) return;
    const { view: seen, inset } = stage.layout;
    const { x, y } = stage.project(point.x, point.y);
    const off = (value: number, from: number, to: number) =>
      Math.max(0, from + 60 - value) - Math.max(0, value - to + 60);
    const across = off(x, inset.left, seen.width - inset.right);
    const down = off(y, inset.top, seen.height - inset.bottom);
    if (across || down) stage.setLens({ ...stage.lens, x: stage.lens.x + across, y: stage.lens.y + down });
  }

  function neighbour(x: number, y: number) {
    const all = reachable(frame.items, routes);
    const from = selected
      ? stage.project(middleOf(selected).x, middleOf(selected).y)
      : { x: (stage.layout?.view.width ?? 0) / 2, y: (stage.layout?.view.height ?? 0) / 2 };
    let best: CoachPiece | undefined;
    let score = Infinity;
    for (const piece of all) {
      if (piece.id === selectedId) continue;
      const middle = middleOf(piece);
      const point = stage.project(middle.x, middle.y);
      const [dx, dy] = [point.x - from.x, point.y - from.y];
      const along = dx * x + dy * y;
      if (selected && along <= 2) continue;
      const value = selected ? along + 2.2 * Math.abs(dx * y - dy * x) : Math.hypot(dx, dy);
      if (value >= score) continue;
      score = value;
      best = piece;
    }
    return best;
  }
  function nudge(piece: CoachPiece, x: number, y: number, pixels: number, alternate: boolean) {
    const by = step(x, y, pixels);
    const group = "keys:" + piece.id;
    if (isArrowKind(piece.kind)) {
      const end = { x: (piece.x2 ?? piece.x) + by.x, y: (piece.y2 ?? piece.y) + by.y };
      if (alternate) {
        const middle = routeMiddle(piece);
        const curve = bendTo(piece, { x: middle.x + by.x, y: middle.y + by.y });
        update(current => changePiece(current, phase, { ...piece, curve }), { group });
      } else
        update(
          current =>
            aimRoute(
              current,
              phase,
              piece,
              { kind: piece.kind as Movement["kind"], end, curve: piece.curve ?? 0 },
              newIds(),
              phaseTitle,
            ),
          { group },
        );
      return end;
    }
    if (isAreaKind(piece.kind)) {
      const corner = areaCorners(piece)[2];
      const next = alternate
        ? resizeArea(piece, 2, { x: corner.x + by.x, y: corner.y + by.y })
        : shiftPiece(piece, by.x, by.y);
      update(current => changePiece(current, phase, next), { group });
      return next;
    }
    const to = boardPoint({ x: piece.x + by.x, y: piece.y + by.y });
    update(current => movePiece(current, phase, piece.id, to), { group });
    return to;
  }

  function key(event: KeyboardEvent<HTMLDivElement>) {
    if (event.ctrlKey || event.metaKey || event.target !== event.currentTarget) return;
    const arrow = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as const)[event.key];
    const done = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    if (event.key === " ") {
      done();
      if (!event.repeat) toggle();
      return;
    }
    if (event.key === "PageDown" || event.key === "PageUp") {
      done();
      goPhase?.(event.key === "PageDown" ? 1 : -1);
      return;
    }
    const closer = ({ "+": 1.3, "=": 1.3, "-": 1 / 1.3 } as const)[event.key];
    if (closer && stage.layout) {
      done();
      const { width, height } = stage.layout.view;
      const middle = selected && middleOf(selected);
      const { x, y } = middle ? stage.project(middle.x, middle.y) : { x: width / 2, y: height / 2 };
      stage.setLens(zoomAt(stage.lens, stage.lens.zoom * closer, x, y, width, height));
      setSaid(stage.lens.zoom > 1 ? t("Näher heran", "Closer") : t("Ganzer Platz", "Whole field"));
      return;
    }
    if (moving && !brief) {
      if (event.key === "Escape") {
        done();
        stop();
      } else if (arrow && goPhase) {
        done();
        goPhase(arrow[0] + arrow[1] > 0 ? 1 : -1);
      }
      return;
    }
    onTouch?.();
    const places = tool !== "select" && tool !== "draw";
    if (penPiece && pen) {
      const at = aim ?? { x: penPiece.x, y: penPiece.y };
      if (arrow) {
        done();
        const by = step(arrow[0], arrow[1], event.shiftKey ? 48 : 12);
        const next = boardPoint({ x: at.x + by.x, y: at.y + by.y });
        setAim(next);
        bring(next);
        const to = (pen.kind === "pass" && receiver(play, phase, next)) || next;
        stage.draft(
          play,
          { id: "draft", kind: pen.kind, x: penPiece.x, y: penPiece.y, x2: to.x, y2: to.y, label: "" },
          frame.items,
        );
        setCaught(to === next ? null : (to as CoachPiece).id);
        setSaid(to === next ? where(next) : t("bei ", "at ") + pieceName(to as CoachPiece, locale, sport));
      } else if (event.key === "Enter") {
        done();
        stage.draft(play, null);
        setPen?.(null);
        setCaught(null);
        setAim(null);
        if (Math.hypot(at.x - penPiece.x, at.y - penPiece.y) > 14) send(penPiece, pen.kind, at);
      } else if (event.key === "Escape") {
        done();
        stage.draft(play, null);
        setPen?.(null);
        setCaught(null);
        setAim(null);
      }
      return;
    }
    if (places && (arrow || event.key === "Enter")) {
      done();
      const middle = stage.layout
        ? stage.locate(
            (stage.root?.getBoundingClientRect().left ?? 0) + stage.layout.view.width / 2,
            (stage.root?.getBoundingClientRect().top ?? 0) + stage.layout.view.height / 2,
          )
        : { x: PITCH_WIDTH / 2, y: PITCH_HEIGHT / 2 };
      const at = aim ?? boardPoint(middle);
      if (arrow) {
        const by = aim ? step(arrow[0], arrow[1], event.shiftKey ? 48 : 12) : { x: 0, y: 0 };
        const next = boardPoint({ x: at.x + by.x, y: at.y + by.y });
        setAim(next);
        bring(next);
        if (!isArrowKind(tool))
          stage.draft(play, { ...newPiece(tool, next, play, phase, locale), id: "draft" }, frame.items);
        setSaid(where(next));
      } else {
        stage.draft(play, null);
        const piece = newPiece(tool, at, play, phase, locale);
        put(isArrowKind(tool) ? { ...piece, x2: Math.min(PITCH_WIDTH - 10, piece.x + 116), y2: piece.y } : piece);
      }
      return;
    }
    if (arrow) {
      if (event.altKey && !(selected && held)) return;
      done();
      if (selected && held) {
        const at = nudge(selected, arrow[0], arrow[1], event.shiftKey ? 48 : 8, event.altKey);
        bring(at);
        setSaid(where(at));
        return;
      }
      const next = neighbour(arrow[0], arrow[1]);
      if (!next) return;
      select(next.id);
      setHeld(false);
      bring(middleOf(next));
      setSaid(pieceName(next, locale, sport) + ", " + where(middleOf(next)));
      return;
    }
    if (event.altKey) return;
    if (event.key === "Enter") {
      done();
      if (!selected) {
        const next = neighbour(1, 0);
        if (next) {
          select(next.id);
          setHeld(false);
          setSaid(pieceName(next, locale, sport));
        }
      } else if (tool === "draw" && movesBetweenPhases(selected.kind)) {
        setPen?.({ id: selected.id, kind: ballKind(selected) });
        setSaid(
          t("Ziel mit den Pfeiltasten wählen, Enter setzt.", "Choose the target with the arrow keys, Enter sets it."),
        );
      } else {
        setHeld(!held);
        update(current => current, { group: undefined });
        setSaid(
          held
            ? t("Gesetzt.", "Placed.")
            : pieceName(selected, locale, sport) +
                t(" aufgenommen. Pfeiltasten bewegen, Enter setzt.", " picked up. Arrow keys move, Enter places."),
        );
      }
      return;
    }
    if (event.key === "Escape") {
      if (aim) setAim(null);
      else if (selectedId) select(null);
      else if (tool !== "select") setTool("select");
      else return;
      stage.draft(play, null);
      done();
      return;
    }
    if ((event.key === "Delete" || event.key === "Backspace") && selected) {
      done();
      remove();
      return;
    }
    if (/^\d$/u.test(event.key) && selected && isPlayerKind(selected.kind)) {
      done();
      const now = Date.now();
      const goesOn = typed.current.id === selected.id && now - typed.current.at < 1100;
      const text = (goesOn ? typed.current.text : "") + event.key;
      typed.current = { id: selected.id, text: text.slice(-3), at: now };
      const name = selected.label.replace(/^\d{1,3}\s*/u, "");
      const label = [typed.current.text, name].filter(Boolean).join(" ");
      update(current => changePiece(current, phase, { ...selected, label }), { group: "number:" + selected.id });
      setSaid(pieceName({ ...selected, label }, locale, sport));
    }
  }

  /* ---------- Marks above the field ------------------------------------------------------------------------------- */

  const before =
    selected && phase > 0 ? play.frames[phase - 1].items.find(piece => piece.id === selected.id) : undefined;
  const catcher = caught ? items.find(piece => piece.id === caught) : undefined;
  const line = (points: Point[]) => points.map(point => point.x.toFixed(1) + " " + point.y.toFixed(1)).join("L");
  const outline = useMemo(() => {
    if (!selected) return null;
    if (isArrowKind(selected.kind)) return { path: "M" + line(seen(routeLine(selected))), closed: false };
    if (selected.kind === "zone") return { path: "M" + line(seen(areaCorners(selected))) + "Z", closed: true };
    if (selected.kind === "ring") {
      const { x, y, width = ZONE.ring, height = ZONE.ring } = selected;
      const points = Array.from({ length: 40 }, (_, index) => ({
        x: x + (width / 2) * (1 + Math.cos((index / 20) * Math.PI)),
        y: y + (height / 2) * (1 + Math.sin((index / 20) * Math.PI)),
      }));
      return { path: "M" + line(seen(points)) + "Z", closed: true };
    }
    return null;
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the version of the stage stands for camera and zoom
  }, [selected, seen, stage.version()]);
  const grips = selected
    ? isArrowKind(selected.kind)
      ? [
          ...(selected.kind === "line" ? [] : [{ id: "bend", ...routeMiddle(selected), small: true }]),
          { id: "end", x: selected.x2 ?? selected.x, y: selected.y2 ?? selected.y, small: false },
        ]
      : isAreaKind(selected.kind)
        ? areaCorners(selected).map((corner, index) => ({ id: "corner" + index, ...corner, small: false }))
        : []
    : [];

  useLayoutEffect(() => {
    const node = place.current;
    const root = stage.root;
    if (!node || !root || !selected || !stage.layout) return;
    const { width, height } = stage.layout.view;
    const points =
      isArrowKind(selected.kind) || isAreaKind(selected.kind)
        ? seen(isArrowKind(selected.kind) ? routeLine(selected, 8) : areaCorners(selected))
        : null;
    const anchor = points ? null : stage.anchor(selected, items);
    const top = anchor ? anchor.y - anchor.radius : Math.min(...points!.map(point => point.y)) - 12;
    const bottom = anchor ? anchor.ground.y + anchor.radius * 1.5 : Math.max(...points!.map(point => point.y)) + 12;
    const middle = anchor
      ? anchor.x
      : (Math.min(...points!.map(point => point.x)) + Math.max(...points!.map(point => point.x))) / 2;
    const settle = () => {
      const [w, h] = [node.offsetWidth, node.offsetHeight];
      // Between the bars around the field; under them nobody could reach it.
      const free = view.inset ?? { top: Math.min(76, height * 0.12), right: 12, bottom: 96, left: 12 };
      const above = top - h - 12;
      const y = above >= free.top ? above : Math.min(height - h - free.bottom, bottom + 12);
      const x = Math.max(free.left, Math.min(width - w - free.right, middle - w / 2));
      node.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    };
    settle();
    const observer = new ResizeObserver(settle);
    observer.observe(node);
    return () => observer.disconnect();
  });

  return (
    <div className={board.canvas} data-gesture={gesture ?? undefined} data-moving={moving || undefined}>
      <CoachStage
        {...view}
        play={play}
        index={phase}
        moving={moving}
        locale={locale}
        stage={stage}
        tabIndex={0}
        role="application"
        aria-label={t("Spielfeld", "Field") + ", " + (frame.title || t("Phase", "Phase"))}
        aria-describedby={help}
        data-tool={moving ? undefined : tool}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={lost}
        onLostPointerCapture={lost}
        onPointerLeave={() => {
          hovering.current = null;
          if (!press.current && !pair.current) stage.draft(play, null);
        }}
        onDoubleClick={event => {
          if (moving || tool !== "select") return;
          const hit = pick({ x: event.clientX, y: event.clientY }, false);
          if (hit) update(current => current, { select: hit.piece.id, write: true });
        }}
        onContextMenu={event => {
          event.preventDefault();
          if (moving) return;
          if (press.current) {
            press.current.rested = true;
            return;
          }
          const hit = pick({ x: event.clientX, y: event.clientY }, false);
          if (!hit) return;
          select(hit.piece.id);
          setHeld(true);
          openDetails?.();
        }}
        onKeyDown={key}
        // Also the key that brought the focus here.
        onKeyUp={event => {
          event.currentTarget.dataset.keys = "";
        }}
        onBlur={event => {
          delete event.currentTarget.dataset.keys;
          setAim(null);
          if (!press.current) stage.draft(play, null);
        }}
      >
        <svg className={board.marks} aria-hidden="true">
          {before &&
            selected &&
            !isArrowKind(selected.kind) &&
            !isAreaKind(selected.kind) &&
            Math.hypot(before.x - selected.x, before.y - selected.y) >= 24 && (
              <path className={board.origin} d={"M" + line(seen([before, selected]))} />
            )}
          {catcher && <path className={board.catcher} d={stage.ring(catcher, items, 27)} />}
          {selected && !outline && (
            <path
              className={board.ring}
              data-held={held || undefined}
              d={stage.ring(selected, items, selected.kind === "ball" ? 15 : 26)}
            />
          )}
          {outline && <path className={board.outline} data-closed={outline.closed || undefined} d={outline.path} />}
          {gesture !== "draw" &&
            grips.map(grip => {
              const point = stage.project(grip.x, grip.y);
              return (
                <circle key={grip.id} className={board.grip} cx={point.x} cy={point.y} r={grip.small ? 6.5 : 8.5} />
              );
            })}
          {/* A figure shows its own place; the cross would only cover its number. */}
          {aim &&
            (penPiece || (tool !== "select" && tool !== "draw" && isArrowKind(tool))) &&
            (() => {
              const point = stage.project(aim.x, aim.y);
              return (
                <path className={board.cross} d={`M${point.x - 16} ${point.y}h32M${point.x} ${point.y - 16}v32`} />
              );
            })()}
          <path ref={ink} className={board.ink} />
        </svg>
      </CoachStage>
      {bar && (
        <div ref={place} className={board.barPlace} data-hidden={!selected || gesture !== null || undefined}>
          {bar}
        </div>
      )}
      {stage.lens.zoom > 1 && (
        <button type="button" className={board.widen} onClick={() => stage.widen()}>
          <Scan size={17} strokeWidth={1.8} aria-hidden="true" />
          {t("Ganzer Platz", "Whole field")}
        </button>
      )}
      <p id={help} className={board.spoken}>
        {t(
          "Pfeiltasten wählen ein Element. Enter nimmt es auf und setzt es wieder ab, dazwischen bewegen es die Pfeiltasten. L zeichnet, Leertaste spielt ab, Fragezeichen öffnet die Hilfe.",
          "Arrow keys choose an element. Enter picks it up and places it again; in between the arrow keys move it. L draws, space plays, question mark opens help.",
        )}
      </p>
      <p className={board.spoken} role="status">
        {said}
      </p>
    </div>
  );
}
