// Typefaces of the Flyer Studio. The editor shows and the PDF embeds the very same files from src/assets/flyer-fonts,
// so line breaks and glyph widths agree. Licences: src/assets/flyer-fonts/LICENSE.txt (SIL OFL 1.1). The files are
// served only by the Flyer Studio's private route, so a website without the module ships and loads none of them.
//
// Loading: the @font-face rules cost nothing until text uses a face; the browser then fetches only that file. The
// font picker shows each name in its own typeface from a tiny preview file (preview/<id>.woff2, only the
// letters of the name), and only for the rows that are on screen.

export const FLYER_FONT_IDS = [
  "inter",
  "manrope",
  "dm-sans",
  "outfit",
  "archivo",
  "space-grotesk",
  "poppins",
  "montserrat",
  "open-sans",
  "lato",
  "raleway",
  "work-sans",
  "nunito",
  "ibm-plex-sans",
  "atkinson",
  "roboto",
  "inter-tight",
  "rubik",
  "mulish",
  "karla",
  "figtree",
  "plus-jakarta-sans",
  "sora",
  "lexend",
  "urbanist",
  "josefin-sans",
  "quicksand",
  "comfortaa",
  "varela-round",
  "nunito-sans",
  "kanit",
  "barlow",
  "fira-sans",
  "source-sans-3",
  "pt-sans",
  "red-hat-display",
  "league-spartan",
  "jost",
  "cabin",
  "heebo",
  "hind",
  "exo-2",
  "titillium-web",
  "syne",
  "unbounded",
  "fraunces",
  "playfair-display",
  "cormorant-garamond",
  "bodoni-moda",
  "source-serif",
  "lora",
  "libre-baskerville",
  "eb-garamond",
  "ibm-plex-serif",
  "merriweather",
  "playfair",
  "crimson-text",
  "spectral",
  "noto-serif",
  "alegreya",
  "cormorant",
  "libre-caslon-text",
  "old-standard-tt",
  "cardo",
  "bitter",
  "zilla-slab",
  "young-serif",
  "gloock",
  "yeseva-one",
  "cinzel",
  "abril-fatface",
  "dm-serif-display",
  "bebas-neue",
  "anton",
  "righteous",
  "lobster",
  "alfa-slab-one",
  "archivo-black",
  "bowlby-one",
  "staatliches",
  "big-shoulders-display",
  "teko",
  "bungee",
  "passion-one",
  "paytone-one",
  "fredoka",
  "baloo-2",
  "titan-one",
  "chango",
  "shrikhand",
  "monoton",
  "black-ops-one",
  "oswald",
  "barlow-condensed",
  "archivo-narrow",
  "roboto-condensed",
  "fjalla-one",
  "antonio",
  "saira-condensed",
  "pathway-gothic-one",
  "caveat",
  "dancing-script",
  "kalam",
  "great-vibes",
  "pacifico",
  "kaushan-script",
  "courgette",
  "cookie",
  "sacramento",
  "allura",
  "parisienne",
  "alex-brush",
  "pinyon-script",
  "tangerine",
  "mr-dafoe",
  "nothing-you-could-do",
  "shadows-into-light",
  "indie-flower",
  "patrick-hand",
  "gochi-hand",
  "amatic-sc",
  "fira-code",
  "jetbrains-mono",
  "ibm-plex-mono",
  "space-mono",
  "courier-prime",
] as const;
export type FlyerFontId = (typeof FLYER_FONT_IDS)[number];

/** Sections of the font picker by style, in this order. The website's own fonts (design settings) are listed above them. */
export const FONT_GROUPS = [
  "Serifenlos",
  "Serif und Antiqua",
  "Display und Plakat",
  "Schmal",
  "Handschrift",
  "Festbreite",
] as const;
export type FontGroup = (typeof FONT_GROUPS)[number];
/** Heading of the picker section with the fonts chosen under CMS → Design. */
export const SITE_FONT_GROUP = "Schriften der Website";

/** Style of a typeface, for the filter of the font picker. */
export const FONT_CATEGORIES = [
  { id: "sans", label: "Serifenlos" },
  { id: "serif", label: "Serif" },
  { id: "display", label: "Display" },
  { id: "condensed", label: "Schmal" },
  { id: "script", label: "Handschrift" },
  { id: "mono", label: "Festbreite" },
] as const;
export type FontCategory = (typeof FONT_CATEGORIES)[number]["id"];

export interface FlyerFontFamily {
  id: FlyerFontId;
  label: string;
  group: FontGroup;
  category: FontCategory;
  /** What the font is good for (German source text, translated in the editor). */
  note: string;
  weights: readonly number[];
  /** Every offered weight has an italic. */
  italic: boolean;
  /** CSS family name of the editor's @font-face rules. */
  css: string;
  fallback: "sans-serif" | "serif" | "cursive" | "monospace";
}

type Entry = Omit<FlyerFontFamily, "id" | "css">;
const entries: Record<FlyerFontId, Entry> = {
  inter: {
    label: "Inter",
    group: "Serifenlos",
    category: "sans",
    note: "neutral, für Text und Tabellen",
    weights: [400, 600, 800],
    italic: true,
    fallback: "sans-serif",
  },
  manrope: {
    label: "Manrope",
    group: "Serifenlos",
    category: "sans",
    note: "klar, für Überschriften",
    weights: [400, 600, 800],
    italic: false,
    fallback: "sans-serif",
  },
  "dm-sans": {
    label: "DM Sans",
    group: "Serifenlos",
    category: "sans",
    note: "ruhig, für Fließtext",
    weights: [400, 500, 700],
    italic: true,
    fallback: "sans-serif",
  },
  outfit: {
    label: "Outfit",
    group: "Serifenlos",
    category: "sans",
    note: "geometrisch und freundlich",
    weights: [400, 600, 800],
    italic: false,
    fallback: "sans-serif",
  },
  archivo: {
    label: "Archivo",
    group: "Serifenlos",
    category: "sans",
    note: "kräftig, für Überschriften und Text",
    weights: [400, 600, 800],
    italic: true,
    fallback: "sans-serif",
  },
  "space-grotesk": {
    label: "Space Grotesk",
    group: "Serifenlos",
    category: "sans",
    note: "modern, mit eigenem Charakter",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  poppins: {
    label: "Poppins",
    group: "Serifenlos",
    category: "sans",
    note: "geometrisch, gut lesbar",
    weights: [400, 600],
    italic: true,
    fallback: "sans-serif",
  },
  montserrat: {
    label: "Montserrat",
    group: "Serifenlos",
    category: "sans",
    note: "geometrisch, kräftige Überschriften",
    weights: [400, 600, 800],
    italic: true,
    fallback: "sans-serif",
  },
  "open-sans": {
    label: "Open Sans",
    group: "Serifenlos",
    category: "sans",
    note: "freundlich und sehr gut lesbar",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  lato: {
    label: "Lato",
    group: "Serifenlos",
    category: "sans",
    note: "warm und sachlich",
    weights: [400, 700, 900],
    italic: true,
    fallback: "sans-serif",
  },
  raleway: {
    label: "Raleway",
    group: "Serifenlos",
    category: "sans",
    note: "elegant, für Überschriften",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "work-sans": {
    label: "Work Sans",
    group: "Serifenlos",
    category: "sans",
    note: "klar, für Überschriften und Text",
    weights: [400, 600],
    italic: true,
    fallback: "sans-serif",
  },
  nunito: {
    label: "Nunito",
    group: "Serifenlos",
    category: "sans",
    note: "abgerundet und freundlich",
    weights: [400, 800],
    italic: true,
    fallback: "sans-serif",
  },
  "ibm-plex-sans": {
    label: "IBM Plex Sans",
    group: "Serifenlos",
    category: "sans",
    note: "sachlich-technisch",
    weights: [400, 600],
    italic: true,
    fallback: "sans-serif",
  },
  atkinson: {
    label: "Atkinson Hyperlegible",
    group: "Serifenlos",
    category: "sans",
    note: "besonders gut lesbar, auch klein",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  roboto: {
    label: "Roboto",
    group: "Serifenlos",
    category: "sans",
    note: "neutral und vielseitig",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "inter-tight": {
    label: "Inter Tight",
    group: "Serifenlos",
    category: "sans",
    note: "enger gesetzt, für Überschriften",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  rubik: {
    label: "Rubik",
    group: "Serifenlos",
    category: "sans",
    note: "leicht gerundet und freundlich",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  mulish: {
    label: "Mulish",
    group: "Serifenlos",
    category: "sans",
    note: "schlicht, für Fließtext",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  karla: {
    label: "Karla",
    group: "Serifenlos",
    category: "sans",
    note: "grotesk mit eigenem Charakter",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  figtree: {
    label: "Figtree",
    group: "Serifenlos",
    category: "sans",
    note: "klar und freundlich",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "plus-jakarta-sans": {
    label: "Plus Jakarta Sans",
    group: "Serifenlos",
    category: "sans",
    note: "modern, für Marken und Websites",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  sora: {
    label: "Sora",
    group: "Serifenlos",
    category: "sans",
    note: "technisch-modern",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  lexend: {
    label: "Lexend",
    group: "Serifenlos",
    category: "sans",
    note: "besonders leicht lesbar",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  urbanist: {
    label: "Urbanist",
    group: "Serifenlos",
    category: "sans",
    note: "geometrisch und modern",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "josefin-sans": {
    label: "Josefin Sans",
    group: "Serifenlos",
    category: "sans",
    note: "elegant-geometrisch, mit Vintage-Note",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  quicksand: {
    label: "Quicksand",
    group: "Serifenlos",
    category: "sans",
    note: "rund und freundlich",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  comfortaa: {
    label: "Comfortaa",
    group: "Serifenlos",
    category: "sans",
    note: "rund und verspielt",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  "varela-round": {
    label: "Varela Round",
    group: "Serifenlos",
    category: "sans",
    note: "abgerundet und weich",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  "nunito-sans": {
    label: "Nunito Sans",
    group: "Serifenlos",
    category: "sans",
    note: "freundlich, für Fließtext",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  kanit: {
    label: "Kanit",
    group: "Serifenlos",
    category: "sans",
    note: "kantig, für kräftige Titel",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  barlow: {
    label: "Barlow",
    group: "Serifenlos",
    category: "sans",
    note: "sachlich, leicht technisch",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "fira-sans": {
    label: "Fira Sans",
    group: "Serifenlos",
    category: "sans",
    note: "humanistisch und gut lesbar",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "source-sans-3": {
    label: "Source Sans 3",
    group: "Serifenlos",
    category: "sans",
    note: "ruhig, für längere Texte",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "pt-sans": {
    label: "PT Sans",
    group: "Serifenlos",
    category: "sans",
    note: "sachlich, für Text und Beschilderung",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "red-hat-display": {
    label: "Red Hat Display",
    group: "Serifenlos",
    category: "sans",
    note: "markant, für Überschriften",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "league-spartan": {
    label: "League Spartan",
    group: "Serifenlos",
    category: "sans",
    note: "geometrisch und kräftig",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  jost: {
    label: "Jost",
    group: "Serifenlos",
    category: "sans",
    note: "geometrisch, im Stil der Futura",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  cabin: {
    label: "Cabin",
    group: "Serifenlos",
    category: "sans",
    note: "humanistisch und freundlich",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  heebo: {
    label: "Heebo",
    group: "Serifenlos",
    category: "sans",
    note: "schlicht und modern",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  hind: {
    label: "Hind",
    group: "Serifenlos",
    category: "sans",
    note: "nüchtern, für Text",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  "exo-2": {
    label: "Exo 2",
    group: "Serifenlos",
    category: "sans",
    note: "futuristisch",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "titillium-web": {
    label: "Titillium Web",
    group: "Serifenlos",
    category: "sans",
    note: "technisch und sportlich",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  syne: {
    label: "Syne",
    group: "Serifenlos",
    category: "sans",
    note: "extravagant, für Kunst und Kultur",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  unbounded: {
    label: "Unbounded",
    group: "Serifenlos",
    category: "sans",
    note: "breit und rund, für Titel",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  fraunces: {
    label: "Fraunces",
    group: "Serif und Antiqua",
    category: "serif",
    note: "weich, für markante Titel",
    weights: [400, 700, 900],
    italic: true,
    fallback: "serif",
  },
  "playfair-display": {
    label: "Playfair Display",
    group: "Serif und Antiqua",
    category: "serif",
    note: "kontrastreich, für Titel",
    weights: [400, 700, 900],
    italic: true,
    fallback: "serif",
  },
  "cormorant-garamond": {
    label: "Cormorant Garamond",
    group: "Serif und Antiqua",
    category: "serif",
    note: "elegante Antiqua",
    weights: [500, 700],
    italic: true,
    fallback: "serif",
  },
  "bodoni-moda": {
    label: "Bodoni Moda",
    group: "Serif und Antiqua",
    category: "serif",
    note: "klassische Antiqua",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  "source-serif": {
    label: "Source Serif",
    group: "Serif und Antiqua",
    category: "serif",
    note: "Antiqua für längere Texte",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  lora: {
    label: "Lora",
    group: "Serif und Antiqua",
    category: "serif",
    note: "Antiqua für Fließtext",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  "libre-baskerville": {
    label: "Libre Baskerville",
    group: "Serif und Antiqua",
    category: "serif",
    note: "klassisch, für Briefe und Urkunden",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  "eb-garamond": {
    label: "EB Garamond",
    group: "Serif und Antiqua",
    category: "serif",
    note: "klassische Buchschrift",
    weights: [400, 600],
    italic: true,
    fallback: "serif",
  },
  "ibm-plex-serif": {
    label: "IBM Plex Serif",
    group: "Serif und Antiqua",
    category: "serif",
    note: "sachliche Antiqua",
    weights: [400, 600],
    italic: true,
    fallback: "serif",
  },
  merriweather: {
    label: "Merriweather",
    group: "Serif und Antiqua",
    category: "serif",
    note: "kräftige Antiqua für Bildschirm und Druck",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  playfair: {
    label: "Playfair",
    group: "Serif und Antiqua",
    category: "serif",
    note: "kontrastreich, für Magazine",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  "crimson-text": {
    label: "Crimson Text",
    group: "Serif und Antiqua",
    category: "serif",
    note: "Buchschrift für lange Texte",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  spectral: {
    label: "Spectral",
    group: "Serif und Antiqua",
    category: "serif",
    note: "feine Antiqua für Texte",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  "noto-serif": {
    label: "Noto Serif",
    group: "Serif und Antiqua",
    category: "serif",
    note: "sachliche Antiqua",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  alegreya: {
    label: "Alegreya",
    group: "Serif und Antiqua",
    category: "serif",
    note: "kalligrafisch, für Literatur",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  cormorant: {
    label: "Cormorant",
    group: "Serif und Antiqua",
    category: "serif",
    note: "zierliche Antiqua für Titel",
    weights: [500, 700],
    italic: true,
    fallback: "serif",
  },
  "libre-caslon-text": {
    label: "Libre Caslon Text",
    group: "Serif und Antiqua",
    category: "serif",
    note: "klassische Antiqua für Bücher",
    weights: [400, 700],
    italic: false,
    fallback: "serif",
  },
  "old-standard-tt": {
    label: "Old Standard TT",
    group: "Serif und Antiqua",
    category: "serif",
    note: "wie alte Drucke",
    weights: [400, 700],
    italic: false,
    fallback: "serif",
  },
  cardo: {
    label: "Cardo",
    group: "Serif und Antiqua",
    category: "serif",
    note: "historische Buchschrift",
    weights: [400, 700],
    italic: false,
    fallback: "serif",
  },
  bitter: {
    label: "Bitter",
    group: "Serif und Antiqua",
    category: "serif",
    note: "Slab-Serif, gut lesbar",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  "zilla-slab": {
    label: "Zilla Slab",
    group: "Serif und Antiqua",
    category: "serif",
    note: "Slab-Serif mit Charakter",
    weights: [400, 700],
    italic: true,
    fallback: "serif",
  },
  "young-serif": {
    label: "Young Serif",
    group: "Serif und Antiqua",
    category: "serif",
    note: "kräftig und warm, für Titel",
    weights: [400],
    italic: false,
    fallback: "serif",
  },
  gloock: {
    label: "Gloock",
    group: "Serif und Antiqua",
    category: "serif",
    note: "kontrastreich, für große Titel",
    weights: [400],
    italic: false,
    fallback: "serif",
  },
  "yeseva-one": {
    label: "Yeseva One",
    group: "Serif und Antiqua",
    category: "serif",
    note: "feminin, für Titel",
    weights: [400],
    italic: false,
    fallback: "serif",
  },
  cinzel: {
    label: "Cinzel",
    group: "Display und Plakat",
    category: "display",
    note: "Versalien für Titel",
    weights: [400, 700],
    italic: false,
    fallback: "serif",
  },
  "abril-fatface": {
    label: "Abril Fatface",
    group: "Display und Plakat",
    category: "display",
    note: "fette Plakat-Antiqua",
    weights: [400],
    italic: false,
    fallback: "serif",
  },
  "dm-serif-display": {
    label: "DM Serif Display",
    group: "Display und Plakat",
    category: "display",
    note: "elegante Titelschrift",
    weights: [400],
    italic: true,
    fallback: "serif",
  },
  "bebas-neue": {
    label: "Bebas Neue",
    group: "Display und Plakat",
    category: "display",
    note: "Großbuchstaben für Plakate",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  anton: {
    label: "Anton",
    group: "Display und Plakat",
    category: "display",
    note: "fett und schmal, für Schlagzeilen",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  righteous: {
    label: "Righteous",
    group: "Display und Plakat",
    category: "display",
    note: "retro, im Art-déco-Stil",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  lobster: {
    label: "Lobster",
    group: "Display und Plakat",
    category: "display",
    note: "verspielte Retro-Schrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "alfa-slab-one": {
    label: "Alfa Slab One",
    group: "Display und Plakat",
    category: "display",
    note: "fette Slab-Serif für Plakate",
    weights: [400],
    italic: false,
    fallback: "serif",
  },
  "archivo-black": {
    label: "Archivo Black",
    group: "Display und Plakat",
    category: "display",
    note: "sehr fett, für Schlagzeilen",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  "bowlby-one": {
    label: "Bowlby One",
    group: "Display und Plakat",
    category: "display",
    note: "extrafett, für Schlagzeilen",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  staatliches: {
    label: "Staatliches",
    group: "Display und Plakat",
    category: "display",
    note: "Großbuchstaben, sachlich-plakativ",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  "big-shoulders-display": {
    label: "Big Shoulders Display",
    group: "Display und Plakat",
    category: "display",
    note: "schmal und kräftig, urban",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  teko: {
    label: "Teko",
    group: "Display und Plakat",
    category: "display",
    note: "schmal und eckig, für Sport",
    weights: [400, 600],
    italic: false,
    fallback: "sans-serif",
  },
  bungee: {
    label: "Bungee",
    group: "Display und Plakat",
    category: "display",
    note: "Großbuchstaben wie auf Schildern",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  "passion-one": {
    label: "Passion One",
    group: "Display und Plakat",
    category: "display",
    note: "fett und rund, für Plakate",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  "paytone-one": {
    label: "Paytone One",
    group: "Display und Plakat",
    category: "display",
    note: "kräftig und freundlich",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  fredoka: {
    label: "Fredoka",
    group: "Display und Plakat",
    category: "display",
    note: "rund und kindlich",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  "baloo-2": {
    label: "Baloo 2",
    group: "Display und Plakat",
    category: "display",
    note: "rund und fröhlich",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  "titan-one": {
    label: "Titan One",
    group: "Display und Plakat",
    category: "display",
    note: "rund und fett, für Kinderfeste",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  chango: {
    label: "Chango",
    group: "Display und Plakat",
    category: "display",
    note: "breit, fett und verspielt",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  shrikhand: {
    label: "Shrikhand",
    group: "Display und Plakat",
    category: "display",
    note: "fett und schwungvoll, retro",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  monoton: {
    label: "Monoton",
    group: "Display und Plakat",
    category: "display",
    note: "Neon-Linien im Retro-Stil",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  "black-ops-one": {
    label: "Black Ops One",
    group: "Display und Plakat",
    category: "display",
    note: "Schablonenschrift",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  oswald: {
    label: "Oswald",
    group: "Schmal",
    category: "condensed",
    note: "schmal, für Aushänge",
    weights: [400, 600],
    italic: false,
    fallback: "sans-serif",
  },
  "barlow-condensed": {
    label: "Barlow Condensed",
    group: "Schmal",
    category: "condensed",
    note: "schmal, für große Zahlen",
    weights: [500, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "archivo-narrow": {
    label: "Archivo Narrow",
    group: "Schmal",
    category: "condensed",
    note: "schmal und gut lesbar",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "roboto-condensed": {
    label: "Roboto Condensed",
    group: "Schmal",
    category: "condensed",
    note: "schmal und neutral",
    weights: [400, 700],
    italic: true,
    fallback: "sans-serif",
  },
  "fjalla-one": {
    label: "Fjalla One",
    group: "Schmal",
    category: "condensed",
    note: "schmal und kräftig, für Titel",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  antonio: {
    label: "Antonio",
    group: "Schmal",
    category: "condensed",
    note: "schmal und hoch, für Plakate",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  "saira-condensed": {
    label: "Saira Condensed",
    group: "Schmal",
    category: "condensed",
    note: "schmal, technisch-sportlich",
    weights: [400, 700],
    italic: false,
    fallback: "sans-serif",
  },
  "pathway-gothic-one": {
    label: "Pathway Gothic One",
    group: "Schmal",
    category: "condensed",
    note: "sehr schmal, viel Text auf wenig Platz",
    weights: [400],
    italic: false,
    fallback: "sans-serif",
  },
  caveat: {
    label: "Caveat",
    group: "Handschrift",
    category: "script",
    note: "lockere Handschrift",
    weights: [400, 700],
    italic: false,
    fallback: "cursive",
  },
  "dancing-script": {
    label: "Dancing Script",
    group: "Handschrift",
    category: "script",
    note: "verbundene Schreibschrift",
    weights: [400, 700],
    italic: false,
    fallback: "cursive",
  },
  kalam: {
    label: "Kalam",
    group: "Handschrift",
    category: "script",
    note: "Handschrift wie mit Filzstift",
    weights: [400, 700],
    italic: false,
    fallback: "cursive",
  },
  "great-vibes": {
    label: "Great Vibes",
    group: "Handschrift",
    category: "script",
    note: "festliche Schreibschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  pacifico: {
    label: "Pacifico",
    group: "Handschrift",
    category: "script",
    note: "Surf-Schreibschrift im Retro-Stil",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "kaushan-script": {
    label: "Kaushan Script",
    group: "Handschrift",
    category: "script",
    note: "kräftige Pinselschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  courgette: {
    label: "Courgette",
    group: "Handschrift",
    category: "script",
    note: "weiche Schreibschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  cookie: {
    label: "Cookie",
    group: "Handschrift",
    category: "script",
    note: "süße Retro-Schreibschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  sacramento: {
    label: "Sacramento",
    group: "Handschrift",
    category: "script",
    note: "feine Linien-Schreibschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  allura: {
    label: "Allura",
    group: "Handschrift",
    category: "script",
    note: "elegant, für Einladungen",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  parisienne: {
    label: "Parisienne",
    group: "Handschrift",
    category: "script",
    note: "elegant, für Hochzeiten",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "alex-brush": {
    label: "Alex Brush",
    group: "Handschrift",
    category: "script",
    note: "festliche Pinsel-Schreibschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "pinyon-script": {
    label: "Pinyon Script",
    group: "Handschrift",
    category: "script",
    note: "klassische Kalligrafie, für Urkunden",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  tangerine: {
    label: "Tangerine",
    group: "Handschrift",
    category: "script",
    note: "zierliche Kalligrafie",
    weights: [400, 700],
    italic: false,
    fallback: "cursive",
  },
  "mr-dafoe": {
    label: "Mr Dafoe",
    group: "Handschrift",
    category: "script",
    note: "schwungvoll wie eine Unterschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "nothing-you-could-do": {
    label: "Nothing You Could Do",
    group: "Handschrift",
    category: "script",
    note: "flüchtige Handschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "shadows-into-light": {
    label: "Shadows Into Light",
    group: "Handschrift",
    category: "script",
    note: "leichte, saubere Handschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "indie-flower": {
    label: "Indie Flower",
    group: "Handschrift",
    category: "script",
    note: "verspielte Handschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "patrick-hand": {
    label: "Patrick Hand",
    group: "Handschrift",
    category: "script",
    note: "ordentliche Handschrift, gut lesbar",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "gochi-hand": {
    label: "Gochi Hand",
    group: "Handschrift",
    category: "script",
    note: "lockere Schülerhandschrift",
    weights: [400],
    italic: false,
    fallback: "cursive",
  },
  "amatic-sc": {
    label: "Amatic SC",
    group: "Handschrift",
    category: "script",
    note: "schmale Handschrift in Großbuchstaben",
    weights: [400, 700],
    italic: false,
    fallback: "cursive",
  },
  "fira-code": {
    label: "Fira Code",
    group: "Festbreite",
    category: "mono",
    note: "für Zahlen, Nummern und Codes",
    weights: [400, 600],
    italic: false,
    fallback: "monospace",
  },
  "jetbrains-mono": {
    label: "JetBrains Mono",
    group: "Festbreite",
    category: "mono",
    note: "klar, für Codes und Tabellen",
    weights: [400, 700],
    italic: true,
    fallback: "monospace",
  },
  "ibm-plex-mono": {
    label: "IBM Plex Mono",
    group: "Festbreite",
    category: "mono",
    note: "sachlich-technisch",
    weights: [400, 600],
    italic: true,
    fallback: "monospace",
  },
  "space-mono": {
    label: "Space Mono",
    group: "Festbreite",
    category: "mono",
    note: "geometrisch, mit Retro-Note",
    weights: [400, 700],
    italic: true,
    fallback: "monospace",
  },
  "courier-prime": {
    label: "Courier Prime",
    group: "Festbreite",
    category: "mono",
    note: "wie von der Schreibmaschine",
    weights: [400, 700],
    italic: true,
    fallback: "monospace",
  },
};

export const FLYER_FONTS = Object.fromEntries(
  FLYER_FONT_IDS.map(id => [id, { id, ...entries[id], css: `FS ${entries[id].label}` }]),
) as Record<FlyerFontId, FlyerFontFamily>;
export const isFlyerFont = (value: unknown): value is FlyerFontId =>
  typeof value === "string" && (FLYER_FONT_IDS as readonly string[]).includes(value);

/** Where the editor and the PDF export fetch the font files: a private CMS route that exists only with the module on. */
export const FLYER_FONT_BASE = "/api/admin/flyers/fonts";

/**
 * Heading and body font of the website (CMS → Design), in that order and without duplicates. Without a choice the
 * design's defaults apply: Manrope for headings (DM Sans when the site sets everything in DM Sans) and the body font.
 */
export function siteFonts(
  theme: { font?: string; headingFont?: string; bodyFont?: string } | undefined,
): FlyerFontId[] {
  const body = theme?.bodyFont ?? theme?.font ?? "dm-sans";
  const heading = theme?.headingFont ?? (theme?.font === "dm-sans" ? "dm-sans" : "manrope");
  return [...new Set([heading, body])].filter(isFlyerFont);
}

export const WEIGHT_LABELS: Record<number, string> = {
  100: "Dünn",
  200: "Extraleicht",
  300: "Leicht",
  400: "Normal",
  500: "Mittel",
  600: "Halbfett",
  700: "Fett",
  800: "Extrafett",
  900: "Schwarz",
};

/** The available weight closest to the requested one (ties go to the heavier weight). */
export function nearestWeight(font: FlyerFontId, weight: number): number {
  const weights = FLYER_FONTS[font].weights;
  return weights.reduce(
    (best, candidate) =>
      Math.abs(candidate - weight) < Math.abs(best - weight) ||
      (Math.abs(candidate - weight) === Math.abs(best - weight) && candidate > best)
        ? candidate
        : best,
    weights[0],
  );
}

/** Whether a family has a bold weight (600 or heavier) for the "Fett" button. */
export const hasBold = (font: FlyerFontId) => FLYER_FONTS[font].weights.some(weight => weight >= 600);

export interface FontFace {
  font: FlyerFontId;
  weight: number;
  italic: boolean;
}
/** The face that is actually drawn: nearest weight, italic only where the family has one. */
export function resolveFace(font: FlyerFontId, weight: number, italic: boolean): FontFace {
  return { font, weight: nearestWeight(font, weight), italic: italic && FLYER_FONTS[font].italic };
}
export const faceKey = (face: FontFace) => `${face.font}-${face.weight}-${face.italic ? "italic" : "normal"}`;
export const faceUrl = (face: FontFace) => `${FLYER_FONT_BASE}/${faceKey(face)}.ttf`;
export const cssFamily = (font: FlyerFontId) => `"${FLYER_FONTS[font].css}", ${FLYER_FONTS[font].fallback}`;

export function allFaces(): FontFace[] {
  return FLYER_FONT_IDS.flatMap(font =>
    FLYER_FONTS[font].weights.flatMap(weight => [
      { font, weight, italic: false },
      ...(FLYER_FONTS[font].italic ? [{ font, weight, italic: true }] : []),
    ]),
  );
}

/** @font-face rules for the editor. `font-display: block` keeps layouts from being measured with a fallback font. */
export function fontFaceCss(): string {
  return allFaces()
    .map(
      face =>
        `@font-face{font-family:"${FLYER_FONTS[face.font].css}";src:url("${faceUrl(face)}") format("truetype");font-weight:${face.weight};font-style:${face.italic ? "italic" : "normal"};font-display:block}`,
    )
    .join("\n");
}

/** Family of the preview file: only the letters of the font's name, a kilobyte or two. */
export const previewFamily = (font: FlyerFontId) => `FS Preview ${font}`;
export const previewUrl = (font: FlyerFontId) => `${FLYER_FONT_BASE}/preview/${font}.woff2`;
/** Weight of the preview file (the regular weight, or the lightest offered). */
export const previewWeight = (font: FlyerFontId) =>
  FLYER_FONTS[font].weights.includes(400) ? 400 : FLYER_FONTS[font].weights[0];
export function previewFontCss(): string {
  return FLYER_FONT_IDS.map(
    font =>
      `@font-face{font-family:"${previewFamily(font)}";src:url("${previewUrl(font)}") format("woff2");font-weight:${previewWeight(font)};font-style:normal;font-display:swap}`,
  ).join("\n");
}
/** CSS family of a font's name in the picker. The full face is left out on purpose: as a fallback it would load. */
export const previewCss = (font: FlyerFontId) => `"${previewFamily(font)}", ${FLYER_FONTS[font].fallback}`;

/** Maps a CSS font-family value back to a font id (used when the browser copies inline styles while editing). */
export function fontFromCss(value: string): FlyerFontId | undefined {
  const first = value
    .split(",")[0]
    ?.trim()
    .replace(/^["']|["']$/g, "");
  return FLYER_FONT_IDS.find(id => FLYER_FONTS[id].css === first);
}

/** Fonts used by the text boxes of a document, in the order they first appear. */
export function fontsInUse(panels: readonly { elements: readonly object[] }[]): FlyerFontId[] {
  const used = new Set<FlyerFontId>();
  for (const panel of panels)
    for (const element of panel.elements as {
      type?: string;
      style?: { font?: FlyerFontId };
      paragraphs?: { runs: { font?: FlyerFontId }[] }[];
    }[]) {
      if (element.type !== "text") continue;
      if (element.style?.font) used.add(element.style.font);
      for (const paragraph of element.paragraphs ?? [])
        for (const run of paragraph.runs) if (run.font) used.add(run.font);
    }
  return [...used].filter(id => id in FLYER_FONTS);
}

/** English search words per style, so the picker finds "condensed" or "handwriting" in an English CMS, too. */
const CATEGORY_TERMS: Record<FontCategory, string> = {
  sans: "sans serif",
  serif: "serif antiqua",
  display: "display poster headline",
  condensed: "condensed narrow",
  script: "script handwriting",
  mono: "monospace mono",
};
const fold = (value: string) =>
  value
    .toLocaleLowerCase("de-DE")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
/** How well a font matches the search words: 0 is its exact name, 4 a match in its note, group or style; null none. */
function matchScore(id: FlyerFontId, query: string, words: string[]): number | null {
  const font = FLYER_FONTS[id];
  const label = fold(font.label);
  const labelWords = label.split(" ");
  if (label === query || label.replace(/ /g, "") === query.replace(/ /g, "")) return 0;
  if (label.startsWith(query)) return 1;
  if (words.every(word => labelWords.some(part => part.startsWith(word)))) return 2;
  if (words.every(word => label.includes(word) || label.replace(/ /g, "").includes(word))) return 3;
  const haystack = fold(
    [
      font.label,
      font.note,
      font.group,
      FONT_CATEGORIES.find(entry => entry.id === font.category)!.label,
      CATEGORY_TERMS[font.category],
    ].join(" "),
  );
  const compact = haystack.replace(/ /g, "");
  return words.every(word => haystack.includes(word) || compact.includes(word)) ? 4 : null;
}
/**
 * Fonts matching a search and a style filter. Without a search in picker order; with one, best matches first (the
 * name itself, then names starting with the words, then notes and styles such as "serif", "schmal" or "hand").
 */
export function searchFonts(query: string, category: FontCategory | null = null): FlyerFontId[] {
  const folded = fold(query);
  const words = folded.split(" ").filter(Boolean);
  const candidates = FLYER_FONT_IDS.filter(id => !category || FLYER_FONTS[id].category === category);
  if (!words.length) return candidates;
  return candidates
    .map((id, index) => ({ id, index, score: matchScore(id, folded, words) }))
    .filter((entry): entry is { id: FlyerFontId; index: number; score: number } => entry.score !== null)
    .sort((a, b) => a.score - b.score || a.index - b.index)
    .map(entry => entry.id);
}
