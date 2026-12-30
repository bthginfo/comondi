// The pictures of the CMS that show the real website (page list, section list, library, designs, review) are neither
// screenshots nor live pages. A page is rendered once, out of sight; what remains is a plain copy of its elements
// without scripts, players, editing tools and addresses. Every picture is a cut of such a copy, so twelve pages cost
// twelve quiet pieces of markup and no running code. This file holds the copies, the order of work and the cuts.
// site-miniature.tsx shows them, site-miniature-source.tsx renders the page.
import { IMAGE_OPTIMIZER, optimizableImage } from "@/lib/responsive-image";
import { comondiMotion } from "@/lib/comondi-motion";
import { createSection } from "@/lib/section-library";
import { defaultPalettes } from "@/lib/theme";
import type { DesignVariant, PageContent, SiteConfig, WebsiteContent } from "@/lib/types";

/* ---------- What a picture depends on ----------------------------------------------------------------------------- */

const signatures = new WeakMap<object, string>();
/** Short fingerprint of a part of the content. Unchanged objects are read once; a saved copy with equal data matches. */
export function contentSignature(value: object | undefined): string {
  if (!value) return "-";
  const known = signatures.get(value);
  if (known) return known;
  const text = JSON.stringify(value);
  let high = 0xdeadbeef,
    low = 0x41c6ce57;
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index);
    high = Math.imul(high ^ code, 2654435761);
    low = Math.imul(low ^ code, 1597334677);
  }
  high = Math.imul(high ^ (high >>> 16), 2246822507) ^ Math.imul(low ^ (low >>> 13), 3266489909);
  low = Math.imul(low ^ (low >>> 16), 2246822507) ^ Math.imul(high ^ (high >>> 13), 3266489909);
  const signature = (4294967296 * (2097151 & low) + (high >>> 0)).toString(36) + text.length.toString(36);
  signatures.set(value, signature);
  return signature;
}

export type TreeRequest = {
  content: WebsiteContent;
  page: PageContent;
  variant: DesignVariant;
  /** Demo workspaces show local pictures only (SiteInteractionContext). */
  isolated?: boolean;
  /** Built without colours and typefaces of its own; the picture puts them on (MiniatureLook). */
  plain?: boolean;
};
export function treeKey({ content, page, variant, isolated, plain }: TreeRequest) {
  const blog = page.sections.some(section => section.type.startsWith("blog-"));
  const people = page.sections.some(section => section.type === "face-row");
  return [
    variant,
    plain ? "plain" : "",
    isolated ? "local" : "",
    contentSignature(page),
    contentSignature(content.config),
    blog ? contentSignature(content.posts) : "",
    people ? contentSignature(content.pages) : "",
  ].join("|");
}

/* ---------- Finished copies ---------------------------------------------------------------------------------------- */

class Recent<Value> {
  private entries = new Map<string, Value>();
  constructor(
    private limit: number,
    private dropped?: (value: Value) => void,
  ) {}
  get(key: string) {
    const value = this.entries.get(key);
    if (value !== undefined) {
      this.entries.delete(key);
      this.entries.set(key, value);
    }
    return value;
  }
  set(key: string, value: Value) {
    this.entries.delete(key);
    this.entries.set(key, value);
    for (const [oldest, old] of this.entries) {
      if (this.entries.size <= this.limit) break;
      this.entries.delete(oldest);
      this.dropped?.(old);
    }
  }
  take(key: string) {
    const value = this.entries.get(key);
    this.entries.delete(key);
    return value;
  }
}

const trees = new Recent<HTMLElement>(72);
/** Pictures that left the screen, with their images already decoded: going back to a view shows them at once. */
const parked = new Recent<HTMLElement>(48);
const claims = new Map<string, symbol>();
const listeners = new Map<string, Set<() => void>>();
/** Pages that could not be rendered: they are not tried again until their content changes. */
const broken = new Set<string>();

export const finishedTree = (key: string) => trees.get(key);
export const isBrokenTree = (key: string) => broken.has(key);
export function onTree(key: string, notify: () => void) {
  const set = listeners.get(key) ?? new Set();
  set.add(notify);
  listeners.set(key, set);
  return () => {
    set.delete(notify);
    if (!set.size) listeners.delete(key);
  };
}
const announce = (key: string) => {
  for (const notify of [...(listeners.get(key) ?? [])]) notify();
};
export function storeTree(key: string, tree: HTMLElement) {
  trees.set(key, tree);
  announce(key);
}
export function breakTree(key: string) {
  broken.add(key);
  announce(key);
}
export const parkPicture = (key: string, picture: HTMLElement) => parked.set(key, picture);
export const parkedPicture = (key: string) => parked.take(key);

/* ---------- Order of work: at most four pages are being rendered, the rest waits for a quiet moment --------------- */

type Job = { start: () => void; eager: boolean; stopped?: boolean; running?: boolean };
export const parallelBuilds = 4;
const waiting: Job[] = [];
let running = 0;
let scheduled = false;

function whenQuiet(run: () => void) {
  // iPhones have no requestIdleCallback; a short pause between two pages keeps scrolling smooth there as well.
  if (typeof window.requestIdleCallback === "function") window.requestIdleCallback(run, { timeout: 400 });
  else window.setTimeout(run, 32);
}
function pump() {
  if (scheduled || running >= parallelBuilds || !waiting.length) return;
  const run = () => {
    scheduled = false;
    if (running >= parallelBuilds) return;
    const next = waiting.findIndex(job => job.eager);
    const [job] = waiting.splice(Math.max(0, next), 1);
    if (!job) return;
    if (!job.stopped) {
      job.running = true;
      running++;
      job.start();
    }
    pump();
  };
  scheduled = true;
  if (waiting.some(job => job.eager)) queueMicrotask(run);
  else whenQuiet(run);
}

/**
 * Asks to render the page behind a key. Only one picture renders it; the others wait for the result. The returned
 * function ends the work: after the copy is stored, or when the picture disappears before that (another waiting
 * picture then takes over).
 */
export function claimTree(key: string, start: () => void, eager = false): (() => void) | null {
  if (claims.has(key) || broken.has(key)) return null;
  const claim = Symbol(key);
  claims.set(key, claim);
  const job: Job = { start, eager };
  waiting.push(job);
  pump();
  return () => {
    if (job.stopped) return;
    job.stopped = true;
    if (job.running) running--;
    else waiting.splice(waiting.indexOf(job) >>> 0, 1);
    if (claims.get(key) === claim) claims.delete(key);
    if (!trees.get(key) && !broken.has(key)) announce(key);
    pump();
  };
}

/* ---------- From the rendered page to a plain copy ----------------------------------------------------------------- */

const tools =
  ".ws-section-select, .ws-image-edit-button, .ws-image-dialog, .cms-canvas-link, .ws-gallery-open-image, [data-ws-thumbs], script, noscript, template, canvas, audio, object, embed, source, track";
const attributes = [
  "contenteditable",
  "spellcheck",
  "tabindex",
  "role",
  "for",
  "autofocus",
  "autoplay",
  "loop",
  "controls",
  "fetchpriority",
  "popover",
  "popovertarget",
  "data-help",
];

/** Copies a rendered page and leaves out everything that runs, plays, loads by itself or belongs to the editor. */
export function freezePage(rendered: HTMLElement): HTMLElement {
  const copy = rendered.cloneNode(true) as HTMLElement;
  // An empty field shows its hint on the canvas only; a link without a text goes with it.
  for (const empty of copy.querySelectorAll("[data-placeholder]"))
    (empty.closest("[data-content-link]") ?? empty).remove();
  for (const image of copy.querySelectorAll(".ws-image:has(> .ws-image-empty)")) image.remove();
  for (const element of copy.querySelectorAll(tools)) element.remove();
  for (const frame of copy.querySelectorAll("iframe")) {
    const surface = copy.ownerDocument.createElement("div");
    surface.className = frame.className;
    surface.style.cssText = frame.style.cssText;
    frame.replaceWith(surface);
  }
  for (const video of copy.querySelectorAll("video")) {
    // The still picture of a film stays; without one the space behind it shows.
    video.removeAttribute("src");
    video.preload = "none";
  }
  for (const element of [copy, ...copy.querySelectorAll<HTMLElement>("*")]) {
    for (const name of attributes) element.removeAttribute(name);
    for (const { name } of [...element.attributes])
      if (name.startsWith("aria-") || name.startsWith("data-canvas-") || name.startsWith("data-cms-source"))
        element.removeAttribute(name);
    if (element.id && !element.closest("svg")) element.removeAttribute("id");
  }
  for (const image of copy.querySelectorAll("img")) image.decoding = "async";
  return copy;
}

/* ---------- The same page in another look -------------------------------------------------------------------------- */

/**
 * Colours, typefaces, corners and spacing stand on the outermost elements of the website; everything inside follows
 * them. A picture that tries looks on (design area) is built once and only changes these.
 */
export type MiniatureLook = { root: Record<string, string>; inner: Record<string, string>; version?: string };
const lookAttribute = (name: string) => name === "style" || name.startsWith("data-ws-");

export function readLook(site: HTMLElement): MiniatureLook {
  const root: Record<string, string> = {},
    inner: Record<string, string> = {};
  for (const { name, value } of site.attributes) if (lookAttribute(name)) root[name] = value;
  // Designs 6–8 work out more shades from the palette and keep them one element further in.
  for (const child of site.children) {
    const style = child.getAttribute("style");
    if (style && child.className) inner[child.className] = style;
  }
  return { root, inner, version: versionOf(site) };
}
const versionOf = (site: HTMLElement) => [site.dataset.designVersion, site.dataset.siteAesthetic].join(":");

const emptyPage: PageContent = {
  id: "look",
  slug: "",
  title: "",
  locale: "de",
  seo: { title: "", description: "" },
  sections: [],
};
const emptyComondiPage: PageContent = { ...emptyPage, sections: [createSection("comondi-cta")] };
/** The page a look is read from. co:mondi's sections decide the frame of a page, so its pictures need one here. */
export const lookPage = (page: PageContent) =>
  page.sections.some(section => section.type.startsWith("comondi-")) ? emptyComondiPage : emptyPage;

/** Puts a look on a picture. A look of another design does not fit and is left alone. */
export function wearLook(picture: HTMLElement, look: MiniatureLook) {
  if (versionOf(picture) !== look.version) return;
  for (const { name } of [...picture.attributes])
    if (lookAttribute(name) && !(name in look.root)) picture.removeAttribute(name);
  for (const [name, value] of Object.entries(look.root))
    if (picture.getAttribute(name) !== value) picture.setAttribute(name, value);
  for (const child of picture.children) {
    const style = look.inner[child.className];
    if (style !== undefined && child.getAttribute("style") !== style) child.setAttribute("style", style);
  }
}

/** The settings without what a look puts on, so every look of a page shares one copy. */
export function plainConfig(config: SiteConfig, variant: DesignVariant): SiteConfig {
  // The windows of design 6 mix their own shades from the palette, each on its own section.
  const colours = variant === 6 ? {} : { ...plainColours, palettes: undefined };
  // co:mondi's design and its sky change the page itself, the strength of the light is a look like a colour.
  const { design, background } = config.comondiMotion ?? {};
  return {
    ...config,
    comondiMotion: config.comondiMotion && comondiMotion({ design, background }),
    theme: {
      ...config.theme,
      ...colours,
      brandColor: undefined,
      paletteStyle: undefined,
      radius: 10,
      font: "manrope",
      headingFont: undefined,
      bodyFont: undefined,
      typeScale: undefined,
      buttonShape: undefined,
      corners: undefined,
      density: undefined,
      imageStyle: undefined,
    },
  };
}
const { primary, accent, background } = defaultPalettes[1];
const plainColours = { primary, accent, background };

/* ---------- Pictures in the size they are shown ------------------------------------------------------------------- */

const imageWidths = [640, 828, 1200, 1920] as const;
export const imageWidthFor = (pixels: number) => imageWidths.find(width => width >= pixels) ?? 1920;

/**
 * The page with addresses of small versions for its photos, so a list of pages does not load every original. They are
 * the versions the public website asks for as well. Only the markup of the picture uses them, never the content.
 */
export function withSmallImages<Value>(value: Value): Value {
  if (Array.isArray(value)) {
    let changed = false;
    const next = value.map(entry => {
      const result = withSmallImages(entry);
      if (result !== entry) changed = true;
      return result;
    });
    return changed ? (next as Value) : value;
  }
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  if (typeof record.src === "string" && typeof record.position === "string") {
    if (!optimizableImage(record.src)) return value;
    const { srcSet: _srcSet, sizes: _sizes, ...image } = record;
    return { ...image, src: `${IMAGE_OPTIMIZER}${encodeURIComponent(record.src)}&w=640&q=75` } as Value;
  }
  let copy: Record<string, unknown> | undefined;
  for (const [key, child] of Object.entries(record)) {
    const result = withSmallImages(child);
    if (result !== child) (copy ??= { ...record })[key] = result;
  }
  return (copy as Value) ?? value;
}

/* ---------- Cuts --------------------------------------------------------------------------------------------------- */

export type Cut = {
  /** These sections only, without header and footer. */
  sections?: readonly string[];
  /** The first sections below the header; without a value the whole page with its footer. */
  first?: number;
  imageWidth: number;
};
export const cutKey = (tree: string, cut: Cut) =>
  [tree, cut.sections?.join(",") ?? "", cut.first ?? "", cut.imageWidth].join("#");

let copies = 0;

export function cutTree(tree: HTMLElement, { sections, first, imageWidth }: Cut): HTMLElement {
  const copy = tree.cloneNode(true) as HTMLElement;
  const all = [...copy.querySelectorAll<HTMLElement>("[data-section-id]")];
  if (sections) {
    const wanted = new Set(all.filter(section => sections.includes(section.dataset.sectionId!)));
    // "header" and "footer" stand for those of the website.
    for (const frame of copy.querySelectorAll<HTMLElement>("header, footer"))
      if (sections.includes(frame.localName) && !frame.closest("[data-section-id]")) wanted.add(frame);
    const keep = (element: Element) => {
      for (const child of [...element.children]) {
        if (wanted.has(child as HTMLElement) || child.localName === "style") continue;
        if ([...wanted].some(section => child.contains(section))) keep(child);
        else child.remove();
      }
    };
    keep(copy);
  } else if (first !== undefined && all.length > first) {
    for (const section of all.slice(first)) if (!all[first - 1].contains(section)) section.remove();
    for (const footer of copy.querySelectorAll("footer")) if (!footer.closest("[data-section-id]")) footer.remove();
  }
  if (imageWidth !== 640)
    for (const image of copy.querySelectorAll("img"))
      if (image.getAttribute("src")?.startsWith(IMAGE_OPTIMIZER))
        image.setAttribute("src", image.getAttribute("src")!.replace("&w=640&", `&w=${imageWidth}&`));
  // Colour runs and masks inside drawings are found by their id; every copy needs its own.
  const drawings = [...copy.querySelectorAll("svg")].filter(drawing => drawing.querySelector("[id]"));
  for (const drawing of drawings) {
    const suffix = `-m${++copies}`;
    const names = [...drawing.querySelectorAll("[id]")].map(element => element.id);
    for (const element of [drawing, ...drawing.querySelectorAll("*")])
      for (const { name, value } of [...element.attributes]) {
        const own = names.find(id =>
          name === "id" ? value === id : value === `#${id}` || value.includes(`url(#${id})`),
        );
        if (own) element.setAttribute(name, value.replaceAll(own, own + suffix));
      }
  }
  return copy;
}
