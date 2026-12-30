"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import type { Kit } from "../kit";
import { still, stillSize, type StillName } from "./media";
import base from "./base.module.css";

export const cx = (...names: (string | false | undefined)[]) => names.filter(Boolean).join(" ");
export const vars = (values: Record<`--${string}`, string | number | undefined>) => values as CSSProperties;

/** Rendered picture of the world. Always decoration: what it says is written next to it. */
export function Still({
  name,
  className,
  priority = false,
  style,
}: {
  name: StillName;
  className?: string;
  priority?: boolean;
  style?: CSSProperties;
}) {
  const [width, height] = stillSize(name);
  return (
    <img
      src={still(name)}
      alt=""
      width={width}
      height={height}
      className={className}
      style={style}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      draggable={false}
    />
  );
}

/** Knob of a button and mark of a link. */
export const Arrow = ({ className = base.arrow }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true" focusable="false">
    <path d="M5 12h13M12.5 6.5 18 12l-5.5 5.5" />
  </svg>
);

export const Actions = ({ k, href, className }: { k: Kit; href?: string; className?: string }) =>
  k.has("primaryLabel") || k.has("secondaryLabel") ? (
    <div className={cx(base.actions, className)}>
      {k.action("primary", base.button, <Arrow />, href)}
      {k.action("secondary", base.link, <Arrow />)}
    </div>
  ) : null;

/** Heading, then one block of text that starts with the extra line in bold. */
export function Intro({
  k,
  size = "h2",
  className,
  children,
}: {
  k: Kit;
  size?: "h1" | "h2";
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cx(base.intro, className)}>
      {k.text("heading", "p", base[size])}
      {(k.has("subheading") || k.has("text")) && (
        <div className={base.lead}>
          {k.text("subheading", "p", base.kicker)}
          {k.text("text", "p")}
        </div>
      )}
      {children}
    </div>
  );
}

/** Width of an element for drawings that must not be stretched; the server draws them for `initial`. */
export function useWidth<T extends HTMLElement>(ref: RefObject<T | null>, initial: number) {
  const [width, setWidth] = useState(initial);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(entries => setWidth(Math.round(entries[0].contentRect.width) || initial));
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, initial]);
  return width;
}

export type Point = readonly [number, number];
/** Points along a line with rounded corners, close enough together to be drawn and driven on. */
export function rounded(corners: readonly Point[], radius: number): Point[] {
  const out: Point[] = [corners[0]];
  for (let i = 1; i < corners.length - 1; i++) {
    const [a, b, c] = [corners[i - 1], corners[i], corners[i + 1]];
    const before = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const after = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
    const r = Math.min(radius, before / 2, after / 2);
    const from: Point = [b[0] + ((a[0] - b[0]) * r) / before, b[1] + ((a[1] - b[1]) * r) / before];
    const to: Point = [b[0] + ((c[0] - b[0]) * r) / after, b[1] + ((c[1] - b[1]) * r) / after];
    for (let step = 0; step <= 12; step++) {
      const t = step / 12;
      const u = 1 - t;
      out.push([
        u * u * from[0] + 2 * u * t * b[0] + t * t * to[0],
        u * u * from[1] + 2 * u * t * b[1] + t * t * to[1],
      ]);
    }
  }
  out.push(corners[corners.length - 1]);
  return out;
}
export const pathOf = (points: readonly Point[]) =>
  points.map(([x, y], index) => `${index ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

/** A line that knows its length: position and direction at a distance from its start. */
export function measured(points: readonly Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = lengths[lengths.length - 1] || 1;
  const at = (distance: number): Point => {
    const d = Math.min(length, Math.max(0, distance));
    let low = 0,
      high = points.length - 1;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (lengths[middle] <= d) low = middle;
      else high = middle;
    }
    const t = (d - lengths[low]) / (lengths[high] - lengths[low] || 1);
    return [
      points[low][0] + (points[high][0] - points[low][0]) * t,
      points[low][1] + (points[high][1] - points[low][1]) * t,
    ];
  };
  /** Distance at which the line passes closest to a point. */
  const nearest = (point: Point) => {
    let best = 0,
      gap = Infinity;
    points.forEach(([x, y], index) => {
      const distance = Math.hypot(x - point[0], y - point[1]);
      if (distance < gap) [gap, best] = [distance, lengths[index]];
    });
    return best;
  };
  return { points, length, at, nearest };
}
export type Line = ReturnType<typeof measured>;

/** Rails and sleepers seen from above. */
export function Rails({ line, gauge = 13, className }: { line: Line; gauge?: number; className?: string }) {
  const side = (sign: 1 | -1) =>
    line.points.map(([x, y], index): Point => {
      const [a, b] = [line.points[Math.max(0, index - 1)], line.points[Math.min(line.points.length - 1, index + 1)]];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [x - ((b[1] - a[1]) / l) * sign * (gauge / 2), y + ((b[0] - a[0]) / l) * sign * (gauge / 2)];
    });
  return (
    <g className={cx(base.rails, className)}>
      <path d={pathOf(line.points)} className={base.sleepers} strokeWidth={gauge * 2} />
      <path d={pathOf(side(1))} className={base.rail} />
      <path d={pathOf(side(-1))} className={base.rail} />
    </g>
  );
}

/** Three cars seen from above that follow a line. */
const cars = ["top-front", "top-middle", "top-end"] as const;
export function moveTrain(box: HTMLElement | null, line: Line, distance: number, car: number) {
  if (!box) return;
  [...box.children].forEach((child, index) => {
    const d = distance - index * car * 0.93;
    const [ax, ay] = line.at(d - car * 0.28),
      [bx, by] = line.at(d + car * 0.28);
    const angle = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
    (child as HTMLElement).style.transform =
      `translate(${((ax + bx) / 2).toFixed(1)}px, ${((ay + by) / 2).toFixed(1)}px) translate(-50%, -50%) rotate(${angle.toFixed(1)}deg)`;
  });
}
export const TopTrain = ({
  ref,
  car,
  className,
}: {
  ref?: RefObject<HTMLDivElement | null>;
  car: number;
  className?: string;
}) => (
  <div ref={ref} className={cx(base.topTrain, className)} aria-hidden="true" style={vars({ "--car": `${car}px` })}>
    {cars.map(name => (
      <Still key={name} name={name} />
    ))}
  </div>
);

/** Remembers the last value for a colour change that grows out of the picture. */
export function usePrevious<T>(value: T) {
  const [pair, setPair] = useState<[T, T]>([value, value]);
  if (pair[1] !== value) setPair([pair[1], value]);
  return pair[1] !== value ? pair[1] : pair[0];
}

/** Runs once an element comes near the screen. */
export function useSeen<T extends HTMLElement>(ref: RefObject<T | null>, onSeen: () => void, margin = "0px") {
  const callback = useRef(onSeen);
  useEffect(() => {
    callback.current = onSeen;
  });
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new IntersectionObserver(
      entries => {
        if (!entries.some(entry => entry.isIntersecting)) return;
        observer.disconnect();
        callback.current();
      },
      { rootMargin: margin, threshold: 0.3 },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref, margin]);
}

/** On phones a world stands above its list of places: bring it back into view, so its turn can be seen. */
export function showWorld(container: Element | null | undefined, calm: boolean) {
  const table = container?.querySelector('[role="slider"]')?.getBoundingClientRect();
  if (table && table.top < -table.height * 0.2)
    scrollBy({ top: table.top - 76, behavior: calm ? "instant" : "smooth" });
}
