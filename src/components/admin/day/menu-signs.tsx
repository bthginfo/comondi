import { Flame, Leaf, MilkOff, Sprout, WheatOff, type LucideIcon } from "lucide-react";

/**
 * The small signs of a card. They are stored in the one line of notes every entry has ("a, g, vegetarisch"), so the
 * website shows them as text and nothing new has to be saved.
 */
export type Sign = { word: string; also: readonly string[]; icon: LucideIcon };
export const SIGNS: readonly Sign[] = [
  { word: "vegetarisch", also: ["vegetarian"], icon: Leaf },
  { word: "vegan", also: [], icon: Sprout },
  { word: "scharf", also: ["spicy", "hot"], icon: Flame },
  { word: "glutenfrei", also: ["gluten-free", "gluten free"], icon: WheatOff },
  { word: "laktosefrei", also: ["lactose-free", "lactose free"], icon: MilkOff },
];
/** The fourteen allergens in the order of the EU regulation, with the letters most cards use for them. */
export const ALLERGENS = [
  ["a", "Gluten"],
  ["b", "Krebstiere"],
  ["c", "Eier"],
  ["d", "Fisch"],
  ["e", "Erdnüsse"],
  ["f", "Soja"],
  ["g", "Milch"],
  ["h", "Schalenfrüchte"],
  ["i", "Sellerie"],
  ["j", "Senf"],
  ["k", "Sesam"],
  ["l", "Sulfite"],
  ["m", "Lupinen"],
  ["n", "Weichtiere"],
] as const;

export type Signs = { letters: string[]; words: string[]; rest: string };
const wordOf = (text: string) => {
  const plain = text.toLowerCase();
  return SIGNS.find(sign => sign.word === plain || sign.also.includes(plain));
};

/**
 * What a line of notes says in signs, and what is left of it as text. While somebody writes the text, `entered` are the
 * signs from the moment the field was entered: they stay, and everything behind them is text. Taken apart at every
 * letter, "Auf Vorbestellung" would begin as the allergen a.
 */
export function signsOf(details: string, entered?: Signs): Signs {
  if (entered) {
    const lead = noteLine(entered, "");
    return { ...entered, rest: lead ? details.slice(lead.length + 2) : details };
  }
  const letters: string[] = [],
    words: string[] = [],
    rest: string[] = [];
  for (const part of details.split(/[,;|·]/).map(entry => entry.trim())) {
    if (!part) continue;
    if (/^[a-n]$/i.test(part)) letters.push(part.toLowerCase());
    else if (wordOf(part)) words.push(part);
    else rest.push(part);
  }
  return { letters: [...new Set(letters)].sort(), words: [...new Set(words)], rest: rest.join(", ") };
}
export const signText = ({ letters, words, rest }: Signs) => [...letters, ...words, rest].filter(Boolean).join(", ");
/** The line of notes with this text behind its signs. */
export const noteLine = (signs: Signs, text: string) => signText({ ...signs, rest: text }).slice(0, 240);
export const iconOf = (word: string) => wordOf(word)?.icon;
export const hasSign = (words: readonly string[], sign: Sign) => words.some(word => wordOf(word) === sign);
export const withoutSign = (words: readonly string[], sign: Sign) => words.filter(word => wordOf(word) !== sign);
