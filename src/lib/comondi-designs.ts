import type { ComondiDesign } from "./types";

/** Every design of the co:mondi website, in the order of the design switch and of the CMS tiles. */
export const COMONDI_DESIGNS = [
  "kosmos",
  "atlas",
  "gipfel",
  "miniwelten",
  "kugelbahn",
] as const satisfies readonly ComondiDesign[];

export interface ComondiDesignInfo {
  name: string;
  /** One line for the CMS and the design switch: what a visitor sees. */
  note: string;
  /** Four colours for the tile: ground, surface, accent, ink. */
  colors: readonly [string, string, string, string];
}

export const comondiDesigns: Record<ComondiDesign, ComondiDesignInfo> = {
  kosmos: {
    name: "Kosmos",
    note: "Dunkle Weltraumszene mit vier Planeten",
    colors: ["#060a15", "#131b30", "#ed62b9", "#f4f5fa"],
  },
  atlas: {
    name: "Atlas",
    note: "Heller Kartenentwurf mit gezeichneten Planeten",
    colors: ["#f2f4f9", "#ffffff", "#e4559f", "#1a1640"],
  },
  gipfel: {
    name: "Gipfel",
    note: "Road2Goat als Bergmodell: Beim Scrollen geht es von Lager zu Lager bis nach oben",
    colors: ["#dfe9f5", "#ffffff", "#e10686", "#12332b"],
  },
  miniwelten: {
    name: "Miniwelten",
    note: "Vier kleine bewohnte Planeten, verbunden durch eine Bahn",
    colors: ["#ffd23f", "#7cc6ff", "#ed62b9", "#1c1533"],
  },
  kugelbahn: {
    name: "Kugelbahn",
    note: "Der Doppelpunkt aus co:mondi rollt durch die ganze Seite",
    colors: ["#ed62b9", "#ffe3f2", "#ff4a26", "#3a0726"],
  },
};

export const comondiDesignNames = Object.fromEntries(
  COMONDI_DESIGNS.map(design => [design, comondiDesigns[design].name]),
) as Record<ComondiDesign, string>;

export const isComondiDesign = (value: unknown): value is ComondiDesign =>
  typeof value === "string" && (COMONDI_DESIGNS as readonly string[]).includes(value);

/** Designs with their own page frame and sections (src/components/site/comondi/designs). Kosmos and Atlas share one. */
export type StageDesign = Exclude<ComondiDesign, "kosmos" | "atlas">;
export const isStageDesign = (design: ComondiDesign): design is StageDesign =>
  design !== "kosmos" && design !== "atlas";
