// The formats people ask for by name, in the order of the shelf. Each stands for one or more formats of the catalogue
// (src/lib/flyers/format-catalog.ts), which holds all the others.

import { blankDocument, type FlyerDocument } from "@/lib/flyers/schema";
import type { FlyerType, Orientation } from "@/lib/flyers/formats";

export type StartFormatId = "beitrag" | "story" | "flyer" | "plakat" | "folie" | "karte" | "faltblatt";

export interface BlankStart {
  id: string;
  /** Name of the empty page: "A5 beidseitig". */
  label: string;
  type: FlyerType;
  orientation?: Orientation;
  preset?: string;
  /** Starts with a timeline. */
  video?: boolean;
  /** Width by height, for the small drawing. */
  ratio: number;
}

export interface StartFormat {
  id: StartFormatId;
  label: string;
  note: string;
  types: FlyerType[];
  blanks: BlankStart[];
  /** Only the first five stand on the shelf: height and shape there, and the templates that lie on the stack. */
  shelf?: { tall: number; ratio: number; templates: string[] };
}

export const START_FORMATS: StartFormat[] = [
  {
    id: "beitrag",
    label: "Beitrag",
    note: "Instagram, LinkedIn",
    types: ["ig-post", "ig-portrait", "landscape-post"],
    blanks: [
      { id: "ig-post", label: "Quadrat", type: "ig-post", preset: "instagram-post", ratio: 1 },
      { id: "ig-portrait", label: "Hochformat 4:5", type: "ig-portrait", preset: "instagram-hochformat", ratio: 0.8 },
      { id: "landscape-post", label: "Querformat", type: "landscape-post", ratio: 1.91 },
    ],
    shelf: { tall: 152, ratio: 1, templates: ["social-ankuendigung", "social-zitat", "datei:wusstest-du-fakt"] },
  },
  {
    id: "story",
    label: "Story",
    note: "auch als Reel",
    types: ["story"],
    blanks: [
      { id: "story", label: "Story", type: "story", preset: "instagram-story", ratio: 0.5625 },
      { id: "reel", label: "Reel mit Bewegung", type: "story", preset: "instagram-reel", video: true, ratio: 0.5625 },
    ],
    shelf: {
      tall: 212,
      ratio: 0.5625,
      templates: ["story-event", "datei:story-countdown-noch-3-tage", "datei:story-zitat-sanft"],
    },
  },
  {
    id: "flyer",
    label: "Flyer",
    note: "A5, A4, DIN lang",
    types: ["a5-1", "a5-2", "dl-2", "a4-2"],
    blanks: [
      { id: "a5-1", label: "A5", type: "a5-1", ratio: 148 / 210 },
      { id: "a5-2", label: "A5, beidseitig", type: "a5-2", ratio: 148 / 210 },
      { id: "dl-2", label: "DIN lang", type: "dl-2", ratio: 99 / 210 },
      { id: "a4-2", label: "A4, beidseitig", type: "a4-2", ratio: 210 / 297 },
    ],
    shelf: {
      tall: 176,
      ratio: 148 / 210,
      templates: ["angebot", "datei:neueroeffnung-smaragd", "datei:event-flyer-beidseitig"],
    },
  },
  {
    id: "plakat",
    label: "Plakat",
    note: "A3 und A4",
    types: ["a3-poster", "a4-1"],
    blanks: [
      { id: "a3-poster", label: "A3", type: "a3-poster", ratio: 297 / 420 },
      { id: "a4-1", label: "A4", type: "a4-1", ratio: 210 / 297 },
    ],
    shelf: {
      tall: 224,
      ratio: 297 / 420,
      templates: ["poster-a3", "datei:sommerfest-plakat", "datei:sale-plakat-rot-gelb"],
    },
  },
  {
    id: "folie",
    label: "Folie",
    note: "16:9, mehrere Seiten",
    types: ["presentation"],
    blanks: [{ id: "presentation", label: "Folie 16:9", type: "presentation", ratio: 16 / 9 }],
    shelf: {
      tall: 134,
      ratio: 16 / 9,
      templates: ["praesentation", "datei:praesentation-modern-minimal", "datei:praesentation-knallig"],
    },
  },
  {
    id: "karte",
    label: "Karte",
    note: "Visitenkarte, Einladung",
    types: ["a6-2", "klappkarte", "business-card"],
    blanks: [
      { id: "business-card", label: "Visitenkarte", type: "business-card", orientation: "landscape", ratio: 85 / 55 },
      { id: "a6-2", label: "Postkarte A6", type: "a6-2", ratio: 105 / 148 },
      { id: "klappkarte", label: "Klappkarte", type: "klappkarte", ratio: 148.5 / 210 },
    ],
  },
  {
    id: "faltblatt",
    label: "Faltblatt",
    note: "aus einem Blatt A4",
    types: ["wickelfalz", "zickzack"],
    blanks: [
      { id: "wickelfalz", label: "Wickelfalz", type: "wickelfalz", ratio: 99 / 210 },
      { id: "zickzack", label: "Zickzackfalz", type: "zickzack", ratio: 99 / 210 },
    ],
  },
];

/** What people call these formats. */
export const PLAIN_FORMAT: Record<FlyerType, string> = {
  "ig-post": "Beitrag",
  "ig-portrait": "Beitrag im Hochformat",
  "landscape-post": "Beitrag im Querformat",
  story: "Story",
  "yt-thumbnail": "YouTube-Vorschaubild",
  presentation: "Präsentation",
  "web-banner": "Website-Banner",
  "a4-1": "Aushang A4",
  "a4-2": "Flyer A4",
  "a5-1": "Flyer A5",
  "a5-2": "Flyer A5",
  "a6-2": "Postkarte A6",
  "dl-2": "DIN lang",
  wickelfalz: "Faltblatt",
  zickzack: "Faltblatt",
  klappkarte: "Klappkarte",
  "a3-poster": "Plakat A3",
  "business-card": "Visitenkarte",
  custom: "Eigene Größe",
};

export const startFormatOf = (id: string) => START_FORMATS.find(format => format.id === id);

export function blankStart(start: BlankStart): FlyerDocument {
  return {
    ...blankDocument(start.type, start.orientation ?? "portrait"),
    ...(start.preset ? { preset: start.preset } : {}),
    ...(start.video ? { video: { fps: 30 as const } } : {}),
  };
}
