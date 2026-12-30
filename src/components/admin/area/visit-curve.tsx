"use client";

import { useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { useAdminLanguage } from "../admin-language";
import { calmLine, datedDays, roundScale } from "./curve-shape";
import { spokenDay } from "./visit-words";
import { localeOf } from "./words";
import styles from "./visit-curve.module.css";

export interface CurveDay {
  date: string;
  value: number;
  /** The same day of the period before. */
  before?: number;
}
/** Something that went online on a day of the curve. */
export interface CurveEvent {
  date: string;
  title: string;
  image?: string;
  onOpen: () => void;
}

/** Room above the highest line for its number, and below the baseline for the dates. */
const ABOVE = 34;
const BELOW = 46;

/**
 * One period as one calm line, the period before it in grey, and on the baseline what was published in between. The
 * pointer, a finger or the arrow keys ask for a day; dragging with the mouse (or Shift and an arrow) chooses a part.
 */
export function VisitCurve({
  days,
  events,
  name,
  amount,
  legend,
  faded,
  running,
  onRange,
}: {
  days: readonly CurveDay[];
  events: readonly CurveEvent[];
  /** What the line counts, for screen readers. */
  name: string;
  /** "31 Besuche" */
  amount: (count: number) => string;
  legend: ReactNode;
  /** While the next numbers are on the way. */
  faded?: boolean;
  /** The last day is today: it is not over yet, and its part of the line says so. */
  running?: boolean;
  onRange?: (from: string, to: string) => void;
}) {
  const { t, language } = useAdminLanguage();
  const plot = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [at, setAt] = useState<number | null>(null);
  const [part, setPart] = useState<{ from: number; to: number } | null>(null);
  const [event, setEvent] = useState<number | null>(null);
  const anchor = useRef<number | null>(null);
  const fill = useId();
  const over = useId();
  useLayoutEffect(() => {
    const node = plot.current;
    if (!node) return;
    const measure = () => setSize({ width: node.clientWidth, height: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const number = new Intl.NumberFormat(localeOf(language));
  const { width, height } = size;
  const last = days.length - 1;
  const highest = Math.max(...days.map(day => Math.max(day.value, day.before ?? 0)), 1);
  const scale = roundScale(highest);
  const inset = { left: width < 560 ? 30 : 44, right: 16 };
  const base = height - BELOW;
  const x = (index: number) =>
    last === 0 ? width / 2 : inset.left + (index / last) * (width - inset.left - inset.right);
  const y = (value: number) => base - (value / scale.top) * (base - ABOVE);
  const line = calmLine(days.map((day, index) => ({ x: x(index), y: y(day.value) })));
  const compared = days.some(day => day.before !== undefined);
  const before = compared ? calmLine(days.map((day, index) => ({ x: x(index), y: y(day.before ?? 0) }))) : "";
  const peak = days.reduce((best, day, index) => (day.value > days[best].value ? index : best), 0);
  const dates = datedDays(days.length, width - inset.left - inset.right);
  // Half a day of numbers is no fall: the way to today is dotted, and the area ends with the last whole day.
  const open = Boolean(running) && days.length > 2;
  const until = open ? x(last - 1) : width;

  // Several things on one day share a place; the newest one shows its picture.
  const places = new Map<number, CurveEvent[]>();
  for (const entry of events) {
    const index = days.findIndex(day => day.date === entry.date);
    if (index >= 0) places.set(index, [...(places.get(index) ?? []), entry]);
  }

  const indexAt = (clientX: number) => {
    const box = plot.current!.getBoundingClientRect();
    const share = (clientX - box.left - inset.left) / Math.max(1, width - inset.left - inset.right);
    return Math.max(0, Math.min(last, Math.round(share * last)));
  };
  const choose = (range: { from: number; to: number }) => {
    setPart(null);
    setAt(null);
    anchor.current = null;
    onRange?.(days[range.from].date, days[range.to].date);
  };
  function onPointerDown(pointer: PointerEvent<HTMLDivElement>) {
    if (pointer.pointerType !== "mouse" || pointer.button !== 0 || !onRange) return setAt(indexAt(pointer.clientX));
    pointer.currentTarget.setPointerCapture(pointer.pointerId);
    anchor.current = indexAt(pointer.clientX);
  }
  function onPointerMove(pointer: PointerEvent<HTMLDivElement>) {
    const index = indexAt(pointer.clientX);
    setAt(index);
    if (anchor.current === null || pointer.buttons !== 1) return;
    const from = Math.min(anchor.current, index);
    const to = Math.max(anchor.current, index);
    setPart(from === to ? null : { from, to });
  }
  function onPointerUp() {
    if (part) choose(part);
    anchor.current = null;
  }
  function onKeyDown(key: KeyboardEvent<HTMLDivElement>) {
    // The keys ask for a day, wherever the pointer still lies.
    setEvent(null);
    if (key.key === "Escape" && (part || at !== null)) {
      key.stopPropagation();
      setPart(null);
      setAt(null);
      anchor.current = null;
      return;
    }
    if (key.key === "Enter" && part) {
      key.preventDefault();
      return choose(part);
    }
    const now = at ?? last;
    const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageUp: -7, PageDown: 7 }[key.key];
    const next = key.key === "Home" ? 0 : key.key === "End" ? last : step ? now + step : undefined;
    if (next === undefined) return;
    key.preventDefault();
    const index = Math.max(0, Math.min(last, next));
    if (key.shiftKey && onRange) {
      anchor.current ??= now;
      const from = Math.min(anchor.current, index);
      const to = Math.max(anchor.current, index);
      setPart(from === to ? null : { from, to });
    } else {
      anchor.current = null;
      setPart(null);
    }
    setAt(index);
  }

  const shown = at === null ? null : days[at];
  const spoken = (day: CurveDay) =>
    [
      spokenDay(day.date, language),
      amount(day.value),
      day.before === undefined ? "" : t("davor {n}", { n: number.format(day.before) }),
    ]
      .filter(Boolean)
      .join(", ");
  const chosen = part && days.slice(part.from, part.to + 1).reduce((sum, day) => sum + day.value, 0);
  const place = event === null ? null : places.get(event);

  return (
    <figure className={styles.curve} data-faded={faded || undefined}>
      <div ref={plot} className={styles.plot}>
        {width > 0 && (
          <>
            <div
              className={styles.surface}
              role="slider"
              tabIndex={0}
              aria-label={name}
              aria-valuemin={0}
              aria-valuemax={last}
              aria-valuenow={at ?? last}
              aria-valuetext={
                part && chosen !== null
                  ? t("{from} bis {to}, {amount}. Eingabetaste zeigt nur diese Tage.", {
                      from: spokenDay(days[part.from].date, language, "day"),
                      to: spokenDay(days[part.to].date, language, "day"),
                      amount: amount(chosen),
                    })
                  : spoken(days[at ?? last])
              }
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerLeave={pointer => {
                if (pointer.pointerType === "mouse" && anchor.current === null) setAt(null);
              }}
              onPointerCancel={() => {
                anchor.current = null;
                setPart(null);
              }}
              onBlur={() => {
                setAt(null);
                setPart(null);
              }}
              onKeyDown={onKeyDown}
            >
              <svg width={width} height={height} aria-hidden="true">
                <defs>
                  <linearGradient id={fill} x1="0" x2="0" y1="0" y2="1">
                    <stop offset="0" className={styles.fillTop} />
                    <stop offset="1" className={styles.fillEnd} />
                  </linearGradient>
                  <clipPath id={over}>
                    <rect x={0} y={0} width={until} height={height} />
                  </clipPath>
                </defs>
                {scale.lines.map(value => (
                  <g key={value}>
                    <path className={styles.gridline} d={`M0 ${Math.round(y(value)) + 0.5}H${width}`} />
                    <text className={styles.count} x={0} y={y(value) - 6}>
                      {number.format(value)}
                    </text>
                  </g>
                ))}
                {part && (
                  <rect
                    className={styles.part}
                    x={x(part.from)}
                    width={x(part.to) - x(part.from)}
                    y={ABOVE - 10}
                    height={base - ABOVE + 10}
                  />
                )}
                {days.length > 1 && (
                  <path fill={`url(#${fill})`} clipPath={`url(#${over})`} d={`${line}V${base}H${x(0)}Z`} />
                )}
                <path className={styles.baseline} d={`M0 ${Math.round(base) + 0.5}H${width}`} />
                {before && days.length > 1 && <path className={styles.before} d={before} />}
                {[...places.keys()].map(index => (
                  <path key={index} className={styles.stem} d={`M${x(index)} ${base}V${y(days[index].value)}`} />
                ))}
                {days.length > 1 && <path className={styles.line} clipPath={`url(#${over})`} d={line} />}
                {open && (
                  <path
                    className={styles.line}
                    data-open=""
                    d={calmLine([
                      { x: x(last - 1), y: y(days[last - 1].value) },
                      { x: x(last), y: y(days[last].value) },
                    ])}
                  />
                )}
                {shown && <path className={styles.guide} d={`M${x(at!)} ${ABOVE - 14}V${base}`} />}
                {shown?.before !== undefined && (
                  <circle className={styles.dotBefore} cx={x(at!)} cy={y(shown.before)} r={4} />
                )}
                <circle
                  className={styles.dot}
                  cx={x(shown ? at! : peak)}
                  cy={y((shown ?? days[peak]).value)}
                  r={shown ? 6 : 5}
                />
                {!shown && days[peak].value > 0 && (
                  <text
                    className={styles.peak}
                    x={Math.max(inset.left + 10, Math.min(width - 14, x(peak)))}
                    y={y(days[peak].value) - 14}
                    textAnchor="middle"
                  >
                    {number.format(days[peak].value)}
                  </text>
                )}
                {dates.map(index => {
                  // Below its day, except where the edge of the sheet is nearer than half of its width.
                  const edge = days.length === 1 ? "" : x(index) < 26 ? "start" : x(index) > width - 26 ? "end" : "";
                  return (
                    <text
                      key={index}
                      className={styles.date}
                      x={edge === "start" ? 0 : edge === "end" ? width : x(index)}
                      y={height - 6}
                      textAnchor={edge || "middle"}
                    >
                      {open && index === last ? t("Heute") : spokenDay(days[index].date, language, "short")}
                    </text>
                  );
                })}
              </svg>
            </div>
            {[...places].map(([index, entries]) => {
              const newest = entries.at(-1)!;
              return (
                <button
                  key={index}
                  type="button"
                  className={styles.event}
                  style={{ left: x(index), top: base }}
                  aria-label={t("Beitrag „{title}“ vom {day}, Zahlen zeigen", {
                    title: newest.title,
                    day: spokenDay(days[index].date, language, "day"),
                  })}
                  onPointerEnter={() => {
                    setAt(null);
                    setEvent(index);
                  }}
                  onPointerLeave={() => setEvent(null)}
                  onFocus={() => setEvent(index)}
                  onBlur={() => setEvent(null)}
                  onClick={newest.onOpen}
                >
                  {newest.image ? (
                    // eslint-disable-next-line @next/next/no-img-element -- a small picture of the CMS
                    <img src={newest.image} alt="" />
                  ) : (
                    <span>{newest.title.trim().slice(0, 1)}</span>
                  )}
                </button>
              );
            })}
            {part && chosen !== null ? (
              <Tip x={(x(part.from) + x(part.to)) / 2} width={width} top={ABOVE + 60}>
                <strong>{amount(chosen)}</strong>
                <span>
                  {spokenDay(days[part.from].date, language, "short")} –{" "}
                  {spokenDay(days[part.to].date, language, "short")}
                </span>
              </Tip>
            ) : place ? (
              <Tip over x={x(event!)} width={width} top={base - 24}>
                <strong>{place.at(-1)!.title}</strong>
                <span>
                  {place.length > 1
                    ? t("und {n} weitere, online seit {day}", {
                        n: place.length - 1,
                        day: spokenDay(days[event!].date, language, "day"),
                      })
                    : t("Online seit {day}", { day: spokenDay(days[event!].date, language, "day") })}
                </span>
              </Tip>
            ) : (
              shown && (
                <Tip x={x(at!)} width={width} top={Math.min(y(shown.value), y(shown.before ?? 0))}>
                  <strong>{amount(shown.value)}</strong>
                  <span>{open && at === last ? t("Heute bis jetzt") : spokenDay(shown.date, language)}</span>
                  {shown.before !== undefined && (
                    <span className={styles.tipBefore}>
                      <i aria-hidden="true" />
                      {t("davor {n}", { n: number.format(shown.before) })}
                    </span>
                  )}
                </Tip>
              )
            )}
          </>
        )}
      </div>
      <figcaption>{legend}</figcaption>
    </figure>
  );
}

/** Beside the asked day, always inside the picture and never on the line itself; `over` stands right above a place. */
function Tip({
  x,
  width,
  top,
  over,
  children,
}: {
  x: number;
  width: number;
  top: number;
  over?: boolean;
  children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [own, setOwn] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const { offsetWidth, offsetHeight } = box.current!;
    setOwn(now =>
      now.width === offsetWidth && now.height === offsetHeight ? now : { width: offsetWidth, height: offsetHeight },
    );
  }, [children]);
  const gap = 16;
  const right = x + gap + own.width <= width;
  const left = over
    ? Math.max(0, Math.min(width - own.width, x - own.width / 2))
    : right
      ? x + gap
      : Math.max(0, x - gap - own.width);
  return (
    <div
      ref={box}
      className={styles.tip}
      style={{ transform: `translate(${Math.round(left)}px, ${Math.round(Math.max(0, top - own.height - 6))}px)` }}
      aria-hidden="true"
    >
      {children}
    </div>
  );
}
