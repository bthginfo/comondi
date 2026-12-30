"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { coachKit } from "@/lib/coach/kit";
import { frameAt, type CoachPlay } from "@/lib/coach/model";
import { paintCoachBoard } from "@/lib/coach/motion-dom";
import { renderCoachBoard } from "@/lib/coach/scene";
import { coachSport } from "@/lib/coach/sports";
import { coachGround, type CoachLook } from "@/lib/coach/surface";
import { applyMatrix, coachView } from "@/lib/coach/view";
import board from "./board.module.css";
import { useCoachPlayback } from "./coach-playback";
import { useCoachBrand } from "./coach-ui";

export interface CoachPictureProps {
  play: CoachPlay;
  /** The play runs in the picture, again and again. Without it the first phase stands still. */
  running?: boolean;
  /** Size the picture is drawn for; it scales with its box. */
  width?: number;
  height?: number;
  /** Size of the shirts relative to the field. */
  figure?: number;
  look?: CoachLook;
  turned?: boolean;
  /** Drawn at once instead of when it comes into sight. */
  eager?: boolean;
  names?: boolean;
  /** The whole field instead of the part where the play happens. */
  whole?: boolean;
  className?: string;
  children?: ReactNode;
}

/**
 * Pictures nobody has reached yet are drawn one after the other while the browser has nothing else to do. So there is
 * no empty field when somebody swipes quickly. Very long libraries leave the rest to the moment it comes close.
 */
const waiting = new Set<() => void>();
const ahead = 48;
let drawn = 0;
let planned = false;
function drawNext() {
  planned = false;
  const [draw] = waiting;
  if (!draw || drawn >= ahead) return;
  waiting.delete(draw);
  drawn++;
  draw();
  plan();
}
function plan() {
  if (planned || !waiting.size || drawn >= ahead) return;
  planned = true;
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(drawNext, { timeout: 1200 });
  else window.setTimeout(drawNext, 50);
}

/** Enough that a shirt on the line, at a corner for instance, is not cut off. */
const air = { top: 18, right: 18, bottom: 12, left: 18 };
interface PictureSize {
  width: number;
  height: number;
  figure: number;
}
/** The camera of a small picture: close to where the play happens, or the whole field. */
export const pictureView = (play: CoachPlay, { width, height, figure }: PictureSize, turned?: boolean, whole = false) =>
  coachView(play, { width, height, turned, figure, close: !whole, inset: air });
/** The lower corner in which fewer figures stand when the play begins, for a button of `size` picture units. */
export function freeCorner(play: CoachPlay, picture: PictureSize, size: number): "left" | "right" {
  const view = pictureView(play, picture);
  const inTheWay = (x: number) =>
    play.frames[0].items.filter(piece => {
      if (piece.kind === "zone" || piece.kind === "ring") return false;
      const point = applyMatrix(view.board, piece.x, piece.y);
      return Math.hypot(point.x - x, point.y - (view.height - size * 0.8)) < size / 2 + 22 * view.figure;
    }).length;
  return inTheWay(size * 0.8) > inTheWay(view.width - size * 0.8) ? "right" : "left";
}

/**
 * A play as a small picture that can come alive. Still and moving picture share one camera, so nothing jumps when it
 * starts, and pictures far down a page are only drawn when somebody gets there.
 */
export function CoachPicture({
  play,
  running = false,
  width = 400,
  height = 248,
  figure = 1.24,
  look = "field",
  turned,
  eager = false,
  names = false,
  whole = false,
  className,
  children,
}: CoachPictureProps) {
  const brand = useCoachBrand();
  const sceneKey = useId();
  const box = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(eager);
  const playback = useCoachPlayback(play, { quiet: true });
  const { clock, seek, pause, toggle, setLoop, playing, duration } = playback;
  const wanted = useRef(false);
  const index = running ? frameAt(play, playback.time) : 0;

  useEffect(() => {
    const node = box.current;
    if (near || !node) return;
    if (typeof IntersectionObserver === "undefined") return setNear(true);
    const draw = () => setNear(true);
    // A whole screen before it is reached; `scrollMargin` does the same for a shelf that is pushed sideways.
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) draw();
      },
      { rootMargin: "100% 50%", scrollMargin: "0px 100%" } as IntersectionObserverInit,
    );
    observer.observe(node);
    waiting.add(draw);
    plan();
    return () => {
      observer.disconnect();
      waiting.delete(draw);
    };
  }, [near]);

  useEffect(() => {
    if (running === wanted.current) return;
    wanted.current = running;
    if (running && duration) {
      setLoop("all");
      seek(0);
      toggle();
    } else {
      pause();
      seek(0);
    }
  }, [duration, pause, running, seek, setLoop, toggle]);

  const view = useMemo(
    () => pictureView(play, { width, height, figure }, turned, whole),
    [figure, height, play, turned, whole, width],
  );
  const svg = useMemo(() => {
    if (!near) return "";
    return renderCoachBoard(play, 0, {
      frameIndex: index,
      variant: running ? "play" : "edit",
      view,
      look,
      brand,
      kit: coachKit(brand, coachGround(coachSport(play), play.pitch, look).base),
      names,
      detail: width > 520,
      sceneKey,
    }).replace(/role="img" aria-label="[^"]*"/u, 'aria-hidden="true"');
  }, [brand, index, look, names, near, play, running, sceneKey, view, width]);

  useLayoutEffect(() => {
    if (!running || !playing) return;
    const paint = () => {
      if (layer.current) paintCoachBoard(layer.current, play, clock.now(), view);
    };
    paint();
    return clock.subscribe(paint);
  }, [clock, play, playing, running, svg, view]);

  return (
    <div
      ref={box}
      className={[board.picture, className].filter(Boolean).join(" ")}
      style={{
        aspectRatio: `${width} / ${height}`,
        backgroundColor: coachGround(coachSport(play), play.pitch, look).around,
      }}
    >
      <div ref={layer} dangerouslySetInnerHTML={{ __html: svg }} />
      {children}
    </div>
  );
}
