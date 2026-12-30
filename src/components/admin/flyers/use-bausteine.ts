"use client";

// Building blocks for the editor: the built-in palettes and font pairs. The standalone studio also reads custom ones
// from files; in the CMS the studio offers the built-in set, and the brand colours and fonts come from Design.

import { EMPTY_BAUSTEINE, type Bausteine } from "@/lib/flyers/bausteine";
import { FONT_PAIRS, PALETTES } from "@/lib/flyers/palettes";

export function useBausteine(): Bausteine {
  return EMPTY_BAUSTEINE;
}

export function useAllPalettes() {
  return PALETTES;
}

export function useAllFontPairs() {
  return FONT_PAIRS;
}
