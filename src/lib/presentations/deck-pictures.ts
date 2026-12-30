import "server-only";
import { createHash } from "node:crypto";
import sharp, { type Sharp } from "sharp";
import type { SiteConfig } from "../types";
import { motifImage } from "../motif/images.mjs";
import { parseDeck, serializeDeck, type DeckSlide } from "../presentation-studio/deck-format.mjs";
import { mediaBytes } from "./media";
import { defaultLook, type DeckLook } from "./looks";

// The pictures a new presentation starts with in the design "Leinwand" (`design: canvas`, kit/engine/38-design-canvas.js) on the
// light stage, with one motif on the title and another one on the closing slide, each for the dark and the light stage.
// The pictures come from the picture set of the website (`npm run motifs`) and are kept with the presentation: they can be
// exchanged there, and a new picture set changes no existing presentation.

const SIZE = { width: 1920, height: 1080 };
type Theme = Pick<SiteConfig, "theme">;

/**
 * Where they come from, best first: which motifs a website has depends on its sections. next.config.ts puts exactly these
 * files into the functions that create presentations.
 */
export const DECK_SOURCES = {
  light: ["hero-wide"],
  dark: ["stage", "share"],
  closing: ["quarter", "relief", "terrain", "detail-2"],
  band: ["band-1", "band-3", "band-2"],
};

/** The first picture of the set that this website really has. */
async function first(names: string[]): Promise<Buffer | null> {
  for (const name of names) {
    const file = await mediaBytes(motifImage(name).src);
    if (file) return file.bytes;
  }
  return null;
}

const pack = (image: Sharp) => image.webp({ quality: 82, effort: 4, smartSubsample: true }).toBuffer();
/** Landscape: cut to the slide; the motif stands on the right, the calm side for the text on the left. */
const wide = (bytes: Buffer) => pack(sharp(bytes).resize({ ...SIZE, fit: "cover", position: "right" }));
/** Portrait on the main colour: its calm side has exactly this colour, so the slide grows out of the picture. */
const beside = (bytes: Buffer, ground: string) =>
  pack(sharp(bytes).resize({ ...SIZE, fit: "contain", position: "right", background: ground }));
/** A light picture for the dark stage: paper white becomes the main colour. */
const dimmed = async (bytes: Buffer, ground: string) => {
  const { r, g, b } = (await sharp({ create: { width: 1, height: 1, channels: 3, background: ground } }).stats())
    .dominant;
  const picture = await sharp(bytes)
    .resize({ ...SIZE, fit: "cover", position: "right" })
    .removeAlpha()
    .toBuffer();
  const [red, green, blue] = [r, g, b].map(value => Math.max(0.06, value / 225));
  return pack(sharp(picture).linear([red, green, blue], [0, 0, 0]));
};

/** By the names the script of a new presentation uses: `image: asset:motif`, `imagelight: asset:motif-light`. */
export type DeckPictures = Partial<Record<"motif" | "motif-light" | "motif-end" | "motif-end-light", Buffer>>;

/** The last set, by its sources and the main colour: cutting takes a second, a new presentation should not. */
let drawn: { key: string; pictures: DeckPictures } | null = null;

export async function deckPictures(config: Theme): Promise<DeckPictures> {
  const ground = /^#[0-9a-f]{6}$/i.test(config.theme.primary) ? config.theme.primary : "#142b27";
  const [light, dark, closing, band] = await Promise.all([
    first(DECK_SOURCES.light),
    first(DECK_SOURCES.dark),
    first(DECK_SOURCES.closing),
    first(DECK_SOURCES.band),
  ]);
  const hash = createHash("sha256").update(ground);
  for (const source of [light, dark, closing, band]) hash.update("\0").update(source ?? "");
  const key = hash.digest("hex");
  if (drawn?.key === key) return drawn.pictures;
  const [motif, motifLight, end, endLight] = await Promise.all([
    dark && wide(dark),
    light && wide(light),
    band ? beside(band, ground) : closing && dimmed(closing, ground),
    closing && wide(closing),
  ]);
  const pictures: DeckPictures = {
    ...(motif ? { motif } : {}),
    ...(motifLight ? { "motif-light": motifLight } : {}),
    ...(end ? { "motif-end": end } : {}),
    ...(endLight ? { "motif-end-light": endLight } : {}),
  };
  drawn = { key, pictures };
  return pictures;
}

const COVERS = { title: "motif", closing: "motif-end" } as const;
type CoverSlide = DeckSlide & Record<"image" | "imagelight" | "visual" | "items", unknown>;

/**
 * Dresses the script of a new presentation. `fresh`: the script was written for this presentation and names no design,
 * so it gets the look of the website for new presentations (looks.ts); any other script keeps what it says. Title and closing slide receive their
 * motif where they bring no picture, visual or list of their own. `plain` is the same deck without pictures.
 */
export async function dressDeck(script: string, config: Theme, fresh: boolean, look: DeckLook = defaultLook([])) {
  const deck = parseDeck(script);
  if (fresh && !deck.meta.design) {
    deck.meta.design = look.design;
    if (look.design === "poster" && look.palette && !deck.meta.palette) deck.meta.palette = look.palette;
    if (!deck.meta.mode && !deck.slides.some(slide => slide.mode)) deck.meta.mode = look.mode;
  }
  const design = String(deck.meta.design ?? "").trim();
  // "Plakat" draws its covers from the palette, so only "Leinwand" receives motifs.
  const canvas = design === "canvas";
  const covers = canvas ? coverSlides(deck.slides as CoverSlide[]) : [];
  if (!covers.length) {
    const same = canvas || (fresh && design === "poster") ? serializeDeck(deck) : script;
    return { script: same, plain: same, pictures: {} as DeckPictures };
  }
  const ours = await deckPictures(config).catch((): DeckPictures => ({}));
  const pictures: DeckPictures = {};
  for (const { slide, name } of covers) {
    delete slide.image;
    delete slide.imagelight;
    const bytes = ours[name];
    const light = ours[`${name}-light`];
    if (!bytes) continue;
    slide.image = `asset:${name}`;
    pictures[name] = bytes;
    if (!light) continue;
    slide.imagelight = `asset:${name}-light`;
    pictures[`${name}-light`] = light;
  }
  const dressed = serializeDeck(deck);
  for (const { slide } of covers) {
    delete slide.image;
    delete slide.imagelight;
  }
  return { script: dressed, plain: serializeDeck(deck), pictures };
}

/** The first title and the last closing slide, unless they show something of their own. */
function coverSlides(slides: CoverSlide[]) {
  const title = slides.find(slide => slide.layout === "title");
  const closing = slides.findLast(slide => slide.layout === "closing");
  return [title, closing].flatMap(slide => {
    if (!slide) return [];
    const name = COVERS[slide.layout as keyof typeof COVERS];
    const own = slide.image && !String(slide.image).startsWith(`asset:${name}`);
    const list = slide.layout === "title" && Array.isArray(slide.items) && slide.items.length > 0;
    return own || slide.visual || list ? [] : [{ slide, name }];
  });
}
