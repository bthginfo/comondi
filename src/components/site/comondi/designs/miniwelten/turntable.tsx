"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from "react";
import { useReducedMotion } from "../motion";
import { cx, useSeen, vars } from "./lib";
import { frontPicture, turnFrames, turnPicture } from "./media";
import spots from "./spots.json";
import css from "./turntable.module.css";

export interface Place {
  id: string;
  label: string;
  /** Where it is on the world: latitude, longitude, height of the marker above the ground. */
  spot: readonly number[];
}

const step = 360 / turnFrames;
const turnOf = (degrees: number) => ((degrees % 360) + 360) % 360;
/** Way from one direction to another, at most half a turn. */
const shortest = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;

/** Which part of a world a service belongs to. Editors write free text, so the words decide; the rest gets free places. */
const words: Record<string, RegExp>[] = [
  { a: /projekt|programm/i, b: /prozess|ablauf|abläuf/i, c: /organisation|rolle/i, d: /anforder/i },
  {
    b: /change|veränder|beteilig/i,
    c: /coaching|reflekt/i,
    d: /kultur|kommunik/i,
    a: /agil|arbeitsweise|transformation/i,
  },
  { a: /method/i, d: /tool|werkzeug/i, c: /begleit|operativ/i, b: /verbund|verbind|arbeitsweise/i },
  { b: /potenzial/i, c: /anwendung/i, d: /befähig|team/i, a: /alltag|\bki\b/i },
];
export function placesFor(world: number, entries: readonly { id: string; label: string }[]): Place[] {
  const own = spots.worlds[world] as Record<string, number[]>;
  const used = new Set<string>();
  const found = entries.map(({ label }) => {
    const text = label.replaceAll("\u00ad", "");
    const key = Object.keys(words[world]).find(name => !used.has(name) && words[world][name].test(text));
    if (key) used.add(key);
    return key;
  });
  return entries.map((entry, index) => {
    const key = found[index] ?? Object.keys(own).find(name => !used.has(name));
    if (key) used.add(key);
    return { ...entry, spot: key ? own[key] : [8, 40 + index * 67, 0.22] };
  });
}

/** Position of a place in the picture (0…1), and how far it looks towards us (below 0: on the back). */
function project([latitude, longitude, height]: readonly number[], yaw: number) {
  const { elevation, distance, half, up } = spots.view;
  const [la, lo, e] = [latitude, longitude - yaw, elevation].map(value => (value * Math.PI) / 180);
  const r = 1 + height;
  const x = r * Math.cos(la) * Math.sin(lo),
    y = -r * Math.cos(la) * Math.cos(lo),
    z = r * Math.sin(la) - up;
  const depth = y * Math.cos(e) - z * Math.sin(e) + distance;
  const scale = distance / depth / half / 2;
  return {
    x: 0.5 + x * scale,
    y: 0.5 - (y * Math.sin(e) + z * Math.cos(e)) * scale,
    facing: Math.cos(la) * Math.cos(lo) * Math.cos(e) + Math.sin(la) * Math.sin(e),
  };
}

/**
 * A world that turns under the finger, the mouse and the arrow keys. A chosen place is turned to the front on the
 * shortest way and marked. The first picture is in the document. Once the world is in sight it loads the four pictures of
 * a small swing; the whole turn only loads when somebody reaches for it.
 */
export function Turntable({
  world,
  places,
  active,
  onActive,
  moving,
  editable = false,
  priority = false,
  label,
  className,
}: {
  world: number;
  places: Place[];
  active?: string;
  onActive?: (id: string) => void;
  /** Turns by itself (to a chosen place, small hint at the start) are allowed. */
  moving: boolean;
  editable?: boolean;
  priority?: boolean;
  /** Name of the world, for screen readers. */
  label: string;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const marks = useRef<HTMLDivElement>(null);
  const pictures = useRef<(HTMLImageElement | undefined)[]>([]);
  const yaw = useRef(0);
  const shown = useRef(-1);
  const motion = useRef(0);
  const asked = useRef(new Set<number>());
  const whole = useRef(false);
  const touched = useRef(false);
  const drag = useRef<{ from: number; x: number; time: number; speed: number } | undefined>(undefined);
  const [ready, setReady] = useState(false);
  const [front, setFront] = useState(0);
  const calm = useReducedMotion() || !moving;
  const spotsKey = useMemo(() => places.map(place => place.spot.join()).join(";"), [places]);

  const draw = useCallback(() => {
    const wanted = Math.round(turnOf(yaw.current) / step) % turnFrames;
    let index = wanted;
    // Until everything is here the nearest loaded picture stands in.
    for (let gap = 0; gap <= turnFrames / 2; gap++) {
      const candidate = [wanted + gap, wanted - gap + turnFrames].map(value => value % turnFrames);
      const hit = candidate.find(value => pictures.current[value]);
      if (hit !== undefined) {
        index = hit;
        break;
      }
      if (gap === turnFrames / 2) index = 0;
    }
    if (index === shown.current) return;
    shown.current = index;
    // The view from the front exists in a finer picture, which is the image below the canvas.
    box.current?.toggleAttribute("data-front", index === 0);
    const picture = pictures.current[index];
    const context = canvas.current?.getContext("2d");
    if (picture && context) {
      context.clearRect(0, 0, context.canvas.width, context.canvas.height);
      context.drawImage(picture, 0, 0, context.canvas.width, context.canvas.height);
      setReady(true);
    }
    marks.current?.querySelectorAll<HTMLElement>("[data-spot]").forEach(mark => {
      const at = project(mark.dataset.spot!.split(",").map(Number), index * step);
      mark.style.setProperty("--x", `${(at.x * 100).toFixed(2)}%`);
      mark.style.setProperty("--y", `${(at.y * 100).toFixed(2)}%`);
      mark.toggleAttribute("data-behind", at.facing < 0.02);
      const button = mark.querySelector("button");
      if (button) button.tabIndex = at.facing < 0.02 ? -1 : 0;
    });
  }, []);

  /** Loads pictures of the turn: all of them, coarse to fine, or only the ones of a short swing. */
  const load = useCallback(
    (only?: number[]) => {
      if (editable || whole.current) return;
      whole.current = !only;
      // Every fourth picture comes first, so an early turn already works.
      const all = Array.from({ length: turnFrames }, (_, index) => index);
      const order = (only ?? [0, 2, 1, 3].flatMap(from => all.filter(index => index % 4 === from))).filter(
        index => !asked.current.has(index),
      );
      for (const index of order) asked.current.add(index);
      let next = 0;
      const work = async () => {
        while (next < order.length && box.current) {
          const index = order[next++];
          const picture = new Image();
          picture.decoding = "async";
          picture.src = turnPicture(world, index);
          try {
            await picture.decode();
            pictures.current[index] = picture;
            // It may be nearer to the present turn than the picture that stands in.
            draw();
          } catch {
            // A missing picture is bridged by its neighbours.
          }
        }
      };
      return Promise.all(Array.from({ length: 5 }, work));
    },
    [draw, editable, world],
  );

  const stop = useCallback(() => cancelAnimationFrame(motion.current), []);
  const turnTo = useCallback(
    (target: number, duration = 0) => {
      stop();
      const from = yaw.current,
        way = shortest(from, target);
      const time = duration || Math.min(1500, 500 + Math.abs(way) * 6);
      if (calm || Math.abs(way) < 1) {
        yaw.current = turnOf(target);
        draw();
        setFront(Math.round(yaw.current));
        return;
      }
      const begin = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - begin) / time);
        const eased = t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
        yaw.current = from + way * eased;
        draw();
        if (t < 1) motion.current = requestAnimationFrame(tick);
        else {
          yaw.current = turnOf(target);
          setFront(Math.round(yaw.current));
        }
      };
      motion.current = requestAnimationFrame(tick);
    },
    [calm, draw, stop],
  );

  // Positions of the marks before the first turn.
  useEffect(() => {
    shown.current = -1;
    draw();
  }, [draw, spotsKey]);
  useEffect(() => stop, [stop]);

  // A chosen place comes to the front.
  const chosen = places.find(place => place.id === active);
  const target = chosen?.spot[1];
  useEffect(() => {
    if (target === undefined || editable) return;
    touched.current = true;
    void load();
    turnTo(turnOf(target));
  }, [target, active, editable, load, turnTo]);

  // First sight: a small swing shows that the world can be turned.
  useSeen(box, () => {
    const saving = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;
    if (editable || saving || calm) return;
    void load([0, 1, 2, 3].map(index => (turnFrames - index) % turnFrames))?.then(() => {
      if (touched.current || !box.current) return;
      const begin = performance.now();
      const tick = (now: number) => {
        const t = Math.min(1, (now - begin) / 1900);
        yaw.current = -34 * Math.sin(Math.PI * t) ** 2;
        draw();
        if (t < 1 && !touched.current) motion.current = requestAnimationFrame(tick);
      };
      motion.current = requestAnimationFrame(tick);
    });
  });

  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button || (event.target as Element).closest("button")) return;
    touched.current = true;
    stop();
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { from: event.clientX, x: event.clientX, time: event.timeStamp, speed: 0 };
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const now = drag.current;
    if (!now || !box.current) return;
    // A finger that only scrolls the page does not load the turn.
    if (Math.abs(event.clientX - now.from) > 4) void load();
    const way = event.clientX - now.x;
    const turn = (way / box.current.clientWidth) * 230;
    const time = Math.max(1, event.timeStamp - now.time);
    yaw.current -= turn;
    drag.current = {
      from: now.from,
      x: event.clientX,
      time: event.timeStamp,
      speed: now.speed * 0.6 - (turn / time) * 0.4,
    };
    draw();
  };
  const up = () => {
    let speed = drag.current?.speed ?? 0;
    const last = drag.current;
    drag.current = undefined;
    if (!last) return;
    if (calm || Math.abs(speed) < 0.02) return setFront(Math.round(turnOf(yaw.current)));
    let then = performance.now();
    const roll = (now: number) => {
      const time = Math.min(40, now - then);
      then = now;
      yaw.current += speed * time;
      speed *= Math.exp(-time / 340);
      draw();
      if (Math.abs(speed) > 0.012) motion.current = requestAnimationFrame(roll);
      else setFront(Math.round(turnOf(yaw.current)));
    };
    motion.current = requestAnimationFrame(roll);
  };
  const key = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.target !== event.currentTarget) return;
    const by = { ArrowLeft: -30, ArrowRight: 30, ArrowDown: -30, ArrowUp: 30, PageDown: -90, PageUp: 90 }[event.key];
    if (by === undefined && event.key !== "Home") return;
    event.preventDefault();
    touched.current = true;
    void load();
    turnTo(by === undefined ? 0 : turnOf(Math.round(yaw.current / 10) * 10 + by), 420);
  };
  const nearest = places.reduce<Place | undefined>((best, place) => {
    const gap = Math.abs(shortest(front, place.spot[1]));
    return gap < 50 && (!best || gap < Math.abs(shortest(front, best.spot[1]))) ? place : best;
  }, undefined);

  return (
    <div
      ref={box}
      className={cx(css.table, className)}
      data-ready={ready || undefined}
      {...(editable
        ? {}
        : {
            onPointerDown: down,
            onPointerMove: move,
            onPointerUp: up,
            onPointerCancel: up,
            onPointerEnter: (event: PointerEvent) => event.pointerType === "mouse" && void load(),
          })}
    >
      <img
        src={frontPicture(world)}
        srcSet={`${turnPicture(world, 0)} 720w, ${frontPicture(world)} 1200w`}
        sizes="(max-width: 760px) 100vw, 840px"
        alt=""
        width={1200}
        height={1200}
        loading={priority ? "eager" : "lazy"}
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        draggable={false}
      />
      <canvas ref={canvas} width={720} height={720} aria-hidden="true" />
      {/* Its own element beside the marks: a slider must not contain other controls. */}
      {!editable && (
        <div
          className={css.hold}
          role="slider"
          tabIndex={0}
          aria-label={`${label} drehen`}
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={front}
          aria-valuetext={nearest ? `Vorn: ${nearest.label.replaceAll("\u00ad", "")}` : `${front} Grad`}
          onKeyDown={key}
        />
      )}
      <div ref={marks} className={css.marks}>
        {places.map(place => {
          const at = project(place.spot, 0);
          const behind = at.facing < 0.02;
          return (
            <span
              key={place.id}
              data-spot={place.spot.join()}
              data-active={place.id === active || undefined}
              data-behind={behind || undefined}
              className={css.mark}
              style={vars({ "--x": `${(at.x * 100).toFixed(2)}%`, "--y": `${(at.y * 100).toFixed(2)}%` })}
            >
              {editable ? (
                <i aria-hidden="true" />
              ) : (
                <button
                  type="button"
                  aria-label={place.label.replaceAll("\u00ad", "")}
                  aria-pressed={place.id === active}
                  tabIndex={behind ? -1 : 0}
                  onClick={() => onActive?.(place.id)}
                >
                  <i aria-hidden="true" />
                </button>
              )}
              <b aria-hidden="true">{place.label}</b>
            </span>
          );
        })}
      </div>
    </div>
  );
}
