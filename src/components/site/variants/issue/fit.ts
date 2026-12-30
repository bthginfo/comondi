import type { CSSProperties } from "react";
import { fitLines } from "@/lib/display-fit";

/**
 * How large a title gets in design 8. Titles of a magazine are short or long, never the same; each one takes the number
 * of lines that lets it fill its place best. The widths of the letters are known beforehand (src/lib/display-fit.ts),
 * so server and browser agree and nothing jumps.
 */
const FACE = "issue";
const TRACKING = 0.02;
/** Height of a line in em, the same as in the stylesheet. */
const LEADING = 0.88;

/**
 * The break that fills a place of `width` × `height` (any unit) best: large type, and lines of similar length. A break
 * that wins a few pixels with one long line between two short ones does not pay.
 */
function best(text: string, width: number, height: number) {
  const whole = fitLines(text || " ", FACE, Infinity, TRACKING).em;
  let result = { lines: 1, em: 1, score: 0 };
  for (let limit = 3; limit <= 34; limit += limit < 12 ? 0.5 : 1.5) {
    const { lines, em } = fitLines(text || " ", FACE, limit, TRACKING);
    const even = Math.min(1, whole / (lines * em));
    const score = Math.min(width / em, height / (lines * LEADING)) * (0.4 + 0.6 * even);
    if (score > result.score) result = { lines, em, score };
  }
  return result;
}

/** Lines and widest line for wide places (`--em`, `--lines`) and for phones (`--em-s`, `--lines-s`). */
function fit(text: string, wide: [width: number, height: number], small: [width: number, height: number]) {
  const [large, narrow] = [best(text, ...wide), best(text, ...small)];
  return {
    "--em": (large.em + 0.04).toFixed(2),
    "--lines": large.lines,
    "--em-s": (narrow.em + 0.04).toFixed(2),
    "--lines-s": narrow.lines,
  } as CSSProperties;
}

/** The title on the cover: the whole width, two fifths of the height. */
export const fitCover = (text: string) => fit(text, [1340, 350], [350, 290]);
/** The title of an article and of an inner page: narrower, room for four lines. */
export const fitOpening = (text: string) => fit(text, [1340, 430], [350, 330]);
/** The title above the overview of all stories: it shares the width with a sentence beside it. */
export const fitOverview = (text: string) => fit(text, [750, 320], [350, 300]);
/** The title of a story on its sheet. `span` is the share of the twelve columns; stories without a picture fill it. */
export const fitStory = (text: string, span: number, alone: boolean) =>
  fit(text, [span * 105 - 70, alone ? 430 : 230], [350, alone ? 330 : 200]);
/** Rows of the menu and of a list: one size for all. */
export function fitRows(labels: readonly string[], limit: number) {
  const rows = labels.map(label => fitLines(label || " ", FACE, limit, TRACKING));
  return Math.max(2, ...rows.map(row => row.em)) + 0.04;
}
/** The words the footer closes with, and the arrow that stays beside the last one (as wide as a letter m). */
export const fitClosing = (text: string) => fit(`${text}m`, [1340, 420], [350, 300]);
