"use client";

import { Fragment, useEffect, useMemo, useRef, type CSSProperties, type ReactNode, type RefObject } from "react";
import localFont from "next/font/local";
import type { DesignSectionProps } from "../contract";
import type { Kit } from "../kit";
import { useReducedMotion } from "../motion";
import glyphs from "./glyphs.json";
import s from "./type.module.css";

const marbleDisplay = localFont({
  src: "./fonts/anybody-latin-standard-normal.woff2",
  variable: "--kb-display",
  weight: "100 900",
  declarations: [{ prop: "font-stretch", value: "50% 150%" }],
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  fallback: ["Arial Black", "Arial", "sans-serif"],
});
const marbleText = localFont({
  src: "./fonts/hanken-grotesk-latin-wght-normal.woff2",
  variable: "--kb-body",
  weight: "100 900",
  display: "swap",
  preload: false,
  fallback: ["Helvetica Neue", "Arial", "sans-serif"],
});
export const fonts = `${marbleDisplay.variable} ${marbleText.variable}`;

/* ------------------------------------------------------------------ width of a line, without measuring in the browser */

/** Widths of the letters (1/1000 em) in weight 900 at these font widths. */
const steps = [60, 75, 100, 125, 150];
const table = glyphs as Record<string, number[]>;
const NARROW = 64,
  WIDE = 146;

function advance(word: string, width: number) {
  let i = 0;
  while (i < steps.length - 2 && width > steps[i + 1]) i++;
  const share = (width - steps[i]) / (steps[i + 1] - steps[i]);
  let sum = 0;
  for (const letter of word) {
    if (letter === "\u00ad") continue;
    const row = table[letter] || table.n;
    sum += row[i] + (row[i + 1] - row[i]) * share;
  }
  return sum / 1000;
}
/** Font width at which the words fill `ems`. */
function widthFor(words: string[], ems: number) {
  const line = words.join(" ");
  let low = NARROW,
    high = WIDE;
  if (advance(line, high) <= ems) return high;
  if (advance(line, low) >= ems) return low;
  for (let i = 0; i < 14; i++) {
    const middle = (low + high) / 2;
    if (advance(line, middle) > ems) high = middle;
    else low = middle;
  }
  return low;
}

interface Setting {
  /** Font size in hundredths of the column, font width in percent, last word of its line. */
  size: number;
  width: number;
  last: boolean;
  line: number;
}
const FILL = 98.4;

/** Splits a line into as few even lines as fit at the smallest size. */
function split(words: string[], smallest: number): string[][] {
  const limit = FILL / smallest;
  const cost = (from: number, to: number) => advance(words.slice(from, to).join(" "), NARROW + 6);
  for (let count = 1; count < words.length; count++) {
    // best[k][i]: smallest possible longest line for the first i words in k lines
    const best = Array.from({ length: count + 1 }, () => Array(words.length + 1).fill(Infinity) as number[]);
    const cut = Array.from({ length: count + 1 }, () => Array(words.length + 1).fill(0) as number[]);
    best[0][0] = 0;
    for (let k = 1; k <= count; k++)
      for (let i = k; i <= words.length; i++)
        for (let j = k - 1; j < i; j++) {
          const value = Math.max(best[k - 1][j], cost(j, i));
          if (value < best[k][i]) [best[k][i], cut[k][i]] = [value, j];
        }
    if (best[count][words.length] > limit) continue;
    const lines: string[][] = [];
    for (let k = count, i = words.length; k > 0; i = cut[k][i], k--) lines.unshift(words.slice(cut[k][i], i));
    return lines;
  }
  return words.map(word => [word]);
}

const linesOf = (text: string) =>
  text
    .split(/\n/)
    .map(line => line.trim().split(/\s+/).filter(Boolean))
    .filter(words => words.length);

/** Every line fills the column: long lines run narrow, short ones wide; very short ones may also grow taller. */
function compose(source: string[][], smallest: number, largest: number): Setting[] {
  const lines = source.flatMap(words => split(words, smallest));
  const range = lines.map(words => {
    const line = words.join(" ");
    return { low: FILL / advance(line, WIDE), high: FILL / advance(line, NARROW + 4) };
  });
  const size = Math.min(largest, ...range.map(entry => entry.high));
  return lines.flatMap((words, line) => {
    const own = Math.max(size, Math.min(range[line].low, largest));
    const width = widthFor(words, FILL / own);
    return words.map((_, i) => ({ size: own, width, last: i === words.length - 1, line }));
  });
}

/** Title in a narrow column: it becomes smaller before its longest word would break. */
export function Fit({ text, width = 68, children }: { text: string; width?: number; children: ReactNode }) {
  const longest = Math.max(1, ...text.split(/[\s\u00ad]+|(?<=-)/).map(part => advance(part, width) + 0.12));
  return (
    <div className={s.fit} style={{ "--longest": longest.toFixed(2), "--fit-width": `${width}%` } as CSSProperties}>
      {children}
    </div>
  );
}

/**
 * Heading in which every line fills its column. Font sizes hang on the column (container units), so the font width of
 * a line is known on the server and nothing shifts. While scrolling, the words of a line trade width with each other;
 * the line itself keeps its length.
 */
export function Big({
  text,
  as: Tag,
  editor,
  play,
  className = "",
  largest = 14,
  smallest = 8.2,
  phoneLargest = 19,
  phoneSmallest = 12.4,
}: {
  text: string;
  as: "h1" | "h2" | "h3" | "h4" | "p";
  /** The same text as an editable field; shown instead on the canvas of the CMS. */
  editor?: ReactNode;
  /** Words trade width while scrolling. */
  play: boolean;
  className?: string;
  largest?: number;
  smallest?: number;
  phoneLargest?: number;
  phoneSmallest?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const words = useMemo(() => text.split(/\s+/).filter(Boolean), [text]);
  const wide = useMemo(() => compose(linesOf(text), smallest, largest), [text, smallest, largest]);
  const slim = useMemo(() => compose(linesOf(text), phoneSmallest, phoneLargest), [text, phoneSmallest, phoneLargest]);
  useWidthPlay(ref, words, wide, slim, play && !reduced && !editor);
  if (!words.length && !editor) return null;
  return (
    <div ref={ref} className={`${s.column} ${className}`}>
      {editor ? (
        <div className={s.plain} style={setting(even(wide), even(slim))}>
          {editor}
        </div>
      ) : (
        <Tag className={s.big}>
          {words.map((word, i) => (
            <Fragment key={i}>
              <span data-word={i} style={setting(wide[i], slim[i])}>
                {word}
                {i < words.length - 1 ? " " : ""}
              </span>
              {i < words.length - 1 && wide[i].last && <br className={s.wideBreak} />}
              {i < words.length - 1 && slim[i].last && <br className={s.slimBreak} />}
            </Fragment>
          ))}
        </Tag>
      )}
    </div>
  );
}
/** One size and width in which all lines fit, for the text as a single field. */
const even = (lines: Setting[]): Setting => ({
  size: Math.min(9, ...lines.map(entry => entry.size)) * 0.98,
  width: Math.min(110, ...lines.map(entry => entry.width)),
  last: true,
  line: 0,
});
const setting = (wide: Setting, slim: Setting) =>
  ({
    "--f": wide.size.toFixed(2),
    "--w": `${wide.width.toFixed(1)}%`,
    "--fp": slim.size.toFixed(2),
    "--wp": `${slim.width.toFixed(1)}%`,
  }) as CSSProperties;

/** Heading of a section. */
export function Heading({
  kit,
  props,
  ...sizes
}: {
  kit: Kit;
  props: Pick<DesignSectionProps, "editable" | "level" | "motion">;
  className?: string;
  largest?: number;
  smallest?: number;
  phoneLargest?: number;
  phoneSmallest?: number;
}) {
  return (
    <Big
      text={kit.c.heading || ""}
      as={props.level}
      editor={props.editable ? kit.text("heading") : undefined}
      play={props.motion.scenes}
      {...sizes}
    />
  );
}

/** Entries as big words that fill their rows together; an entry never breaks. */
export function WordRows({
  entries,
  render,
  largest = 8,
  smallest = 5,
  phoneLargest = 15,
  phoneSmallest = 9.6,
}: {
  entries: string[];
  render: (index: number) => ReactNode;
  largest?: number;
  smallest?: number;
  phoneLargest?: number;
  phoneSmallest?: number;
}) {
  const wide = compose([entries], smallest, largest),
    slim = compose([entries], phoneSmallest, phoneLargest);
  return (
    <div className={s.column}>
      <ul className={s.rows}>
        {entries.map((_, i) => (
          <li key={i} style={setting(wide[i], slim[i])} data-last={wide[i].last} data-last-slim={slim[i].last}>
            {render(i)}
          </li>
        ))}
      </ul>
    </div>
  );
}

function useWidthPlay(
  ref: RefObject<HTMLElement | null>,
  words: string[],
  wide: Setting[],
  slim: Setting[],
  enabled: boolean,
) {
  useEffect(() => {
    const element = ref.current;
    if (!element || !enabled) return;
    const spans = [...element.querySelectorAll<HTMLElement>("[data-word]")];
    let frame = 0,
      seen = false,
      now = -1;
    const draw = () => {
      frame = 0;
      const box = element.getBoundingClientRect();
      const aim = (box.top + box.height / 2) / innerHeight;
      now = now < 0 ? aim : now + (aim - now) * 0.16;
      const setting = box.width > 460 ? wide : slim;
      const lines = Math.max(...setting.map(entry => entry.line)) + 1;
      for (let line = 0; line < lines; line++) {
        const members = setting.map((entry, i) => ({ entry, i })).filter(({ entry }) => entry.line === line);
        if (members.length < 2) continue;
        const base = members[0].entry.width;
        const play = Math.min(34, base - 60, 150 - base);
        if (play < 3) continue;
        // on the first screen position the heading stands as composed; from there the widths wander
        const swing = Math.sin((now - 0.5) * Math.PI * 1.9 + line * 0.8);
        const widths = members.map((_, k) => base + play * swing * (k % 2 ? -1 : 1));
        const total = members.reduce((sum, { i }) => sum + advance(words[i], base), 0);
        for (let round = 0; round < 3; round++) {
          const is = members.reduce((sum, { i }, k) => sum + advance(words[i], widths[k]), 0);
          const slope = members.reduce(
            (sum, { i }, k) => sum + (advance(words[i], widths[k] + 1) - advance(words[i], widths[k])),
            0,
          );
          const shift = (total - is) / Math.max(0.0001, slope);
          for (let k = 0; k < widths.length; k++) widths[k] = Math.min(150, Math.max(56, widths[k] + shift));
        }
        members.forEach(({ i }, k) => (spans[i].style.fontStretch = `${widths[k].toFixed(1)}%`));
      }
      if (Math.abs(aim - now) > 0.0015 && seen) frame = requestAnimationFrame(draw);
    };
    const wake = () => {
      if (!frame && seen) frame = requestAnimationFrame(draw);
    };
    const observer = new IntersectionObserver(entries => {
      seen = entries.at(-1)!.isIntersecting;
      wake();
    });
    observer.observe(element);
    addEventListener("scroll", wake, { passive: true });
    addEventListener("resize", wake);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      removeEventListener("scroll", wake);
      removeEventListener("resize", wake);
      for (const span of spans) span.style.fontStretch = "";
    };
  }, [ref, words, wide, slim, enabled]);
}
