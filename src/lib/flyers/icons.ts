// Icons for flyers: the whole Lucide set (ISC licence, see ICONS-LICENSE.txt), stored as plain path data in a 24 × 24
// box with German and English names. A curated part with hand-written names comes first. Rebuild with
// scripts/build-icon-catalog.mjs.

import catalog from "./icon-catalog.json";

export interface FlyerIcon {
  name: string;
  label: string;
  keywords: string;
  labelEn: string;
  keywordsEn: string;
  paths: string[];
}
export const FLYER_ICONS: FlyerIcon[] = catalog.icons;
/** The first icons of FLYER_ICONS have hand-written names; they win ties in the search. */
const CURATED = catalog.curated;
const byName = new Map(FLYER_ICONS.map(icon => [icon.name, icon]));

export function flyerIcon(name: string): FlyerIcon | undefined {
  return byName.get(name);
}

/** Lower case without accents; umlauts match their spelled-out forms ("geldbörse" = "geldboerse" = "geldborse"). */
function fold(text: string): string {
  return text
    .toLocaleLowerCase("de")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ae/g, "a")
    .replace(/oe/g, "o")
    .replace(/ue/g, "u")
    .replace(/[-_/]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface Entry {
  icon: FlyerIcon;
  index: number;
  /** Folded labels and the name (hyphens as spaces). */
  titles: string[];
  titleWords: Set<string>;
  keywordWords: Set<string>;
  allWords: string[];
  haystack: string;
}

let index: Entry[] | undefined;
function entries(): Entry[] {
  index ??= FLYER_ICONS.map((icon, i) => {
    const titles = [fold(icon.label), fold(icon.labelEn), fold(icon.name)];
    const titleWords = new Set(titles.join(" ").split(" "));
    const keywordWords = new Set(fold(`${icon.keywords} ${icon.keywordsEn}`).split(" ").filter(Boolean));
    const allWords = [...new Set([...titleWords, ...keywordWords])];
    return { icon, index: i, titles, titleWords, keywordWords, allWords, haystack: allWords.join(" ") };
  });
  return index;
}

/**
 * How well an icon matches (lower is better), or -1 when it does not: 0 exact name or label, 1 label starts with the
 * query, 2 every word is a whole word of a label, 3 every word is a whole search word, 4 every word starts a word,
 * 5 every word appears somewhere.
 */
function rank(entry: Entry, query: string, words: string[]): number {
  if (!words.every(word => entry.haystack.includes(word))) return -1;
  if (entry.titles.includes(query)) return 0;
  if (entry.titles.some(title => title.startsWith(query))) return 1;
  if (words.every(word => entry.titleWords.has(word))) return 2;
  if (words.every(word => entry.titleWords.has(word) || entry.keywordWords.has(word))) return 3;
  if (words.every(word => entry.allWords.some(candidate => candidate.startsWith(word)))) return 4;
  return 5;
}

/**
 * Icons whose German or English names or search words contain every word of the query, best matches first; at equal
 * rank the curated icons come first, then shorter names. An empty query lists all icons, curated ones first.
 */
export function searchIcons(query: string): FlyerIcon[] {
  const folded = fold(query);
  if (!folded) return FLYER_ICONS;
  const words = folded.split(" ");
  const found: { entry: Entry; rank: number }[] = [];
  for (const entry of entries()) {
    const r = rank(entry, folded, words);
    if (r >= 0) found.push({ entry, rank: r });
  }
  found.sort((a, b) => {
    if (a.rank !== b.rank) return a.rank - b.rank;
    const aCurated = a.entry.index < CURATED,
      bCurated = b.entry.index < CURATED;
    if (aCurated !== bCurated) return aCurated ? -1 : 1;
    if (!aCurated && a.entry.icon.name.length !== b.entry.icon.name.length)
      return a.entry.icon.name.length - b.entry.icon.name.length;
    return a.entry.index - b.entry.index;
  });
  return found.map(item => item.entry.icon);
}
