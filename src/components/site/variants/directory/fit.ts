import type { CSSProperties } from "react";
import { fitLines, lineWidth } from "@/lib/display-fit";

/**
 * How large the lettering of design 7 gets. The typeface has two extremes: the wide cut (`font-stretch: 200%`) for the
 * one line that counts, the narrow cut (100 %) for all others. Widths are known beforehand (src/lib/display-fit.ts), so
 * server and browser agree, nothing jumps and no line breaks anew while it grows.
 */
const FACE = "directory";
/** Letter spacing of the large type, and the narrow cut in relation to the wide one. */
const TRACKING = 0.045;
const NARROW = 0.79;
/** Room behind the last letter of a line, on the strip of paper. */
const END = 0.14;
/**
 * The widest word a list makes room for, in em. A longer one breaks instead of making every line of the list small: on
 * a phone of 320 px they stay at 22 px or more.
 */
const WORD = { wide: 18, small: 12.7 };

/** Width of a line in the narrow cut, in em. */
export const narrowWidth = (text: string) => Math.max(1, lineWidth(text, FACE) * NARROW - text.length * TRACKING) + END;

/** `font-stretch` that lets a line of `em` grow into `room`, at most twice as wide as the typeface starts. */
const stretch = (em: number, room: number) => Math.round(Math.min(200, 100 + Math.max(0, room / em - 1) * 340));

/** Titles in the narrow cut: lines within `limit` em, the widest line and how far each title may grow in `room` em. */
function measure(titles: readonly string[], limit: number, room: number, word: number) {
  const widest = Math.max(limit, word);
  const rows = titles.map(title => {
    const fit = fitLines(title || " ", FACE, (limit - END) / NARROW, TRACKING / NARROW);
    const em = fit.em * NARROW + END;
    const broken = em > widest;
    return { lines: broken ? fit.lines + 1 : fit.lines, em: Math.min(em, widest), broken };
  });
  const longest = Math.max(1, ...rows.map(row => row.em));
  return {
    longest,
    rows: rows.map(row => ({ ...row, to: row.broken ? 100 : stretch(row.em, Math.max(longest, room)) })),
  };
}

/**
 * The staircase of a title: the number of lines and the widest line, for wide screens and for phones. The stylesheet
 * makes the type as large as the widest line allows, so four lines and a single word cut the same share of the picture.
 */
export function fitStairs(text: string): CSSProperties {
  const wide = fitLines(text, FACE, 9.6, TRACKING);
  const small = fitLines(text, FACE, 9, TRACKING);
  return {
    "--em": wide.em.toFixed(2),
    "--lines": wide.lines,
    "--em-s": small.em.toFixed(2),
    "--lines-s": small.lines,
  } as CSSProperties;
}

/** Width of a text that stays in one line, in em. */
const oneLine = (text: string) => fitLines(text, FACE, 99, TRACKING).em;

/**
 * The staircase of the topic search: the beginning of the sentence and, as its last step, the line to write on. The
 * example in it never breaks, so it takes part in the size of the type (up to a length that would make it small).
 * On phones the line is set in the narrow cut, the title at nine tenths of the wide one.
 */
export function fitSentence(heading: string, example: string): CSSProperties {
  const line = Math.min(12, oneLine(example));
  const wide = fitLines(heading, FACE, 9.6, TRACKING);
  const small = fitLines(heading, FACE, 9, TRACKING);
  return {
    "--em": Math.max(wide.em, line).toFixed(2),
    "--lines": wide.lines + 1,
    "--em-s": Math.max(small.em, (line * NARROW) / 0.9).toFixed(2),
    "--lines-s": small.lines + 1,
  } as CSSProperties;
}

/** The field of the topic search is exactly as wide as the words in it. */
export const fitWords = (words: string) => ({ "--line": Math.max(1.4, oneLine(words)).toFixed(2) }) as CSSProperties;

/**
 * Words that pass through the line of the topic search, the example last. Only topics no wider than the title or the
 * example are shown, so no strip of paper runs out of the page.
 */
export function sampleWords(heading: string, example: string, titles: readonly string[]) {
  const room = Math.max(fitLines(heading, FACE, 9, TRACKING).em, oneLine(example));
  const others = titles.filter(title => title && title !== example && oneLine(title) <= room);
  return example ? [...others.slice(0, 2), example] : [];
}

/**
 * The rows of a directory share one size, so that the longest title fits in the narrow cut. Titles beyond that take two
 * lines. The active row grows as wide as the page allows. Long directories get smaller rows: the picture stands still
 * for two screens at most.
 */
export function fitRows(titles: readonly string[]) {
  const dense = titles.length > 11 ? 0.6 : titles.length > 7 ? 0.76 : 1;
  const wide = measure(titles, 10.4 / dense, 8.7 / dense, WORD.wide);
  const small = measure(titles, 7.6 / dense, 5.5 / dense, WORD.small);
  // Height of a row title in em: single lines stand close, broken ones need room for umlauts and descenders.
  const height = (lines = 1) => (lines === 1 ? 0.92 : lines * 1.04).toFixed(2);
  return {
    list: {
      "--longest": wide.longest.toFixed(2),
      "--longest-s": small.longest.toFixed(2),
      "--first": height(wide.rows[0]?.lines),
      "--first-s": height(small.rows[0]?.lines),
      "--last": height(wide.rows.at(-1)?.lines),
      "--dense": dense,
    } as CSSProperties,
    row: (index: number) => ({
      "data-tall": wide.rows[index].lines > 1 ? "" : undefined,
      "data-tall-small": small.rows[index].lines > 1 ? "" : undefined,
      "data-broken": wide.rows[index].broken || small.rows[index].broken ? "" : undefined,
      style: { "--to": `${wide.rows[index].to}%`, "--to-s": `${small.rows[index].to}%` } as CSSProperties,
    }),
  };
}

/** Entries that open in the right half of the page (`--t-entry` in styles/variant-directory.css), all in one size. */
export function fitEntries(titles: readonly string[]) {
  const wide = measure(titles, 11.6, 11.6, 11.6);
  const small = measure(titles, 9.2, 9.2, WORD.small);
  return {
    list: { "--longest-s": small.longest.toFixed(2) } as CSSProperties,
    entry: (index: number) => ({
      "data-broken": wide.rows[index].broken || small.rows[index].broken ? "" : undefined,
      style: { "--to": `${wide.rows[index].to}%`, "--to-s": `${small.rows[index].to}%` } as CSSProperties,
    }),
  };
}

/** The pages in the menu: one size for all, the current page as wide as the screen allows. */
export function fitMenu(labels: readonly string[]) {
  const { longest, rows } = measure(labels, 9, 5.2, WORD.small);
  return {
    list: { "--longest": longest.toFixed(2), "--count": Math.max(4, labels.length) } as CSSProperties,
    page: (index: number) => ({ "--to": `${rows[index].to}%` }) as CSSProperties,
  };
}
