"use client";

import { useId, useState, type ReactNode } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { useAdminLanguage } from "../admin-language";
import { Input, Textarea } from "../admin-ui";
import { LinkPicker } from "../link-picker";
import styles from "./inspector.module.css";

/**
 * The parts of "Alle Einstellungen": blocks in the order of the page, looks as small drawings instead of lists of
 * words, a button as one thing with its text and its target, and everything rare in one quiet place at the end.
 */
export function Block({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className={styles.block}>
      {title && <h3>{title}</h3>}
      {children}
    </section>
  );
}

/** Opens in place. Whether it starts open is decided once, so it never closes while somebody writes in it. */
export function More({
  label,
  detail,
  open = false,
  children,
}: {
  label?: string;
  detail?: string;
  open?: boolean;
  children: ReactNode;
}) {
  const { t } = useAdminLanguage();
  const [initial] = useState(open);
  return (
    <details className={styles.more} open={initial}>
      <summary>
        <span>
          {label ?? t("Mehr")}
          {detail && <small>{detail}</small>}
        </span>
        <ChevronDown size={17} strokeWidth={1.8} aria-hidden="true" />
      </summary>
      <div className={styles.inside}>{children}</div>
    </details>
  );
}

/**
 * A line of the page, such as a heading. On the page it may be broken by hand; a plain field would show such a text
 * without the break and glue its words together, so from then on the field keeps its lines.
 */
export function Line({ value, onText, ...rest }: { value: string; onText: (value: string) => void }) {
  const [broken, setBroken] = useState(false);
  if (!broken && value.includes("\n")) setBroken(true);
  return broken ? (
    <Textarea
      {...rest}
      rows={2}
      className={styles.lines}
      value={value}
      onChange={event => onText(event.target.value)}
    />
  ) : (
    <Input {...rest} value={value} onChange={event => onText(event.target.value)} />
  );
}

/** A button of the page: what it says and where it leads, one below the other. */
export function ButtonFields({
  title,
  add,
  text,
  textLabel,
  href,
  target,
  allowEmpty = false,
  onText,
  onHref,
  children,
}: {
  title: string;
  /** Words of the button that brings the fields; without them the fields are always there. */
  add?: string;
  text: string;
  textLabel: string;
  href?: string;
  /** Names the target in the dialog. Without it the button leads somewhere by itself. */
  target?: string;
  allowEmpty?: boolean;
  onText?: (value: string) => void;
  onHref?: (value: string) => void;
  children?: ReactNode;
}) {
  const id = useId();
  // Text may also arrive from the page while the fields are open; once written in, they stay even when emptied.
  const filled = !add || Boolean(text || (href && href !== "#"));
  const [asked, setAsked] = useState<"written" | "added">();
  if (!asked && !filled)
    return (
      <button type="button" className={styles.add} onClick={() => setAsked("added")}>
        <Plus size={17} strokeWidth={1.9} aria-hidden="true" />
        {add}
      </button>
    );
  return (
    <div className={styles.pair} role="group" aria-labelledby={id}>
      <span id={id} className="cms-label">
        {title}
      </span>
      {onText && (
        <Input
          aria-label={title + ": " + textLabel}
          placeholder={textLabel}
          value={text}
          autoFocus={asked === "added"}
          onChange={event => {
            setAsked("written");
            onText(event.target.value);
          }}
        />
      )}
      {target && onHref && (
        <LinkPicker allowEmpty={allowEmpty} label={target} value={href || ""} onChange={next => onHref(next)} />
      )}
      {children}
    </div>
  );
}

type Tone = "picture" | "button" | "frame" | "open" | "over";
type Mark = readonly [x: number, y: number, width: number, height: number, tone?: Tone];
const text = (x: number, top = 14, width = 26): Mark[] => [
  [x, top, width, 3.4],
  [x, top + 6, width * 0.9, 2],
  [x, top + 10, width * 0.62, 2],
];
const lead = (x: number, width = 20): Mark[] => [
  [x, 11, width, 4],
  [x, 18, width * 0.8, 2],
  [x, 24, width * 0.6, 4.6, "button"],
];
const tiles = (count: number, width: number, height: number): Mark[] =>
  Array.from({ length: count }, (_, index) => {
    const gap = (52 - count * width) / Math.max(1, count - 1);
    return [4 + index * (width + gap), (40 - height) / 2, width, height, "picture"] as const;
  });
const SKETCHES = {
  "space-compact": [[0, 10, 60, 20, "frame"], ...text(12, 13, 34)],
  "space-normal": [[0, 5, 60, 30, "frame"], ...text(12, 13, 34)],
  "space-airy": [[0, 0, 60, 40, "frame"], ...text(12, 13, 34)],
  "width-normal": [[0, 5, 60, 30, "frame"], ...text(19, 13, 22)],
  "width-wide": [[0, 5, 60, 30, "frame"], ...text(9, 13, 42)],
  "width-full": [[0, 5, 60, 30, "frame"], ...text(2, 13, 56)],
  "align-left": [
    [0, 5, 60, 30, "frame"],
    [8, 13, 30, 3.4],
    [8, 19, 40, 2],
    [8, 23, 22, 2],
  ],
  "align-center": [
    [0, 5, 60, 30, "frame"],
    [15, 13, 30, 3.4],
    [10, 19, 40, 2],
    [19, 23, 22, 2],
  ],
  "side-left": [[4, 7, 25, 26, "picture"], ...text(34, 14, 22)],
  "side-right": [[31, 7, 25, 26, "picture"], ...text(4, 14, 22)],
  "columns-2": tiles(2, 24, 20),
  "columns-3": tiles(3, 15, 17),
  "columns-4": tiles(4, 10.6, 14),
  "hero-auto": [...lead(5), [32, 6, 23, 28, "open"]],
  "hero-panorama": [
    [0, 0, 60, 40, "picture"],
    [6, 21, 30, 4.4, "over"],
    [6, 29, 20, 2.4, "over"],
  ],
  "hero-split": [...lead(5), [32, 5, 24, 30, "picture"]],
  "hero-portrait": [...lead(5, 24), [38, 2, 17, 38, "picture"]],
  "hero-compact": [
    [12, 10, 36, 4],
    [18, 17, 24, 2],
    [23, 24, 14, 4.6, "button"],
  ],
  "hero-bento": [
    [4, 4, 30, 19, "picture"],
    [36, 4, 20, 19, "picture"],
    [4, 25, 17, 11, "picture"],
    [23, 25, 33, 11, "picture"],
  ],
} satisfies Record<string, readonly Mark[]>;
export type SketchName = keyof typeof SKETCHES;

function Sketch({ name }: { name: SketchName }) {
  return (
    <svg className={styles.sketch} viewBox="0 0 60 40" aria-hidden="true" focusable="false">
      {(SKETCHES[name] as readonly Mark[]).map(([x, y, width, height, tone], index) => (
        <rect
          key={index}
          x={x}
          y={y}
          width={width}
          height={height}
          rx={tone === "picture" || tone === "open" ? 2.4 : tone === "frame" ? 0 : Math.min(1.7, height / 2)}
          data-tone={tone}
        />
      ))}
    </svg>
  );
}

/** One of a few looks, each as a drawing of what it does. */
export function Looks<Value extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: Value | undefined;
  options: readonly { value: Value; label: string; sketch: SketchName }[];
  onChange: (value: Value) => void;
}) {
  const id = useId();
  return (
    <div className={styles.looks}>
      <span id={id} className="cms-label">
        {label}
      </span>
      <div role="group" aria-labelledby={id}>
        {options.map(option => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            <Sketch name={option.sketch} />
            <span>{option.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
