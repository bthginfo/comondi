/**
 * Sets the headline of the member area the way match posters are set: every line runs from edge to edge, and size and
 * width of the letters give way. "Training heute", "18:30" and "Bist du dabei?" stand under each other as one block,
 * whatever the day brings.
 *
 * The letters are Archivo, a typeface with a width axis (src/components/club/club-font.ts). Its widths are listed here,
 * so server and browser calculate the same lines and nothing has to be measured or shifted after loading.
 */

/** Share of the font size: capitals and figures fill almost exactly one line box of this height. */
export const POSTER_LEADING = 0.72;
export const POSTER_WEIGHT = 800;
const NARROW = 62;
const REGULAR = 100;
const WIDE = 125;

// Character, advance at 62, 100 and 125 percent width, left margin at 62 and 125, right margin at 62 and 125.
// Thousandths of the font size at weight 800. Accented letters use the row of their base letter.
const TABLE = [
  " 117 189 304 0 0 118 304|!258 314 358 47 63 40 61|&534 816 1001 16 47 -9 1|'199 263 278 31 47 44 44",
  "(365 374 371 47 47 21 27|)365 374 371 31 16 52 58|+509 649 736 31 78 42 80|,212 318 349 31 47 41 52",
  "-240 333 416 16 47 22 41|.212 318 349 31 63 41 52|/271 302 308 0 0 -9 -5|0427 625 786 16 31 23 36",
  "1361 625 703 16 63 6 15|2417 625 783 16 47 14 49|3424 625 789 16 31 21 39|4414 626 781 0 16 11 15",
  "5426 625 789 16 31 23 39|6427 625 791 16 31 23 41|7380 625 726 0 16 -8 7|8415 625 803 16 31 12 37",
  "9427 625 791 16 31 23 41|:221 334 344 47 63 35 47|;221 334 349 47 47 35 52|?409 612 715 16 31 21 43",
  "A500 746 933 0 0 -13 11|B482 745 914 31 78 2 39|C505 752 942 31 47 24 51|D503 755 933 31 78 22 42",
  "E452 699 863 31 78 18 50|F395 641 799 31 78 7 33|G532 815 1012 31 47 36 74|H504 787 989 31 78 39 83",
  "I243 329 373 31 78 42 76|J426 630 734 0 16 23 62|K501 770 951 31 78 -11 13|L411 623 754 31 78 8 20",
  "M677 914 1148 47 78 39 70|N508 787 988 31 78 43 82|O543 810 1013 31 47 31 44|P472 698 861 31 78 6 17",
  "Q543 810 1013 31 47 31 44|R498 750 932 31 78 1 26|S454 697 867 16 47 4 39|T458 675 848 0 16 8 20",
  "U495 783 968 31 78 30 77|V473 729 904 0 0 -8 -2|W703 979 1213 0 0 4 -6|X487 736 940 -16 16 -10 2",
  "Y480 732 918 -16 16 -1 12|Z463 682 857 16 31 13 44|a426 616 776 16 31 -10 -5|b423 633 765 31 63 19 31",
  "c403 612 771 16 31 15 37|d423 633 765 16 31 34 62|e414 619 780 16 31 11 30|f264 352 482 0 0 -1 13",
  "g398 632 766 -16 0 -5 -15|h418 629 755 31 63 30 52|i212 288 315 31 63 25 65|j213 286 313 -31 -78 26 63",
  "k428 610 733 31 63 -8 -1|l212 288 315 31 63 25 65|m627 937 1166 31 63 22 57|n419 629 755 31 63 31 52",
  "o418 635 781 16 31 15 31|p423 633 765 31 63 19 31|q423 633 765 16 31 34 62|r274 407 480 31 63 -5 -4",
  "s377 579 710 16 31 20 22|t264 385 501 0 16 16 32|u419 629 755 31 63 31 52|v381 574 706 0 0 -8 -13",
  "w594 859 1078 0 0 3 0|x415 612 764 0 0 -4 -17|y376 574 706 0 0 -12 -13|z368 535 660 16 16 11 19",
  "ß461 648 778 31 63 10 28|ø418 635 781 16 31 15 31|æ630 956 1240 16 31 9 37|œ646 986 1286 16 31 10 36",
  "ł212 288 315 -16 -31 -6 -44|đ423 633 765 16 31 -13 -1|ı212 288 315 31 63 25 65|Ø543 810 1013 31 47 31 44",
  "Æ711 1010 1266 -16 -16 12 47|Œ763 1204 1526 31 47 19 42|Ł411 623 754 0 0 8 20|–310 500 625 0 0 0 0",
  "—620 1000 1250 0 0 0 0|’198 279 305 31 47 43 55|‘198 279 305 31 47 27 39|“350 496 557 31 47 39 41",
  "”350 496 557 31 47 39 41|„350 496 557 31 47 39 41|«453 584 623 16 16 17 14|»453 584 623 16 16 17 14",
  "·210 333 418 31 94 40 90|…636 984 1042 31 63 32 58|°400 400 400 47 47 56 56",
];

type Glyph = readonly [number, number, number, number, number, number, number];
let glyphs: Map<string, Glyph> | undefined;

function glyph(char: string): Glyph {
  glyphs ??= new Map(
    TABLE.flatMap(row => row.split("|")).map(entry => {
      const [first] = Array.from(entry);
      return [first, entry.slice(first.length).trim().split(" ").map(Number) as unknown as Glyph] as const;
    }),
  );
  return glyphs.get(char) ?? glyphs.get(Array.from(char.normalize("NFD"))[0]) ?? glyphs.get("m")!;
}

const mix = (from: number, to: number, share: number) => from + (to - from) * share;

/** Width of a line in em without the empty margins of its first and last letter, and that first margin. */
function measure(text: string, stretch: number) {
  const letters = Array.from(text).map(glyph);
  if (!letters.length) return { width: 0, margin: 0 };
  const overall = (stretch - NARROW) / (WIDE - NARROW);
  let width = 0;
  for (const [narrow, regular, wide] of letters)
    width +=
      stretch <= REGULAR
        ? mix(narrow, regular, (stretch - NARROW) / (REGULAR - NARROW))
        : mix(regular, wide, (stretch - REGULAR) / (WIDE - REGULAR));
  const first = letters[0],
    last = letters[letters.length - 1];
  const margin = mix(first[3], first[4], overall);
  return { width: (width - margin - mix(last[5], last[6], overall)) / 1000, margin: margin / 1000 };
}

export type PosterRow = {
  text: string;
  /** Wished font size in hundredths of the poster's width. The width of the letters is chosen to get there. */
  size: number;
  /** Below this size the row is broken into two lines. */
  min?: number;
  /** A short row stops growing here and ends before the right edge. */
  max?: number;
};
export type PosterLine = {
  text: string;
  /** Font size, distance to the left and gap to the next line in hundredths of the poster's width (cqi). */
  size: number;
  shift: number;
  gap: number;
  /** Width of the letters in percent, 62 to 125. */
  stretch: number;
};

const round = (value: number) => Math.round(value * 100) / 100;

function setLine(text: string, { size: wished, max = 70 }: PosterRow): PosterLine {
  const needed = 100 / wished;
  let stretch = WIDE;
  if (measure(text, NARROW).width >= needed) stretch = NARROW;
  else if (measure(text, WIDE).width > needed) {
    let low = NARROW,
      high = WIDE;
    for (let step = 0; step < 18; step++) {
      stretch = (low + high) / 2;
      if (measure(text, stretch).width < needed) low = stretch;
      else high = stretch;
    }
  }
  stretch = round(stretch);
  const { width, margin } = measure(text, stretch);
  const size = Math.min(max, width ? 100 / width : wished);
  // Letters below the baseline and commas must not touch the capitals of the next line.
  const gap = /[gjpqyçşţQ,;()]/u.test(text) ? size * 0.2 + 2 : 3.9;
  return { text, size: round(size), shift: round(-margin * size), gap: round(gap), stretch };
}

/**
 * The width of the letters for a title in a narrow list: a word like "Mannschaftsbesprechung" gets narrower letters
 * before it has to break. `room` is the space for one word in multiples of the font size. Undefined while the normal
 * width fits.
 */
export function wordStretch(text: string, room: number): number | undefined {
  let stretch: number | undefined;
  for (const word of text.split(/\s+|(?<=-)/u)) {
    if (measure(word, stretch ?? REGULAR).width <= room) continue;
    let [low, high] = [NARROW, stretch ?? REGULAR];
    for (let step = 0; step < 8; step++) {
      const middle = (low + high) / 2;
      if (measure(word, middle).width <= room) low = middle;
      else high = middle;
    }
    stretch = Math.floor(low);
  }
  return stretch;
}

/** The cloth between the sleeves in a drawing 100 units wide, with a little air on both sides. */
const CHEST = 47;
const SMALLEST = 14;

/**
 * What stands on a shirt and how large: a number, or the short name of a team. "Erste Mannschaft" keeps its first word;
 * a word too long for any shirt becomes the three letters of a scoreboard.
 */
export function shirtText(value: string): { text: string; size: number; stretch: number } | undefined {
  const name = value.trim().replace(/\s+/gu, " ");
  if (!name) return undefined;
  const fits = (text: string) => measure(text, NARROW).width * SMALLEST <= CHEST;
  const [word] = name.split(" ");
  const text = fits(name) ? name : fits(word) ? word : Array.from(word).slice(0, 3).join("").toUpperCase();
  const letters = Array.from(text).length;
  const wished = letters < 3 ? 47 : letters === 3 ? 37 : letters === 4 ? 29 : 21;
  let stretch = 78;
  while (stretch > NARROW && measure(text, stretch).width * wished > CHEST) stretch--;
  return { text, size: round(Math.min(wished, CHEST / measure(text, stretch).width)), stretch };
}

/** A line ends at a space or after a hyphen or slash. "1. FC", "St. Pauli" and "1925 e. V." stay together. */
const BREAKS = /(?<=[^\s.])(?: (?!e\. ?V\.)|-|\/)(?=\S)/giu;
const widest = (lines: readonly string[]) => Math.max(...lines.map(line => measure(line, NARROW).width));

/** The text in so many lines of similar width, as far as it can be broken. One long word stays whole and gets smaller. */
function divide(text: string, count: number): string[] | undefined {
  if (count < 2) return [text];
  let best: string[] | undefined;
  for (const { 0: mark, index } of text.matchAll(BREAKS)) {
    const rest = divide(text.slice(index + 1), count - 1);
    const lines = rest && [text.slice(0, index) + mark.trim(), ...rest];
    if (lines && (!best || widest(lines) < widest(best))) best = lines;
  }
  return best;
}

/**
 * The name of a club as a poster, always complete: about 13 letters stand in one line, a longer name gets two lines of
 * similar width and a very long one three.
 */
export function nameRows(name: string): PosterRow[] {
  const text = name.trim().replace(/\s+/gu, " ");
  const [one, two, three] = [[text], divide(text, 2), divide(text, 3)];
  const size = (lines: readonly string[]) => 100 / widest(lines);
  const lines = !two || size(one) >= 19 ? one : !three || size(two) >= 11.5 ? two : three;
  // "TSV" may stand larger than "Musterstadt", but a short rest never towers over the name.
  const max = Math.min(46, size(lines) * 1.8);
  return lines.map(line => ({ text: line, size: Math.min(30, max), max }));
}

function rowLines(row: PosterRow, depth = 0): PosterLine[] {
  const text = row.text.trim().replace(/\s+/gu, " ");
  if (!text) return [];
  const line = setLine(text, row);
  const parts = line.size < (row.min ?? 0) && depth < 2 ? divide(text, 2) : undefined;
  return parts ? parts.flatMap(part => rowLines({ ...row, text: part }, depth + 1)) : [line];
}

export function setPoster(rows: readonly PosterRow[]): PosterLine[] {
  const lines = rows.flatMap(row => rowLines(row));
  return lines.map((line, index) => (index === lines.length - 1 ? { ...line, gap: 0 } : line));
}

/** Height of the set block in hundredths of its width, for places that have to reserve the room. */
export function posterHeight(lines: readonly PosterLine[]) {
  return round(lines.reduce((sum, line) => sum + line.size * POSTER_LEADING + line.gap, 0));
}
