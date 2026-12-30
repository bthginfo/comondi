import { parseDeck, serializeDeck } from "../presentation-studio/deck-format.mjs";
import type { BrandPalette } from "../presentation-studio/compose.mjs";

// The looks a presentation can begin with, for the server (which writes the head block) and the dialog "Neue Präsentation"
// (which shows them). In the studio they can be changed at any time under "Darstellung".
//   poster   "Plakat": coloured slides, large type, a palette   (kit/engine/39-design-poster.js)
//   canvas   "Leinwand": calm grounds, photos up to the edge     (kit/engine/38-design-canvas.js)
//   classic  the brand's stage with light and depth

export const DECK_DESIGNS = ["poster", "canvas", "classic"] as const;
export type DeckDesign = (typeof DECK_DESIGNS)[number];
export interface DeckLook {
  design: DeckDesign;
  /** Palette of the design "Plakat", by its id. */
  palette?: string;
  mode: "light" | "dark";
}

/**
 * The look of a new presentation nobody chose one for: "Plakat" in the first palette where the project brings palettes of
 * its own (brands/site/brand.json), otherwise "Leinwand". `own` are the project's palettes, without the brand colours.
 */
export const defaultLook = (own: readonly Pick<BrandPalette, "id">[]): DeckLook =>
  own.length ? { design: "poster", palette: own[0].id, mode: "light" } : { design: "canvas", mode: "light" };

/** The script with this look in its head block; what the slides say stays as it is. */
export function withLook(script: string, look: DeckLook): string {
  const deck = parseDeck(script);
  deck.meta.design = look.design;
  deck.meta.mode = look.mode;
  if (look.design === "poster" && look.palette) deck.meta.palette = look.palette;
  else delete deck.meta.palette;
  return serializeDeck(deck);
}
