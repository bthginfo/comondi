"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type RefObject,
} from "react";
import { questionsHref } from "@/lib/comondi-sections";
import { ContentLink } from "../../../editable";
import { derivedFrom } from "../../../derived";
import type { FilmSource } from "../film";
import { filmPicture } from "../film";
import { SceneFilm, type FilmHandle } from "../scene-film";
import { clamp01, restingPosition, scrollToTrack, useReducedMotion, useTrack } from "../motion";
import { Actions, cx, Heading, sectionProps, Seam, type View } from "./parts";
import { climb } from "./media";
import { profileCamps, profileLine, profilePoints } from "./terrain-data";
import base from "./gipfel.module.css";
import s from "./ride.module.css";

/** Place of a camp on the elevation profile; other numbers of stages spread evenly over the way. */
export function campPoint(index: number, count: number): readonly [number, number] {
  if (count === profileCamps.length) return profileCamps[index];
  const from = profileCamps[0][0],
    to = profileCamps.at(-1)![0];
  const x = count < 2 ? from : from + ((to - from) * index) / (count - 1);
  return [x, heightAt(x)];
}
/** Height of the way at a distance. */
export function heightAt(x: number) {
  const after = profilePoints.findIndex(point => point[0] >= x);
  if (after <= 0) return profilePoints[after === 0 ? 0 : profilePoints.length - 1][1];
  const [x0, y0] = profilePoints[after - 1],
    [x1, y1] = profilePoints[after];
  return y0 + ((y1 - y0) * (x - x0)) / Math.max(0.001, x1 - x0);
}
/** Distance on the profile for a position between the stages (0 = first, 1.5 = between second and third). */
export function wayAt(position: number, count: number) {
  const last = count - 1;
  const at = Math.min(last, Math.max(0, position));
  const from = Math.min(Math.floor(at), Math.max(0, last - 1));
  const a = campPoint(from, count)[0];
  const b = campPoint(Math.min(last, from + 1), count)[0];
  return a + (b - a) * (at - from);
}

/** The profile is drawn a little higher than the mountain, so the names have room below the line. */
export const profileHeight = 400;
/** … and a little wider, so the flag fits behind the last camp. */
export const profileWidth = 1060;
/** Outline of the mountain below the way. */
export const profileMass = `${profileLine}H${profileWidth}V${profileHeight}H0V${profilePoints[0][1]}Z`;

/** The ride: six camps and one step back. Every stage is one stop of the film. */
const film: FilmSource = climb;
const lastStop = film.stops.length - 1;

/**
 * Two pictures of the film only blend on a short piece of the way between them, and as soon as the page rests the camera
 * settles on the nearer one: nobody stands twice in a picture somebody looks at.
 */
function useCamera(camera: RefObject<FilmHandle | null>) {
  const timer = useRef(0);
  const settling = useRef(0);
  const stop = useCallback(() => {
    clearTimeout(timer.current);
    cancelAnimationFrame(settling.current);
  }, []);
  useEffect(() => stop, [stop]);
  return useCallback(
    (frame: number) => {
      stop();
      const show = (at: number) => camera.current?.seek(at / (film.count - 1));
      const whole = Math.floor(frame);
      const from = whole + clamp01((frame - whole - 0.28) / 0.44);
      show(from);
      const to = Math.round(from);
      if (from === to) return;
      timer.current = window.setTimeout(() => {
        const start = performance.now();
        const step = (now: number) => {
          const part = clamp01((now - start) / 220);
          show(from + (to - from) * part);
          if (part < 1) settling.current = requestAnimationFrame(step);
        };
        settling.current = requestAnimationFrame(step);
      }, 90);
    },
    [camera, stop],
  );
}

/**
 * The way up. While the page scrolls, the camera climbs from camp to camp; the elevation profile below shows where it
 * is and takes it somewhere else (drag, tap, arrow keys). Without scripts, with reduced motion and in the CMS the
 * stages stand below each other, each with the picture of its camp.
 */
export function Ride(props: View) {
  const { kit, motion, anchors, editable } = props;
  const { c, items, itemText, sub, has, text } = kit;
  const reduced = useReducedMotion();
  const track = useRef<HTMLDivElement>(null);
  const camera = useRef<FilmHandle>(null);
  const seek = useCamera(camera);
  const [active, setActive] = useState(0);
  const count = items.length;
  const riding = motion.scenes && count > 1;
  const live = riding && !reduced;
  const stops = count + 1;
  /* Stage → stop of the film: with six stages each has its camp, any other number spreads over the way. */
  const stopOf = useCallback((position: number) => (position / (stops - 1)) * lastStop, [stops]);

  useTrack(
    track,
    progress => {
      const position = restingPosition(progress, stops, 0.46);
      const stop = stopOf(position);
      const lower = Math.min(lastStop - 1, Math.floor(stop));
      const frame = film.stops[lower] + (film.stops[lower + 1] - film.stops[lower]) * (stop - lower);
      seek(frame);
      const element = track.current;
      if (element) {
        element.style.setProperty("--day", (position / (stops - 1)).toFixed(4));
        const x = wayAt(Math.min(position, count - 1), count);
        element.style.setProperty("--way", (x / profileWidth).toFixed(4));
        element.style.setProperty("--height", (heightAt(x) / profileHeight).toFixed(4));
      }
      setActive(Math.min(count - 1, Math.round(position)));
    },
    { enabled: live },
  );
  const go = (index: number, smooth = true) => {
    const element = track.current;
    if (element) scrollToTrack(element, clamp01(index / (stops - 1)), smooth);
  };
  return (
    <section {...sectionProps(props, s.ride, "snow")} data-riding={riding || undefined}>
      <Seam kind={2} />
      {anchors}
      <div className={cx(base.wrap, s.head)}>
        <Heading kit={kit} />
      </div>
      <div className={s.track} ref={track} style={{ "--stops": stops } as CSSProperties}>
        <div className={s.stage}>
          {riding && (
            <div className={s.sky} aria-hidden="true">
              <i />
              <i />
            </div>
          )}
          {riding && (
            <SceneFilm
              source={film}
              ref={camera}
              moving
              smallBelow={901}
              className={s.film}
              width={climb.width}
              height={climb.height}
              alt="Kamerafahrt am Bergmodell entlang: sechs Lager am pinken Weg, vom Zeltplatz bis zum Gipfel mit der Bergziege."
            />
          )}
          <ol className={s.stations}>
            {items.map((entry, index) => (
              <li
                key={entry.id}
                data-item-id={entry.id}
                className={s.station}
                data-active={index === active || undefined}
                /* Tab moves from button to button, and the camera comes along */
                onFocus={live && index !== active ? () => go(index, false) : undefined}
              >
                <img
                  className={s.still}
                  src={filmPicture(film, "large", film.stops[Math.round(stopOf(index))])}
                  width={climb.width}
                  height={climb.height}
                  loading="lazy"
                  decoding="async"
                  alt=""
                />
                <div className={s.board}>
                  {itemText(entry, index, "title", sub)}
                  {itemText(entry, index, "label", "p", s.claim)}
                  {itemText(entry, index, "text", "p", s.copy)}
                  <ContentLink
                    href={questionsHref("/kontakt", [entry.title], "Hier stehen wir gerade:")}
                    editable={editable}
                    className={s.here}
                    label={`Hier stehen wir gerade: ${entry.title}`}
                  >
                    <span>Hier stehen wir gerade</span>
                  </ContentLink>
                </div>
              </li>
            ))}
          </ol>
          {count > 1 && (
            <Profile
              titles={items.map(entry => entry.title)}
              active={active}
              choose={live ? go : undefined}
              editable={editable}
            />
          )}
        </div>
      </div>
      {(has("caption") || c.secondaryLabel || c.primaryLabel || editable) && (
        <div className={cx(base.wrap, s.end)}>
          {has("caption") && text("caption", "p", s.motto)}
          <Actions kit={kit} />
        </div>
      )}
    </section>
  );
}

/**
 * Elevation profile of the trail. During the ride it is a slider for the camera (drag, tap, arrow keys); without the ride
 * (reduced motion, no script, CMS canvas) all stages stand below each other and it is only the drawing of the way.
 */
function Profile({
  titles,
  active,
  choose,
  editable,
}: {
  titles: string[];
  active: number;
  choose?: (index: number, smooth?: boolean) => void;
  editable: boolean;
}) {
  const area = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);
  const count = titles.length;
  const current = choose ? active : count - 1;
  const pick = (index: number, smooth?: boolean) => choose?.(Math.min(count - 1, Math.max(0, index)), smooth);
  /** Position between the stages under the pointer. */
  const positionAt = (clientX: number) => {
    const box = area.current!.getBoundingClientRect();
    const x = clamp01((clientX - box.left) / box.width) * profileWidth;
    for (let index = 0; index < count - 1; index++) {
      const a = campPoint(index, count)[0],
        b = campPoint(index + 1, count)[0];
      if (x <= b) return index + clamp01((x - a) / (b - a));
    }
    return count - 1;
  };
  const down = (event: PointerEvent<HTMLDivElement>) => {
    if (event.button) return;
    dragging.current = true;
    event.currentTarget.setPointerCapture(event.pointerId);
    pick(Math.round(positionAt(event.clientX)));
  };
  const move = (event: PointerEvent<HTMLDivElement>) => {
    if (dragging.current) pick(positionAt(event.clientX), false);
  };
  const up = (event: PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    dragging.current = false;
    pick(Math.round(positionAt(event.clientX)));
  };
  const keys = (event: KeyboardEvent) => {
    const steps: Record<string, number> = {
      ArrowRight: current + 1,
      ArrowUp: current + 1,
      ArrowLeft: current - 1,
      ArrowDown: current - 1,
      Home: 0,
      End: count - 1,
      PageUp: current + 1,
      PageDown: current - 1,
    };
    if (!(event.key in steps)) return;
    event.preventDefault();
    pick(steps[event.key]);
  };
  const [x, y] = campPoint(current, count);
  const still = { "--way": x / profileWidth, "--height": y / profileHeight } as CSSProperties;
  const control = choose
    ? {
        role: "slider",
        tabIndex: 0,
        "aria-label": "Höhenprofil: Etappe wählen",
        "aria-valuemin": 1,
        "aria-valuemax": count,
        "aria-valuenow": current + 1,
        "aria-valuetext": `Etappe ${current + 1} von ${count}: ${titles[current]}`,
        onPointerDown: down,
        onPointerMove: move,
        onPointerUp: up,
        onPointerCancel: () => {
          dragging.current = false;
        },
        onKeyDown: keys,
      }
    : { "aria-hidden": true };
  return (
    <div
      className={s.profile}
      style={choose ? undefined : still}
      {...derivedFrom(editable, "Höhenprofil: Die Namen der Etappen kommen aus den Einträgen dieses Abschnitts.")}
    >
      <div className={s.slider} ref={area} data-live={choose ? "" : undefined} {...control}>
        <svg
          viewBox={`0 0 ${profileWidth} ${profileHeight}`}
          preserveAspectRatio="none"
          aria-hidden="true"
          focusable="false"
        >
          <path className={s.mass} d={profileMass} />
          <path className={s.line} d={profileLine} />
          <path className={s.done} d={profileLine} />
        </svg>
        {titles.map((title, index) => {
          const [left, top] = campPoint(index, count);
          return (
            <span
              key={index}
              className={s.camp}
              data-state={index === current ? "here" : index < current ? "done" : undefined}
              data-edge={index === 0 ? "start" : index === count - 1 ? "end" : undefined}
              style={{ left: `${(left / profileWidth) * 100}%`, top: `${(top / profileHeight) * 100}%` }}
              aria-hidden="true"
            >
              <b>{title}</b>
            </span>
          );
        })}
        <i className={s.walker} aria-hidden="true" />
      </div>
    </div>
  );
}
