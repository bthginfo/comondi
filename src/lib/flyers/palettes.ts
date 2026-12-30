// Farbpaletten und Schriftpaare wie in Canva: eine Palette (oder Marke) auf ein ganzes Design anwenden,
// Farben eines Designs sammeln, Schriften für Überschriften und Fließtext tauschen.
// Wird vom Editor (Dialog „Stil“), vom Farbwähler und von der Kommandozeile (npm run studio -- paletten) benutzt.

import { FLYER_FONT_IDS, type FlyerFontId } from "./fonts";
import type { FlyerDocument, FlyerElement } from "./schema";

export interface Palette {
  id: string;
  name: string;
  group: PaletteGroup;
  /** Fünf Farben, frei sortiert. Beim Anwenden wird nach Helligkeit zugeordnet. */
  colors: string[];
}
export type PaletteGroup =
  "Eigene" | "Klassisch" | "Frisch" | "Warm" | "Natur" | "Pastell" | "Kräftig" | "Edel" | "Dunkel";
/** "Eigene" = Paletten aus bausteine/paletten (siehe bausteine.ts); sie stehen immer zuerst. */
export const PALETTE_GROUPS: PaletteGroup[] = [
  "Eigene",
  "Klassisch",
  "Frisch",
  "Warm",
  "Natur",
  "Pastell",
  "Kräftig",
  "Edel",
  "Dunkel",
];

/** Gruppen, die in `list` vorkommen, in fester Reihenfolge. */
export const paletteGroupsOf = (list: Palette[]) =>
  PALETTE_GROUPS.filter(group => list.some(entry => entry.group === group));

const p = (id: string, name: string, group: PaletteGroup, colors: string): Palette => ({
  id,
  name,
  group,
  colors: colors.split(" "),
});

export const PALETTES: Palette[] = [
  // Klassisch
  p("marine", "Marine", "Klassisch", "#1f3a5f #f2a541 #faf8f4 #5e718c #0e1a2b"),
  p("buero", "Büro", "Klassisch", "#1e293b #3b82f6 #f8fafc #94a3b8 #0f172a"),
  p("schwarz-weiss", "Schwarz-Weiß", "Klassisch", "#111111 #e11d48 #ffffff #6b7280 #f3f4f6"),
  p("graphit", "Graphit", "Klassisch", "#27272a #facc15 #fafafa #71717a #e4e4e7"),
  p("zeitung", "Zeitung", "Klassisch", "#1c1917 #b91c1c #fafaf9 #78716c #e7e5e4"),
  p("bank", "Vertrauen", "Klassisch", "#0b3d91 #00a3e0 #f4f7fb #5b7db1 #0a1f44"),
  // Frisch
  p("ozean", "Ozean", "Frisch", "#03045e #0077b6 #00b4d8 #90e0ef #caf0f8"),
  p("minze", "Minze", "Frisch", "#064e3b #10b981 #ecfdf5 #6ee7b7 #022c22"),
  p("zitrone", "Zitrone", "Frisch", "#1a2e05 #a3e635 #fefce8 #facc15 #365314"),
  p("lagune", "Lagune", "Frisch", "#134e4a #14b8a6 #f0fdfa #fb7185 #042f2e"),
  p("himmel", "Himmel", "Frisch", "#0c4a6e #38bdf8 #f0f9ff #fbbf24 #082f49"),
  p("sommer", "Sommer", "Frisch", "#264653 #2a9d8f #e9c46a #f4a261 #e76f51"),
  // Warm
  p("sonnenuntergang", "Sonnenuntergang", "Warm", "#3d1c52 #e85d75 #ffb26b #ffd8a8 #fff4e6"),
  p("terrakotta", "Terrakotta", "Warm", "#5c2a1d #c8553d #f6efe6 #e8a87c #2b1510"),
  p("herbst", "Herbst", "Warm", "#3f2305 #d97706 #fef3c7 #b45309 #78350f"),
  p("gewuerz", "Gewürz", "Warm", "#4a1d1f #e07a5f #f4f1de #f2cc8f #81b29a"),
  p("kaffee", "Kaffee", "Warm", "#3e2723 #a1887f #efebe9 #d7ccc8 #6d4c41"),
  p("pfirsich", "Pfirsich", "Warm", "#5f3b2e #ff8c69 #fff1eb #ffc4ad #8b4a35"),
  // Natur
  p("wald", "Wald", "Natur", "#1b3a2d #5a8f5c #f3f1e7 #c9b87a #0f2118"),
  p("salbei", "Salbei", "Natur", "#2f3e34 #8a9a5b #f5f3ec #c5c9a4 #4f6152"),
  p("olive", "Olive", "Natur", "#3b3a1e #a3a04b #faf7ea #d8c99b #59572b"),
  p("erde", "Erde", "Natur", "#3d2b1f #8b5e3c #f3ebdd #c9a27e #5c4033"),
  p("meer-sand", "Meer & Sand", "Natur", "#1d3557 #457b9d #f1faee #a8dadc #e9c46a"),
  p("lavendelfeld", "Lavendelfeld", "Natur", "#2e2445 #7c6bb0 #f4f1fa #b8a9d9 #8fae6b"),
  // Pastell
  p("bonbon", "Bonbon", "Pastell", "#5b4b8a #f9a8d4 #fdf2f8 #a5b4fc #fde68a"),
  p("puder", "Puder", "Pastell", "#4a3f4f #e8b4b8 #fbf5f3 #eed6d3 #a49393"),
  p("eis", "Eiscreme", "Pastell", "#3d405b #f2cc8f #fdf6ec #b8e0d2 #eac4d5"),
  p("fruehling", "Frühling", "Pastell", "#2d4a3e #b5e48c #f7fff0 #ffd6e0 #99d98c"),
  p("wolke", "Wolke", "Pastell", "#334155 #c7d2fe #f8fafc #fbcfe8 #bae6fd"),
  p("salbei-rosa", "Salbei & Rosa", "Pastell", "#3f4a3c #d8a7a7 #f8f4ef #b7c4a5 #6b7a62"),
  // Kräftig
  p("neon", "Neon", "Kräftig", "#0f0f1a #ff2e93 #f5f5ff #00e5ff #ffe600"),
  p("pop", "Pop-Art", "Kräftig", "#1d1d1b #ff4f00 #fff8e7 #0066ff #ffcc00"),
  p("feuer", "Feuer", "Kräftig", "#2b0a0a #ef4444 #fff7ed #f97316 #facc15"),
  p("electric", "Elektrisch", "Kräftig", "#120f3c #6d28d9 #f5f3ff #22d3ee #f472b6"),
  p("tropisch", "Tropisch", "Kräftig", "#073b4c #06d6a0 #fffcf2 #ffd166 #ef476f"),
  p("sport", "Sport", "Kräftig", "#0a0a0a #d4ff00 #f5f5f5 #ff3b30 #1f1f1f"),
  // Edel
  p("gold", "Schwarz & Gold", "Edel", "#121212 #c9a227 #f7f3e8 #8c7a4b #2a2a2a"),
  p("champagner", "Champagner", "Edel", "#3a3226 #c8b08a #fbf8f2 #e8dcc4 #7a6a52"),
  p("bordeaux", "Bordeaux", "Edel", "#3b0d16 #9e2a3a #f7efe9 #d4a373 #1f070c"),
  p("smaragd", "Smaragd", "Edel", "#0b2e26 #1f7a5c #f3f1ea #c2a878 #061b16"),
  p("marmor", "Marmor", "Edel", "#2b2b2b #9a8f84 #fafaf8 #d9d4cc #575049"),
  p("hochzeit", "Hochzeit", "Edel", "#4a4036 #c9a9a6 #fdfbf8 #e9dcd3 #a89f91"),
  // Dunkel
  p("mitternacht", "Mitternacht", "Dunkel", "#0b1020 #7c9cff #e6e9f5 #2a3558 #ffb86b"),
  p("nachtclub", "Nachtclub", "Dunkel", "#0d0221 #ff3cac #f6f0ff #2b86c5 #784ba0"),
  p("tech", "Tech", "Dunkel", "#0a0f0d #22c55e #e7f5ec #14532d #a3e635"),
  p("kino", "Kino", "Dunkel", "#0f0f0f #e50914 #f5f5f1 #3a3a3a #b3b3b3"),
  p("aubergine", "Aubergine", "Dunkel", "#1e0f24 #b56576 #f6e9ec #6d597a #eaac8b"),
  p("tiefsee", "Tiefsee", "Dunkel", "#011627 #2ec4b6 #fdfffc #20a4f3 #ff3366"),
];

// ---- Schriftpaare ---------------------------------------------------------------------------------------------------

export interface FontPair {
  id: string;
  name: string;
  /** Stimmung in wenigen Worten. */
  mood: string;
  heading: FlyerFontId;
  body: FlyerFontId;
}
const pair = (id: string, name: string, mood: string, heading: string, body: string): FontPair | null =>
  (FLYER_FONT_IDS as readonly string[]).includes(heading) && (FLYER_FONT_IDS as readonly string[]).includes(body)
    ? { id, name, mood, heading: heading as FlyerFontId, body: body as FlyerFontId }
    : null;

/** Bewährte Kombinationen. Paare mit Schriften, die es nicht gibt, fallen weg. */
export const FONT_PAIRS: FontPair[] = [
  pair("modern", "Modern", "klar, zeitgemäß", "manrope", "dm-sans"),
  pair("startup", "Startup", "frisch, digital", "space-grotesk", "inter"),
  pair("freundlich", "Freundlich", "rund, nahbar", "outfit", "nunito"),
  pair("klassisch", "Klassisch", "seriös, ruhig", "playfair-display", "lora"),
  pair("edel", "Edel", "elegant, luxuriös", "cormorant-garamond", "montserrat"),
  pair("magazin", "Magazin", "redaktionell", "dm-serif-display", "dm-sans"),
  pair("buch", "Buch", "literarisch", "eb-garamond", "source-serif"),
  pair("plakat", "Plakat", "laut, kräftig", "bebas-neue", "inter"),
  pair("sport", "Sport", "dynamisch", "anton", "barlow-condensed"),
  pair("retro", "Retro", "nostalgisch", "abril-fatface", "lato"),
  pair("handgemacht", "Handgemacht", "persönlich", "caveat", "work-sans"),
  pair("romantisch", "Romantisch", "verspielt, festlich", "great-vibes", "raleway"),
  pair("tanz", "Schwungvoll", "lebendig", "dancing-script", "poppins"),
  pair("monument", "Monument", "erhaben", "cinzel", "eb-garamond"),
  pair("technik", "Technik", "präzise", "ibm-plex-sans", "ibm-plex-serif"),
  pair("code", "Code", "nerdig", "fira-code", "inter"),
  pair("zeitung", "Zeitung", "nachrichtlich", "libre-baskerville", "open-sans"),
  pair("mode", "Mode", "stilvoll", "bodoni-moda", "montserrat"),
  pair("warm", "Warm", "herzlich", "fraunces", "work-sans"),
  pair("schlicht", "Schlicht", "neutral", "inter", "inter"),
  pair("schmal", "Schmal", "kompakt", "oswald", "open-sans"),
  pair("lesbar", "Gut lesbar", "barrierearm", "atkinson", "atkinson"),
  pair("geometrisch", "Geometrisch", "modern, rund", "poppins", "lato"),
  pair("elegant-modern", "Elegant modern", "ruhig, edel", "raleway", "lora"),
  pair("sale", "Sale", "laut, verkaufsstark", "archivo-black", "rubik"),
  pair("poster-retro", "Poster retro", "70er, warm", "shrikhand", "karla"),
  pair("verspielt", "Verspielt", "fröhlich, rund", "fredoka", "nunito-sans"),
  pair("kinder", "Kinder", "bunt, kindlich", "titan-one", "quicksand"),
  pair("hochzeit", "Hochzeit", "romantisch, fein", "parisienne", "cormorant"),
  pair("einladung", "Einladung", "festlich", "pinyon-script", "playfair"),
  pair("cafe", "Café", "gemütlich", "pacifico", "josefin-sans"),
  pair("bistro", "Bistro", "handgeschrieben", "kaushan-script", "barlow"),
  pair("tech-modern", "Tech modern", "klar, digital", "sora", "inter"),
  pair("agentur", "Agentur", "selbstbewusst", "syne", "figtree"),
  pair("magazin-modern", "Magazin modern", "redaktionell, frisch", "young-serif", "plus-jakarta-sans"),
  pair("editorial", "Editorial", "hochwertig", "gloock", "mulish"),
  pair("fitness", "Fitness", "kraftvoll", "big-shoulders-display", "barlow"),
  pair("event", "Event", "plakativ", "staatliches", "roboto"),
  pair("industrie", "Industrie", "robust", "teko", "source-sans-3"),
  pair("nachhaltig", "Natur", "ruhig, organisch", "fraunces", "cabin"),
  pair("luxus", "Luxus", "exklusiv", "bodoni-moda", "jost"),
  pair("notiz", "Notizzettel", "locker, persönlich", "patrick-hand", "karla"),
  pair("schreibmaschine", "Schreibmaschine", "nostalgisch", "courier-prime", "courier-prime"),
  pair("neon-nacht", "Neon", "Party, Nacht", "monoton", "unbounded"),
  pair("bildung", "Bildung", "gut lesbar", "merriweather", "source-sans-3"),
  pair("handwerk", "Handwerk", "bodenständig", "alfa-slab-one", "pt-sans"),
  pair("minimal", "Minimal", "zurückhaltend", "urbanist", "urbanist"),
].filter((entry): entry is FontPair => entry !== null);

// ---- Farben ---------------------------------------------------------------------------------------------------------

const HEX = /^#[0-9a-f]{6}$/i;
export function luminance(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  const channel = (shift: number) => {
    const c = ((value >> shift) & 255) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(16) + 0.7152 * channel(8) + 0.0722 * channel(0);
}
export function saturation(hex: string): number {
  const value = parseInt(hex.slice(1), 16);
  const r = ((value >> 16) & 255) / 255,
    g = ((value >> 8) & 255) / 255,
    b = (value & 255) / 255;
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b);
  return max === 0 ? 0 : (max - min) / max;
}
/** Kontrastverhältnis nach WCAG (1–21). */
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Ruft `visit` für jede Farbe im Design auf; der Rückgabewert ersetzt die Farbe. */
function mapColors(doc: FlyerDocument, visit: (color: string) => string): FlyerDocument {
  const c = (value: string) => (HEX.test(value) ? visit(value.toLowerCase()) : value);
  const n = (value: string | null) => (value === null ? null : c(value));
  const element = (item: FlyerElement): FlyerElement => {
    switch (item.type) {
      case "text":
        return {
          ...item,
          style: { ...item.style, color: c(item.style.color) },
          paragraphs: item.paragraphs.map(paragraph => ({
            ...paragraph,
            runs: paragraph.runs.map(run => (run.color ? { ...run, color: c(run.color) } : run)),
          })),
        };
      case "shape":
        return { ...item, fill: n(item.fill), stroke: n(item.stroke) };
      case "icon":
        return { ...item, color: c(item.color) };
      case "graphic":
        return { ...item, colors: item.colors.map(c) };
      case "qr":
        return { ...item, color: c(item.color), background: n(item.background) };
      default:
        return item;
    }
  };
  return {
    ...doc,
    panels: doc.panels.map(panel => ({
      ...panel,
      background: { ...panel.background, color: c(panel.background.color) },
      elements: panel.elements.map(element),
    })),
  };
}

/** Alle Farben des Designs, häufigste zuerst. */
export function documentColors(doc: FlyerDocument): string[] {
  const count = new Map<string, number>();
  mapColors(doc, color => {
    count.set(color, (count.get(color) ?? 0) + 1);
    return color;
  });
  return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([color]) => color);
}

const isNeutralExtreme = (hex: string) => hex === "#ffffff" || hex === "#000000";

/** Bunt genug, um als Akzent zu gelten (nicht fast grau, nicht fast schwarz oder weiß). */
const isColorful = (hex: string) => saturation(hex) > 0.28 && luminance(hex) > 0.03 && luminance(hex) < 0.88;

/**
 * Wendet eine Palette auf das ganze Design an – wie „Stile“ in Canva:
 * - ruhige Farben des Designs (Hintergründe, Text, Grautöne) bekommen die ruhigen Palettenfarben, nach Helligkeit
 *   sortiert, damit hell/dunkel erhalten bleibt;
 * - bunte Farben des Designs (Akzente, Formen) bekommen die bunten Palettenfarben, häufigste zuerst;
 * - `shift` („Mischen“) verteilt die Akzente anders und tauscht bei ungeraden Werten hell und dunkel;
 * - zum Schluss wird jeder Text geprüft: Ist er auf seinem Hintergrund schlecht lesbar, bekommt er die
 *   Palettenfarbe mit dem besten Kontrast.
 * Reines Weiß und Schwarz bleiben auf Wunsch unverändert.
 */
export function applyPalette(
  doc: FlyerDocument,
  colors: string[],
  options: { keepBlackWhite?: boolean; shift?: number } = {},
): FlyerDocument {
  const keep = options.keepBlackWhite ?? true;
  const shift = Math.max(0, Math.floor(options.shift ?? 0));
  const target = [...new Set(colors.filter(color => HEX.test(color)).map(color => color.toLowerCase()))].sort(
    (a, b) => luminance(a) - luminance(b),
  );
  if (!target.length) return doc;
  const byLuminance = (list: string[]) => [...list].sort((a, b) => luminance(a) - luminance(b));
  // Ruhige Zielfarben: dunkelste und hellste immer, dazu alle wenig bunten.
  const dark = target[0];
  const light = target[target.length - 1];
  let calm = byLuminance([...new Set([dark, light, ...target.filter(color => !isColorful(color))])]);
  let vivid = target.filter(color => color !== dark && color !== light && isColorful(color));
  if (!vivid.length) vivid = target.filter(color => color !== dark && color !== light);
  if (!vivid.length) vivid = [shift % 2 ? light : dark];
  vivid.sort((a, b) => saturation(b) - saturation(a));
  if (shift % 2 === 1) calm = calm.reverse();

  const all = documentColors(doc).filter(color => !(keep && isNeutralExtreme(color)));
  const sourceVivid = all.filter(isColorful); // häufigste zuerst
  const sourceCalm = byLuminance(all.filter(color => !isColorful(color)));
  const map = new Map<string, string>();
  sourceCalm.forEach((color, index) => {
    const position = sourceCalm.length === 1 ? (luminance(color) < 0.4 ? 0 : 1) : index / (sourceCalm.length - 1);
    map.set(color, calm[Math.round(position * (calm.length - 1))]);
  });
  const turn = Math.floor(shift / 2) + (shift % 2);
  sourceVivid.forEach((color, index) => map.set(color, vivid[(index + turn) % vivid.length]));
  return ensureReadable(
    mapColors(doc, color => map.get(color) ?? color),
    keep ? [...target, "#ffffff", "#000000"] : target,
  );
}

/** Hintergrundfarbe unter einem Element: oberste gefüllte Fläche darunter, sonst der Seitenhintergrund. */
function backdrop(panel: FlyerDocument["panels"][number], index: number): string {
  const item = panel.elements[index];
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  for (let below = index - 1; below >= 0; below--) {
    const other = panel.elements[below];
    if (other.hidden || other.opacity < 0.6) continue;
    const inside = cx >= other.x && cx <= other.x + other.w && cy >= other.y && cy <= other.y + other.h;
    if (!inside) continue;
    if (other.type === "shape" && other.fill && HEX.test(other.fill) && other.rotation === 0) return other.fill;
    if (other.type === "image") return "";
  }
  return panel.background.image ? "" : panel.background.color;
}

/** Macht Text mit zu wenig Kontrast lesbar (Kontrast mindestens 3:1, sonst beste Farbe aus der Palette). */
function ensureReadable(doc: FlyerDocument, choices: string[]): FlyerDocument {
  const best = (background: string) =>
    [...choices].sort((a, b) => contrast(b, background) - contrast(a, background))[0];
  return {
    ...doc,
    panels: doc.panels.map(panel => ({
      ...panel,
      elements: panel.elements.map((element, index) => {
        if (element.type !== "text") return element;
        const background = backdrop(panel, index);
        if (!HEX.test(background)) return element;
        const fix = (color: string) => (HEX.test(color) && contrast(color, background) < 3 ? best(background) : color);
        return {
          ...element,
          style: { ...element.style, color: fix(element.style.color) },
          paragraphs: element.paragraphs.map(paragraph => ({
            ...paragraph,
            runs: paragraph.runs.map(run => (run.color ? { ...run, color: fix(run.color) } : run)),
          })),
        };
      }),
    })),
  };
}

/** Rollen einer Palette für die Marke: dunkle Hauptfarbe, kräftiger Akzent, heller Hintergrund. */
export function paletteRoles(colors: string[]): {
  primary: string;
  accent: string;
  background: string;
  extra: string[];
} {
  const sorted = [...colors].sort((a, b) => luminance(a) - luminance(b));
  const background = sorted[sorted.length - 1];
  const primary = sorted[0];
  const rest = sorted.slice(1, -1);
  const accent = [...rest].sort((a, b) => saturation(b) - saturation(a))[0] ?? primary;
  return { primary, accent, background, extra: rest.filter(color => color !== accent) };
}

// ---- Schriften ------------------------------------------------------------------------------------------------------

/**
 * Tauscht die Schriften: große Texte (Überschriften) bekommen `heading`, alle anderen `body`.
 * Als Überschrift zählt, was mindestens 1,4-mal so groß ist wie die häufigste Textgröße.
 */
export function applyFontPair(doc: FlyerDocument, heading: FlyerFontId, body: FlyerFontId): FlyerDocument {
  const sizes = doc.panels.flatMap(panel =>
    panel.elements.filter(element => element.type === "text").map(element => element.style.size),
  );
  if (!sizes.length) return doc;
  const frequency = new Map<number, number>();
  sizes.forEach(size => frequency.set(size, (frequency.get(size) ?? 0) + 1));
  const common = [...frequency.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0][0];
  const threshold = Math.max(common * 1.4, Math.min(...sizes) + 0.01);
  return {
    ...doc,
    panels: doc.panels.map(panel => ({
      ...panel,
      elements: panel.elements.map(element => {
        if (element.type !== "text") return element;
        const font = element.style.size >= threshold ? heading : body;
        return {
          ...element,
          style: { ...element.style, font },
          paragraphs: element.paragraphs.map(paragraph => ({
            ...paragraph,
            runs: paragraph.runs.map(run => (run.font ? { ...run, font } : run)),
          })),
        };
      }),
    })),
  };
}

/** Schriften, die im Design vorkommen. */
export function documentFonts(doc: FlyerDocument): FlyerFontId[] {
  const fonts = new Set<FlyerFontId>();
  for (const panel of doc.panels)
    for (const element of panel.elements)
      if (element.type === "text") {
        fonts.add(element.style.font);
        element.paragraphs.forEach(paragraph => paragraph.runs.forEach(run => run.font && fonts.add(run.font)));
      }
  return [...fonts];
}
