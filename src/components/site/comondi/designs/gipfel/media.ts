import { sizes } from "./sizes";

const folder = "/comondi/gipfel";
/** Changes with every new rendering, so browsers do not mix old and new pictures. */
const version = "1";

/** The four services as places on the mountain, in the order of COMONDI_PLANETS. */
export const siteWorlds = [
  { place: "ort-weg", near: "nah-weg", ground: "fir" },
  { place: "ort-wand", near: "nah-wand", ground: "rock" },
  { place: "ort-grat", near: "nah-grat", ground: "air" },
  { place: "ort-warte", near: "nah-warte", ground: "dusk" },
] as const;

export type PictureName = keyof typeof sizes;
export const picturePath = (name: PictureName, small = false) =>
  `${folder}/${name}${small ? "-s" : ""}.webp?v=${version}`;

/** What the pictures show. */
export const descriptions: Record<PictureName, string> = {
  berg: "Modell eines Berges aus geschichteten Platten, vom Wald bis zum Schnee. Ein pinker Weg führt an sechs Lagern vorbei zum Gipfel, auf dem eine Bergziege steht.",
  gipfel:
    "Die Bergziege steht im Abendlicht auf dem Gipfel, hinter ihr weht eine pinke Fahne, vier Menschen kommen oben an.",
  "wolke-a": "",
  "wolke-b": "",
  rast: "Zwei Menschen sitzen in der Abendsonne auf einer Bank am Weg und blicken ins Tal.",
  "ort-weg":
    "Ausschnitt des Modells: ein befestigter pinker Weg mit Geländer, Stufen und Markierungen führt durch den Wald.",
  "ort-wand": "Ausschnitt des Modells: eine Seilschaft steigt in kurzen Etappen durch einen Klettersteig.",
  "ort-grat":
    "Ausschnitt des Modells: eine Hängebrücke verbindet einen alten bewaldeten Grat mit einem neuen verschneiten.",
  "ort-warte":
    "Ausschnitt des Modells: eine Wetterwarte mit Kuppel und Laternen in der Dämmerung, darüber schwebt eine Drohne.",
  "nah-weg": "Der befestigte Weg aus der Nähe: Stufen, Geländer und ein Wegweiser zwischen Tannen.",
  "nah-wand": "Der Klettersteig aus der Nähe: Menschen sichern sich gegenseitig an einem Seil.",
  "nah-grat": "Die Hängebrücke aus der Nähe: Menschen gehen aufeinander zu.",
  "nah-warte":
    "Die Wetterwarte in der Dämmerung: warmes Licht in den Fenstern, eine Drohne mit Laterne vor der Kuppel.",
  "lager-1": "Basislager mit Zelten, Kartentisch und Wegweiser am Anfang des Weges.",
  "lager-2": "Eine Gruppe trägt gemeinsam Balken und Gepäck den Weg hinauf.",
  "lager-3": "Menschen bauen eine Brücke über eine Spalte.",
  "lager-4": "Eine steile Treppe neben sanften Kehren, dazwischen eine Bank.",
  "lager-5": "Eine Gruppe überquert eine beleuchtete Hängebrücke zwischen zwei Gipfeln.",
  "lager-6": "Die Gruppe kommt am Gipfel an, die Bergziege steht neben der Fahne.",
  flanke: "Das Bergmodell von der anderen Seite: der pinke Weg steigt in Kehren vom Wald bis in den Schnee.",
  karte: "Winterkarte des Berges mit vier Orten am pinken Weg.",
  ziege: "Eine Bergziege mit großen gebogenen Hörnern steht auf einem Felsen.",
  schilder: "Wegweiser mit pinken und hölzernen Armen am Anfang des Weges.",
  magazin: "Ein Lagerraum im Inneren des Berges: Regale mit Kisten, Seilen und Rucksäcken.",
  zelt: "Ein beleuchtetes Zelt am Abend, davor sitzen Menschen am Feuer.",
  seil: "Eine Seilschaft mit Rucksäcken geht hintereinander den Weg hinauf.",
  bruecke: "Eine Gruppe geht im Abendlicht über eine Hängebrücke mit Lichtern.",
  tisch: "Vier Menschen stehen im Morgenlicht um einen Kartentisch vor den Zelten.",
  fernrohr: "Ein Mensch schaut neben der Kuppel der Wetterwarte durch ein Fernrohr.",
  huette: "Eine Berghütte mit warmem Licht in den Fenstern am Abend.",
};
export const pictures = sizes;

/** The six camps in the order of the way. */
export const campPictures = ["lager-1", "lager-2", "lager-3", "lager-4", "lager-5", "lager-6"] as const;
/** Pictures of the articles that have none of their own (part of the address → picture), then the order for others. */
export const articlePictures = [
  ["outdoor-agile-survivor", "zelt"],
  ["abschluss-und-dann", "bruecke"],
  ["designkooperation-lis-lito", "magazin"],
] as const;
export const otherPictures = ["huette", "seil", "schilder"] as const;

/** The ride through the six camps; the last stop is one step back in the evening light. */
export const climb = {
  folder: `${folder}/aufstieg`,
  count: 49,
  stops: [0, 8, 16, 24, 32, 40, 48],
  version,
  width: 1280,
  height: 800,
} as const;
