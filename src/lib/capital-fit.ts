/**
 * How wide the longest word of a heading in capitals gets, so that the largest type of a design still takes it in one
 * piece. The numbers are advance widths in hundredths of an em, averaged over the typefaces the CMS offers; how far a
 * typeface departs from them stands in TYPEFACE_BREADTH (cms-typefaces.ts), and stylesheets multiply the two. A picture
 * of the page in the CMS can so change the typeface without building the page again.
 */
const widths = new Map(
  Object.entries({
    28: "I",
    48: "J",
    54: "FL",
    60: "EPSZ",
    64: "BTY",
    72: "CDGHNUÜ",
    76: "OQÖ",
    88: "M",
    97: "W",
  }).flatMap(([width, letters]) => [...letters].map(letter => [letter, Number(width)] as const)),
);
const wordWidth = (word: string) => [...word].reduce((sum, letter) => sum + (widths.get(letter) ?? 68), 0) / 100;

/** The longest word: its width in em and its number of letters, for the letter spacing. */
export function longestCapitals(text: string): { width: number; letters: number } {
  let longest = { width: 1, letters: 1 };
  // A line may break after a hyphen or a slash as well.
  for (const word of text.toLocaleUpperCase("de").split(/[\s\u00ad]+|(?<=[-–/])/u)) {
    const width = wordWidth(word);
    if (width > longest.width) longest = { width, letters: [...word].length };
  }
  return longest;
}
