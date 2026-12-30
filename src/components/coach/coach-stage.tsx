"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { ComponentPropsWithoutRef, CSSProperties, ReactNode } from "react";
import { prefersReducedMotion } from "@/components/admin/cms-motion";
import {
  aimLens,
  boundLens,
  cameraTransform,
  flatCamera,
  groundBleed,
  lensTransform,
  standCamera,
  toPicture,
  toScreen,
  wideLens,
  type Camera,
  type Lens,
} from "@/lib/coach/camera";
import { figureFoot, figureRadius, isAreaKind, isArrowKind } from "@/lib/coach/figures";
import { coachKit } from "@/lib/coach/kit";
import type { CoachPiece, CoachPlay } from "@/lib/coach/model";
import { sampleCoachPieces } from "@/lib/coach/motion";
import { besideCarrier, paintCoachBoard } from "@/lib/coach/motion-dom";
import { renderCoachFloor, renderCoachPiece, renderCoachPieces, type BoardOptions } from "@/lib/coach/scene";
import { coachSport } from "@/lib/coach/sports";
import { coachGround, type CoachLook } from "@/lib/coach/surface";
import { applyMatrix, coachView, type CoachView, type Inset, type Point, type Span } from "@/lib/coach/view";
import board from "./board.module.css";
import type { CoachClock } from "./coach-playback";
import { useCoachTexture } from "./coach-texture";
import { useCoachBrand } from "./coach-ui";
import type { CoachLocale } from "./coach-ui";

/**
 * The place where a play is shown. Three layers: the ground, which is drawn once and only moved afterwards; the figures
 * on a transparent sheet; and whatever the parent puts on top. A finger that moves something changes exactly that one
 * element, and a running play is painted by the clock, both without React.
 */
export interface StageLayout {
  view: CoachView;
  /** The same view with figures measured for the seat one looks from. */
  pieces: CoachView;
  camera: Camera;
  bleed: Inset;
  inset: Inset;
  /** Room that a figure and its name need around the point where it stands. */
  air: number;
}
/** Where a figure is seen on the stage. */
export interface Anchor extends Point {
  /** The point on the ground. */
  ground: Point;
  /** Pixels per unit of a figure. */
  unit: number;
  radius: number;
}

export function createStage() {
  const listeners = new Set<() => void>();
  let version = 0;
  const changed = () => {
    version++;
    for (const listener of listeners) listener();
  };
  const nodes = () =>
    new Map(
      Array.from(stage.layer?.querySelectorAll<SVGGElement>("[data-piece-id]") ?? [], node => [
        node.dataset.pieceId!,
        node,
      ]),
    );
  const show = (lens: Lens, soft: boolean) => {
    stage.lens = lens;
    if (!stage.glass) return;
    stage.glass.style.transition = soft ? "transform 760ms cubic-bezier(0.3, 0, 0.1, 1)" : "none";
    stage.glass.style.transform = lensTransform(lens);
  };
  const stage = {
    root: null as HTMLDivElement | null,
    glass: null as HTMLDivElement | null,
    layer: null as HTMLDivElement | null,
    layout: null as StageLayout | null,
    options: {} as BoardOptions,
    lens: wideLens as Lens,
    /** Somebody zoomed with fingers or the wheel: from then on the camera no longer follows the play. */
    byHand: false,
    /** Figures that were just let go: they land softly after the next drawing. */
    landing: new Set<string>(),
    version: () => version,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    setRoot(node: HTMLDivElement | null) {
      stage.root = node;
    },
    setGlass(node: HTMLDivElement | null) {
      stage.glass = node;
    },
    setLayer(node: HTMLDivElement | null) {
      stage.layer = node;
    },
    /** Field to stage, in pixels. */
    project(x: number, y: number) {
      if (!stage.layout) return { x: 0, y: 0, depth: 1 };
      const picture = applyMatrix(stage.layout.view.board, x, y);
      return toScreen(stage.layout.camera, picture.x, picture.y, stage.lens);
    },
    /** A point of the window to the field. */
    locate(clientX: number, clientY: number): Point {
      const box = stage.root?.getBoundingClientRect();
      if (!stage.layout || !box) return { x: 0, y: 0 };
      const picture = toPicture(stage.layout.camera, clientX - box.left, clientY - box.top, stage.lens);
      return applyMatrix(stage.layout.view.inverse, picture.x, picture.y);
    },
    anchor(piece: CoachPiece, items: CoachPiece[]): Anchor {
      const ground = stage.project(piece.x, piece.y);
      const unit = (stage.layout?.pieces.figure ?? 1) * ground.depth;
      const foot = stage.layout?.camera.tilt ? figureFoot(piece.kind) * unit : 0;
      const [x, y] = piece.kind === "ball" && stage.layout ? besideCarrier(piece, items, stage.layout.pieces) : [0, 0];
      return {
        x: ground.x + x * unit,
        y: ground.y + y * unit - foot,
        ground: { x: ground.x + x * unit, y: ground.y + y * unit },
        unit,
        radius: figureRadius(piece.kind) * unit,
      };
    },
    /** A circle on the ground around a figure, as it is seen from here. */
    ring(piece: CoachPiece, items: CoachPiece[], units: number) {
      if (!stage.layout) return "";
      const { view, pieces, camera } = stage.layout;
      const middle = applyMatrix(view.board, piece.x, piece.y);
      const [x, y] = piece.kind === "ball" ? besideCarrier(piece, items, pieces) : [0, 0];
      return (
        "M" +
        Array.from({ length: 32 }, (_, index) => {
          const angle = (index / 32) * Math.PI * 2;
          const point = toScreen(
            camera,
            middle.x + (x + Math.cos(angle) * units) * pieces.figure,
            middle.y + (y + Math.sin(angle) * units) * pieces.figure,
            stage.lens,
          );
          return point.x.toFixed(1) + " " + point.y.toFixed(1);
        }).join("L") +
        "Z"
      );
    },
    /** Shows a changed phase without drawing the others again. */
    patch(play: CoachPlay, from: CoachPiece[], to: CoachPiece[]) {
      const before = new Map(from.map(piece => [piece.id, piece]));
      const drawn = nodes();
      for (const piece of to) {
        const old = before.get(piece.id);
        const node = drawn.get(piece.id);
        if (!node || (old === piece && piece.kind !== "ball")) continue;
        node.setAttribute(
          "transform",
          `translate(${Math.round(piece.x * 100) / 100} ${Math.round(piece.y * 100) / 100})`,
        );
        const inner = node.firstElementChild;
        if (inner && (piece.kind === "ball" || isAreaKind(piece.kind) || isArrowKind(piece.kind)))
          inner.innerHTML = renderCoachPiece(play, piece, to, stage.options);
      }
    },
    /** Shows something that is not part of the play yet: the shirt under the pointer, the arrow being drawn. */
    draft(play: CoachPlay, piece: CoachPiece | null, items: CoachPiece[] = []) {
      const svg = stage.layer?.querySelector("svg");
      let group = svg?.querySelector("[data-coach-draft]");
      if (!piece || !svg || !stage.layout) return void group?.remove();
      if (!group) {
        group = document.createElementNS("http://www.w3.org/2000/svg", "g");
        group.setAttribute("data-coach-draft", "");
        svg.append(group);
      }
      const { board: field, inverse } = stage.layout.pieces;
      group.setAttribute("transform", `matrix(${field.join(" ")})`);
      group.innerHTML = `<g transform="translate(${piece.x} ${piece.y})"><g transform="matrix(${inverse.slice(0, 4).join(" ")} 0 0)">${renderCoachPiece(play, piece, items, stage.options)}</g></g>`;
    },
    /** Lifts figures off the ground while a finger has them. */
    hold(ids: readonly string[]) {
      for (const [id, node] of nodes()) {
        const held = ids.includes(id);
        node.toggleAttribute("data-held", held);
        // Whoever takes a figure while it still walks to its place has it in the hand at once.
        if (held) for (const walk of node.getAnimations?.() ?? []) walk.cancel();
      }
    },
    setLens(lens: Lens) {
      if (!stage.layout) return;
      show(boundLens(lens, stage.layout.view.width, stage.layout.view.height), false);
      stage.byHand = stage.lens.zoom > 1;
      changed();
    },
    /** Follows the play: this part of the picture fills the free area, or the whole picture is shown. */
    aim(span: Span | null, soft: boolean) {
      if (!stage.layout || stage.byHand) return;
      const { camera, inset, air } = stage.layout;
      const lens = span ? aimLens(camera, inset, span, air) : wideLens;
      if (lens.zoom === stage.lens.zoom && lens.x === stage.lens.x && lens.y === stage.lens.y) return;
      show(lens, soft);
      changed();
    },
    /** After a new drawing. A zoom by hand stays; what followed the play belongs to the picture before. */
    settle(moved: boolean) {
      if (!stage.layout) return;
      const { width, height } = stage.layout.view;
      show(moved && !stage.byHand ? wideLens : boundLens(stage.lens, width, height), false);
      changed();
    },
    /** Lets go of the zoom by hand; whoever follows the play aims again. */
    release() {
      stage.byHand = false;
      changed();
    },
    /** Back to the whole field. */
    widen() {
      const from = stage.lens;
      if (from.zoom === 1) return;
      if (prefersReducedMotion()) return stage.setLens(wideLens);
      const start = performance.now();
      const step = (now: number) => {
        const share = Math.min(1, (now - start) / 260);
        const rest = (1 - share) ** 3;
        stage.setLens(
          share === 1 ? wideLens : { zoom: 1 + (from.zoom - 1) * rest, x: from.x * rest, y: from.y * rest },
        );
        if (share < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    },
  };
  return stage;
}
export type Stage = ReturnType<typeof createStage>;
export const useStage = () => useState(createStage)[0];
/** Which way the field lies on the stage, once it has been measured. */
export const useStageTurned = (stage: Stage) =>
  useSyncExternalStore(
    stage.subscribe,
    () => stage.layout?.view.turned,
    () => undefined,
  );
/** Renders again whenever the camera or the zoom changes. */
export const useStageVersion = (stage: Stage) => useSyncExternalStore(stage.subscribe, stage.version, stage.version);

/** Shirts grow with the stage: large enough for a finger on a phone, readable from the last row on a screen. */
export const figureSize = (width: number, height: number) =>
  Math.min(1.34, Math.max(0.78, 0.6 + Math.min(width, height) / 1750));

const noInset: Inset = { top: 14, right: 14, bottom: 14, left: 14 };
/** Whether every piece is still inside the picture, with a little air around it. */
function covers({ view, inset }: StageLayout, play: CoachPlay) {
  const [left, top] = [inset.left * 0.5, inset.top * 0.5];
  const [right, bottom] = [view.width - inset.right * 0.5, view.height - inset.bottom * 0.5];
  const inside = (x: number, y: number) => {
    const point = applyMatrix(view.board, x, y);
    return point.x >= left && point.x <= right && point.y >= top && point.y <= bottom;
  };
  return play.frames.every(frame =>
    frame.items.every(
      piece => inside(piece.x, piece.y) && (piece.x2 === undefined || inside(piece.x2, piece.y2 ?? piece.y)),
    ),
  );
}

export interface CoachStageProps extends Omit<ComponentPropsWithoutRef<"div">, "children"> {
  play: CoachPlay;
  /** Phase that is shown, or the one that is running. */
  index: number;
  stage?: Stage;
  moving?: boolean;
  clock?: CoachClock;
  time?: number;
  look?: CoachLook;
  stand?: boolean;
  turned?: boolean;
  names?: boolean;
  inset?: Inset;
  /** Size of the shirts relative to the usual one. */
  figure?: number;
  /** Shows only the part of the field where the play happens, if that brings it closer. */
  crop?: boolean;
  grain?: boolean;
  routes?: boolean;
  locale: CoachLocale;
  children?: ReactNode;
}

export function CoachStage({
  play,
  index,
  stage: given,
  moving = false,
  clock,
  time,
  look = "field",
  stand = false,
  turned,
  names = true,
  inset = noInset,
  figure = 1,
  crop = false,
  grain = true,
  routes = true,
  locale,
  className,
  style,
  children,
  ...props
}: CoachStageProps) {
  const own = useStage();
  const stage = given ?? own;
  const brand = useCoachBrand();
  const sceneKey = useId();
  const sport = coachSport(play);
  const { pitch } = play;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [turning, setTurning] = useState<"up" | "down">();
  const seat = useRef(stand);
  const kept = useRef<{ key: string; layout: StageLayout } | null>(null);
  const drawn = useRef<{ frame?: string; pieces: Map<string, CoachPiece> }>({ pieces: new Map() });
  /** What the clock painted last: from there the figures return to their phase. */
  const painted = useRef<{ play: CoachPlay; time: number } | null>(null);
  const texture = useCoachTexture(sport, pitch, look, grain);

  useLayoutEffect(() => {
    const node = stage.root;
    if (!node) return;
    const measure = () => {
      const { clientWidth: width, clientHeight: height } = node;
      if (width && height)
        setSize(last => (last && last.width === width && last.height === height ? last : { width, height }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [stage]);

  const { top, right, bottom, left } = inset;
  const layout = useMemo(() => {
    if (!size) return null;
    const key = JSON.stringify([size, top, right, bottom, left, sport, pitch, turned, figure, crop, stand]);
    // While somebody works on it the picture stands still, unless a figure would leave it.
    if (kept.current?.key === key && covers(kept.current.layout, play)) return kept.current.layout;
    const { width, height } = size;
    const room = { top, right, bottom, left };
    const shirt = figure * figureSize(width, height);
    const air = 34 * shirt + 6;
    const view = coachView(play, {
      width,
      height,
      inset: room,
      turned,
      figure: shirt,
      crop: crop ? air : undefined,
    });
    const camera = stand
      ? standCamera(view, { ...room, top: top + Math.min(84, height * 0.075) })
      : flatCamera(width, height);
    const next: StageLayout = {
      view,
      camera,
      inset: room,
      air,
      bleed: groundBleed(camera),
      pieces: stand ? { ...view, figure: view.figure / camera.scale, rise: 1 / Math.cos(camera.tilt) } : view,
    };
    kept.current = { key, layout: next };
    return next;
  }, [size, top, right, bottom, left, sport, pitch, turned, figure, crop, stand, play]);

  const kit = useMemo(() => coachKit(brand, coachGround(sport, pitch, look).base), [brand, look, pitch, sport]);
  const options = useMemo<BoardOptions>(
    () => ({ look, brand, kit, names, locale, sceneKey, routes, view: layout?.pieces }),
    [brand, kit, layout, locale, look, names, routes, sceneKey],
  );
  const floor = useMemo(
    () =>
      layout
        ? renderCoachFloor({ sport, pitch, title: "", frames: [] } as unknown as CoachPlay, {
            look,
            brand,
            kit,
            texture,
            sceneKey: sceneKey + "floor",
            view: layout.view,
            bleed: layout.bleed,
            lift: Math.tan(layout.camera.tilt),
          })
        : "",
    [brand, kit, layout, look, pitch, sceneKey, sport, texture],
  );
  const svg = useMemo(
    () =>
      layout ? renderCoachPieces(play, 0, { ...options, frameIndex: index, variant: moving ? "play" : "edit" }) : "",
    [index, layout, moving, options, play],
  );

  useLayoutEffect(() => {
    if (seat.current === stand) return;
    seat.current = stand;
    if (prefersReducedMotion()) return;
    setTurning(stand ? "up" : "down");
    const timer = window.setTimeout(() => setTurning(undefined), 680);
    return () => window.clearTimeout(timer);
  }, [stand]);

  useLayoutEffect(() => {
    const before = stage.layout;
    stage.layout = layout;
    stage.options = options;
    if (layout) stage.settle(before !== layout);
  }, [layout, options, stage]);

  useLayoutEffect(() => {
    const layer = stage.layer;
    if (!layer) return;
    layer.innerHTML = svg;
    if (moving) {
      const now = clock ? clock.now() : (time ?? 0);
      painted.current = { play, time: now };
      if (layout) paintCoachBoard(layer, play, now, layout.pieces);
      return;
    }
    if (painted.current) {
      const { play: shown, time: until } = painted.current;
      drawn.current = { pieces: new Map(sampleCoachPieces(shown, until).map(piece => [piece.id, piece])) };
      painted.current = null;
    }
    // Between two phases the figures walk to their new places; a new one drops in.
    const frame = play.frames[index];
    const { frame: last, pieces: before } = drawn.current;
    const calm = !before.size || prefersReducedMotion();
    if (frame && !calm)
      for (const piece of frame.items) {
        const node = layer.querySelector<SVGGElement>(`[data-piece-id="${CSS.escape(piece.id)}"]`);
        if (!node || isArrowKind(piece.kind)) continue;
        const old = before.get(piece.id);
        if (!old) {
          if (last === frame.id) node.setAttribute("data-new", "");
        } else if (stage.landing.has(piece.id)) node.setAttribute("data-landing", "");
        else if (last !== frame.id && (old.x !== piece.x || old.y !== piece.y))
          node.animate?.(
            [
              { transform: `translate(${old.x}px, ${old.y}px)` },
              { transform: `translate(${piece.x}px, ${piece.y}px)` },
            ],
            { duration: 380, easing: "cubic-bezier(0.32, 0.72, 0, 1)" },
          );
      }
    stage.landing.clear();
    drawn.current = { frame: frame?.id, pieces: new Map(frame?.items.map(piece => [piece.id, piece])) };
    // The clock and the time prop paint on their own below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [svg]);

  useEffect(() => {
    if (!moving || !clock || !layout) return;
    const paint = () => {
      if (!stage.layer) return;
      if (painted.current) painted.current.time = clock.now();
      paintCoachBoard(stage.layer, play, clock.now(), layout.pieces);
    };
    paint();
    return clock.subscribe(paint);
  }, [clock, layout, moving, play, stage, svg]);
  useLayoutEffect(() => {
    if (moving && !clock && layout && stage.layer) paintCoachBoard(stage.layer, play, time ?? 0, layout.pieces);
  }, [clock, layout, moving, play, stage, svg, time]);

  const ground = coachGround(sport, pitch, look);
  const plane = layout && {
    transform: cameraTransform(layout.camera),
    "--cf": layout.pieces.figure,
    "--cf-up": layout.pieces.rise ?? 1,
    "--cf-k": layout.camera.scale,
  };
  return (
    <div
      ref={stage.setRoot}
      className={[board.stage, className].filter(Boolean).join(" ")}
      data-look={look}
      data-stand={stand || undefined}
      data-turning={turning}
      data-material={ground.material}
      style={{ ...style, backgroundColor: ground.around }}
      {...props}
    >
      <div className={board.glass} ref={stage.setGlass}>
        <div
          className={board.seat}
          style={layout ? { perspective: Math.round(layout.camera.distance) + "px" } : undefined}
        >
          <div className={board.plane} style={(plane as CSSProperties | null) ?? undefined}>
            <div
              className={board.floor}
              style={
                layout
                  ? {
                      left: -layout.bleed.left,
                      top: -layout.bleed.top,
                      width: layout.view.width + layout.bleed.left + layout.bleed.right,
                      height: layout.view.height + layout.bleed.top + layout.bleed.bottom,
                    }
                  : undefined
              }
              dangerouslySetInnerHTML={{ __html: floor }}
            />
            <div className={board.pieces} ref={stage.setLayer} />
          </div>
        </div>
      </div>
      <div className={board.haze} aria-hidden="true" />
      {children}
    </div>
  );
}
