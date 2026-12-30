/**
 * How wide a line of display type gets, so that a name or a long German word is set as large as its place allows and
 * still never runs out of it. The numbers are the advance widths of the display faces in public/assets/site-fonts-v1,
 * in hundredths of an em, grouped by width. Server and browser compute the same value: nothing is measured on the page
 * and nothing jumps.
 */
export type DisplayFace = "showcase" | "directory" | "issue";
const widths: Record<DisplayFace, Record<number, string>> = {
  // Mozilla Headline, width 75, weight 700; its zero is drawn without the slash (public/assets/site-fonts-v1/README.md)
  showcase: {
    16: " '",
    18: "’",
    20: "!,.:;ijl|·",
    24: "()[]",
    26: "-/I\\t{}",
    28: "f",
    30: '"',
    32: "r",
    34: "1“„",
    36: "*_z",
    38: "+<=>^s~",
    40: "7?LZ`acgvyàäåç",
    42: "4EFJYekoxÉèéöø–",
    44: "$23569APSTVbdhnpquÄßü",
    46: "#8BCKRX",
    48: "0DGHNOQUÖÜ",
    50: "&",
    58: "—",
    60: "%",
    64: "w",
    66: "@MWm",
  },
  // Strichpunkt Sans, width 200, weight 500
  directory: {
    22: "'",
    24: " ",
    26: ",.:ij·’",
    28: "!I|",
    30: ";",
    36: "l",
    40: '"()',
    44: "[]„",
    46: "*f“",
    48: "t{}",
    50: "r",
    52: "-",
    56: "/\\",
    58: "?_",
    60: "`–",
    62: "z",
    64: "x",
    66: "ksvy",
    70: "cç",
    72: "aehnuàäåèéü",
    74: "Loö",
    76: "Jgßø",
    78: "FTbdpq",
    80: "$+0123456789<=>EPZ^~É",
    82: "KSX",
    84: "B",
    86: "VY",
    88: "#ACRUÄÜ",
    90: "HN",
    92: "&DG",
    96: "OÖ",
    98: "Q",
    100: "%",
    104: "w",
    106: "@M",
    110: "—",
    114: "m",
    136: "W",
  },
  // Savate, weight 800
  issue: {
    24: " ",
    26: "'",
    28: "!|",
    30: ",.:;·’",
    32: "ij",
    38: "f",
    42: "1",
    44: "*-lrt",
    48: "()/I[\\]{}",
    50: '"?J`asàäå',
    52: "cezçèé",
    54: "7Lkouxöøü",
    56: "hnvy",
    58: "35FTbdgpq“„",
    60: "2469EÉß–",
    62: "8S",
    64: "#$BPZ",
    66: "+0<=>CK^~",
    68: "&_",
    70: "DGRY",
    72: "AOQUVXÄÖÜ",
    74: "H",
    78: "@Nw",
    86: "%m",
    90: "M",
    98: "W",
    100: "—",
  },
};
const tables = Object.fromEntries(
  Object.entries(widths).map(([face, groups]) => [
    face,
    new Map(
      Object.entries(groups).flatMap(([width, characters]) => [...characters].map(char => [char, Number(width)])),
    ),
  ]),
) as Record<DisplayFace, Map<string, number>>;

/** Width of a line in em. Letters outside the table count as a wide capital, so the line rather gets a little smaller. */
export function lineWidth(text: string, face: DisplayFace): number {
  let sum = 0;
  for (const char of text) sum += tables[face].get(char) ?? tables[face].get(char.normalize("NFD")[0]) ?? 70;
  return Math.max(0.6, sum / 100);
}

/** Width of the longest word in em: the smallest room a wrapping title needs. */
export function wordWidth(text: string, face: DisplayFace): number {
  return Math.max(0.6, ...text.split(/[\s\u00ad]+/).map(word => lineWidth(word, face)));
}

/**
 * A name in at most two parts of similar length, split between words only. "Tischlerei Baumgartner" becomes
 * ["Tischlerei", "Baumgartner"]; a single word stays whole, because no rule splits every name where it is meant to be.
 */
export function splitName(name: string, face: DisplayFace): [string] | [string, string] {
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return [words[0] ?? ""];
  let best: [string, string] = [words[0], words.slice(1).join(" ")];
  let bestWidth = Infinity;
  for (let index = 1; index < words.length; index++) {
    const pair: [string, string] = [words.slice(0, index).join(" "), words.slice(index).join(" ")];
    const width = Math.max(...pair.map(part => lineWidth(part, face)));
    if (width < bestWidth) [best, bestWidth] = [pair, width];
  }
  return best;
}

/**
 * Breaks a title into as few lines as `limit` (in em) allows and evens the lines out, like `text-wrap: balance`.
 * Returns the number of lines and the width of the widest one, so the stylesheet can set the size that fills the place.
 * Line breaks in the text stay. A word wider than the limit keeps its line and makes the type smaller.
 */
export function fitLines(text: string, face: DisplayFace, limit: number, tracking = 0): { lines: number; em: number } {
  const measure = (part: string) => Math.max(0.6, lineWidth(part, face) - part.length * tracking);
  let lines = 0;
  let em = 0.6;
  for (const paragraph of text.split("\n")) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean);
    if (!words.length) continue;
    const widest = Math.max(...words.map(measure));
    const linesWithin = (room: number) => {
      let count = 1;
      let line = words[0];
      for (const word of words.slice(1)) {
        if (measure(`${line} ${word}`) <= room) line += ` ${word}`;
        else {
          count++;
          line = word;
        }
      }
      return count;
    };
    const count = linesWithin(Math.max(limit, widest));
    // The narrowest room that still takes the same number of lines.
    let [low, high] = [widest, Math.max(limit, widest)];
    for (let step = 0; step < 12; step++) {
      const middle = (low + high) / 2;
      if (linesWithin(middle) <= count) high = middle;
      else low = middle;
    }
    lines += count;
    em = Math.max(em, high);
  }
  return { lines: Math.max(1, lines), em };
}
