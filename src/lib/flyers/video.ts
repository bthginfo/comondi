// Videomodus: Aus einem Social- oder Bildschirm-Design wird ein Video (Reel, TikTok, Story, Short …).
// Seiten sind Szenen, Elemente bekommen Animationen, Bilder können Videoclips sein, dazu Musik und Untertitel.
// Alle Zeiten in SEKUNDEN. Diese Datei ist rein rechnerisch (kein Browser nötig): Editor-Vorschau, Export und
// Kommandozeile nutzen dieselben Formeln – deshalb sieht die Vorschau genauso aus wie das fertige Video.

import { z } from "zod";
import { FLYER_MEDIA_SOURCE } from "./media-source";

// ---- Auswahl ------------------------------------------------------------------------------------------------------
export const ENTER_ANIMATIONS = [
  "none",
  "fade",
  "rise",
  "drop",
  "slide-left",
  "slide-right",
  "zoom",
  "pop",
  "wipe",
  "blur",
] as const;
export const EXIT_ANIMATIONS = [
  "none",
  "fade",
  "sink",
  "lift",
  "slide-left",
  "slide-right",
  "zoom-out",
  "wipe",
  "blur",
] as const;
export const LOOP_ANIMATIONS = ["none", "float", "pulse", "wiggle", "spin"] as const;
export const CAMERA_MOVES = ["none", "zoom-in", "zoom-out", "pan-left", "pan-right", "pan-up", "pan-down"] as const;
export const TRANSITIONS = ["none", "fade", "slide-left", "slide-right", "slide-up", "zoom", "wipe", "blur"] as const;
export const CAPTION_STYLES = ["klar", "box", "karaoke", "kino", "wort"] as const;
export const VIDEO_FPS = [24, 25, 30, 60] as const;

export type EnterAnimation = (typeof ENTER_ANIMATIONS)[number];
export type ExitAnimation = (typeof EXIT_ANIMATIONS)[number];
export type LoopAnimation = (typeof LOOP_ANIMATIONS)[number];
export type CameraMove = (typeof CAMERA_MOVES)[number];
export type Transition = (typeof TRANSITIONS)[number];
export type CaptionStyle = (typeof CAPTION_STYLES)[number];

export const ENTER_LABELS: Record<EnterAnimation, string> = {
  none: "Keine",
  fade: "Einblenden",
  rise: "Von unten",
  drop: "Von oben",
  "slide-left": "Von rechts hereinschieben",
  "slide-right": "Von links hereinschieben",
  zoom: "Heranzoomen",
  pop: "Aufploppen",
  wipe: "Aufdecken",
  blur: "Aus der Unschärfe",
};
export const EXIT_LABELS: Record<ExitAnimation, string> = {
  none: "Keine",
  fade: "Ausblenden",
  sink: "Nach unten",
  lift: "Nach oben",
  "slide-left": "Nach links hinaus",
  "slide-right": "Nach rechts hinaus",
  "zoom-out": "Wegzoomen",
  wipe: "Zudecken",
  blur: "In die Unschärfe",
};
export const LOOP_LABELS: Record<LoopAnimation, string> = {
  none: "Keine",
  float: "Schweben",
  pulse: "Pulsieren",
  wiggle: "Wackeln",
  spin: "Drehen",
};
export const CAMERA_LABELS: Record<CameraMove, string> = {
  none: "Keine",
  "zoom-in": "Langsam heranfahren",
  "zoom-out": "Langsam wegfahren",
  "pan-left": "Schwenk nach links",
  "pan-right": "Schwenk nach rechts",
  "pan-up": "Schwenk nach oben",
  "pan-down": "Schwenk nach unten",
};
export const TRANSITION_LABELS: Record<Transition, string> = {
  none: "Harter Schnitt",
  fade: "Überblenden",
  "slide-left": "Nach links schieben",
  "slide-right": "Nach rechts schieben",
  "slide-up": "Nach oben schieben",
  zoom: "Zoom",
  wipe: "Wischen",
  blur: "Unschärfe",
};
export const CAPTION_STYLE_LABELS: Record<CaptionStyle, string> = {
  klar: "Klar (weiß mit Kontur)",
  box: "Box (Text auf Fläche)",
  karaoke: "Karaoke (aktives Wort farbig)",
  kino: "Kino (klein, unten)",
  wort: "Wort für Wort (groß)",
};

// ---- Medienquellen ------------------------------------------------------------------------------------------------
export const VIDEO_EXTENSIONS = ["mp4", "mov", "m4v", "webm"] as const;
export const AUDIO_EXTENSIONS = ["mp3", "m4a", "aac", "wav", "ogg"] as const;
export const isVideoSource = (value: string) => FLYER_MEDIA_SOURCE.test(value) && /\.(?:mp4|mov|webm)$/.test(value);
export const isAudioSource = (value: string) =>
  FLYER_MEDIA_SOURCE.test(value) && /\.(?:mp3|m4a|aac|wav|ogg)$/.test(value);

/** Höchstlänge eines Videos im Studio (10 Minuten). */
export const MAX_VIDEO_SECONDS = 600;
export const DEFAULT_SCENE_SECONDS = 4;

const seconds = (max: number) => z.number().finite().min(0).max(max);
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Bitte geben Sie eine Farbe als Hexwert an, z. B. #ffffff.");

// ---- Schemas ------------------------------------------------------------------------------------------------------
/** Animation eines Elements innerhalb seiner Szene. */
export const motionSchema = z.object({
  /** Wie das Element erscheint. */
  in: z.enum(ENTER_ANIMATIONS).optional(),
  /** Sekunden nach Szenenbeginn, bis es erscheint. */
  delay: seconds(120).optional(),
  /** Dauer des Erscheinens in Sekunden. */
  duration: z.number().finite().min(0.1).max(10).optional(),
  /** Wie es am Ende der Szene verschwindet. */
  out: z.enum(EXIT_ANIMATIONS).optional(),
  outDuration: z.number().finite().min(0.1).max(10).optional(),
  /** Dauerbewegung, solange es sichtbar ist. */
  loop: z.enum(LOOP_ANIMATIONS).optional(),
  /** Kamerafahrt im Bild/Video (Ken-Burns-Effekt). */
  camera: z.enum(CAMERA_MOVES).optional(),
});
export type Motion = z.infer<typeof motionSchema>;

/** Szene = eine Seite des Designs im Video. */
export const sceneSchema = z.object({
  duration: z.number().finite().min(0.5).max(120),
  /** Übergang VON der vorigen Szene in diese. */
  transition: z.enum(TRANSITIONS).optional(),
  transitionDuration: z.number().finite().min(0.1).max(2).optional(),
});
export type Scene = z.infer<typeof sceneSchema>;

/** Ein Bild-Element wird zum Videoclip, wenn es `video` hat. `src` des Bildes ist dann das Vorschaubild. */
export const clipSchema = z.object({
  src: z
    .string()
    .max(600)
    .refine(isVideoSource, "Dieses Video stammt nicht aus dem Studio. Bitte fügen Sie es erneut ein."),
  /** Startpunkt im Clip (Sekunden) – „vorne abschneiden“. */
  start: seconds(3600).optional(),
  /** Endpunkt im Clip (Sekunden) – „hinten abschneiden“. Ohne: bis zum Ende. */
  end: seconds(3600).optional(),
  /** Gesamtlänge der Videodatei in Sekunden (trägt das Studio beim Einfügen ein). */
  length: seconds(36000).optional(),
  volume: z.number().min(0).max(1).optional(),
  muted: z.boolean().optional(),
  /** Am Ende wieder von vorn, solange die Szene läuft. */
  loop: z.boolean().optional(),
  /** Abspielgeschwindigkeit (0,25 = Zeitlupe, 2 = doppelt so schnell). */
  speed: z.number().min(0.25).max(4).optional(),
});
export type Clip = z.infer<typeof clipSchema>;

export const musicSchema = z.object({
  src: z
    .string()
    .max(600)
    .refine(isAudioSource, "Diese Musik stammt nicht aus dem Studio. Bitte wählen Sie sie erneut aus."),
  /** File name shown in the timeline. */
  name: z.string().max(200).optional(),
  volume: z.number().min(0).max(1).optional(),
  /** Ab dieser Sekunde der Musikdatei beginnen. */
  start: seconds(3600).optional(),
  fadeIn: seconds(10).optional(),
  fadeOut: seconds(10).optional(),
  /** Musik leiser, während ein Videoclip mit Ton läuft. */
  duck: z.boolean().optional(),
  /** Länge der Musikdatei (trägt das Studio ein). */
  length: seconds(36000).optional(),
});
export type Music = z.infer<typeof musicSchema>;

export const captionItemSchema = z.object({
  start: seconds(MAX_VIDEO_SECONDS),
  end: seconds(MAX_VIDEO_SECONDS),
  text: z.string().min(1).max(300),
});
export type CaptionItem = z.infer<typeof captionItemSchema>;
export const captionsSchema = z.object({
  style: z.enum(CAPTION_STYLES),
  /** Schrift-ID (npm run studio -- schriften). */
  font: z.string().max(60),
  weight: z.number().int().min(100).max(900),
  /** Schriftgröße in pt (wie bei Texten). */
  size: z.number().min(4).max(200),
  color: hex,
  /** Hervorhebung (Karaoke, Wort für Wort) bzw. Fläche (Box). */
  accent: hex,
  /** Senkrechte Lage der Untertitel: 0 = oben, 1 = unten (Mitte des Textblocks). */
  y: z.number().min(0.05).max(0.95),
  uppercase: z.boolean().optional(),
  items: z.array(captionItemSchema).max(1000),
});
export type Captions = z.infer<typeof captionsSchema>;

export const videoSchema = z.object({
  fps: z.union([z.literal(24), z.literal(25), z.literal(30), z.literal(60)]),
  music: musicSchema.optional(),
  captions: captionsSchema.optional(),
});
export type VideoSettings = z.infer<typeof videoSchema>;

// ---- Minimale Strukturen (damit diese Datei ohne schema.ts auskommt) --------------------------------------------
interface ElementLike {
  id: string;
  type: string;
  x: number;
  y: number;
  w: number;
  h: number;
  hidden?: boolean;
  motion?: Motion;
  video?: Clip;
  style?: { size: number };
  shape?: string;
}
interface PanelLike {
  id: string;
  scene?: Scene;
  elements: ElementLike[];
}
interface DocLike {
  panels: PanelLike[];
  video?: VideoSettings;
}

// ---- Zeitleiste -----------------------------------------------------------------------------------------------------
export interface TimelineScene {
  index: number;
  id: string;
  start: number;
  duration: number;
  transition: Transition;
  transitionDuration: number;
}

export const sceneDuration = (panel: PanelLike) => panel.scene?.duration ?? DEFAULT_SCENE_SECONDS;

export function timelineOf(doc: DocLike): { scenes: TimelineScene[]; total: number } {
  let start = 0;
  const scenes = doc.panels.map((panel, index) => {
    const duration = sceneDuration(panel);
    const transition = index === 0 ? "none" : (panel.scene?.transition ?? "fade");
    const transitionDuration =
      transition === "none" ? 0 : Math.min(panel.scene?.transitionDuration ?? 0.4, duration / 2);
    const entry = { index, id: panel.id, start, duration, transition, transitionDuration };
    start += duration;
    return entry;
  });
  return { scenes, total: start };
}

/** Szene zur Zeit t (Sekunden ab Videobeginn) und die Zeit innerhalb der Szene. */
export function sceneAt(timeline: { scenes: TimelineScene[]; total: number }, t: number) {
  const time = Math.max(0, Math.min(t, Math.max(0, timeline.total - 1e-6)));
  const scene =
    timeline.scenes.find(entry => time >= entry.start && time < entry.start + entry.duration) ??
    timeline.scenes[timeline.scenes.length - 1];
  return { scene, local: time - scene.start };
}

// ---- Bewegung --------------------------------------------------------------------------------------------------------
export const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
export const easeOut = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);
export const easeIn = (p: number) => Math.pow(clamp01(p), 3);
export const easeInOut = (p: number) => {
  const x = clamp01(p);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
const easeBack = (p: number) => {
  const x = clamp01(p);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
};

/** Zustand eines Elements zu einem Zeitpunkt: Verschiebung in mm, Skalierung, Drehung, Ausschnitt (0–1), Unschärfe. */
export interface MotionState {
  visible: boolean;
  opacity: number;
  dx: number;
  dy: number;
  scale: number;
  rotate: number;
  /** Sichtbarer Teil des Elementrahmens: links, oben, rechts, unten als Anteil (0 = nichts abgeschnitten). */
  clip: { l: number; t: number; r: number; b: number };
  /** Unschärfe in mm. */
  blur: number;
}
export const STILL: MotionState = {
  visible: true,
  opacity: 1,
  dx: 0,
  dy: 0,
  scale: 1,
  rotate: 0,
  clip: { l: 0, t: 0, r: 0, b: 0 },
  blur: 0,
};

export const motionDefaults = (motion: Motion | undefined) => ({
  in: motion?.in ?? "none",
  delay: motion?.delay ?? 0,
  duration: motion?.duration ?? 0.6,
  out: motion?.out ?? "none",
  outDuration: motion?.outDuration ?? 0.5,
  loop: motion?.loop ?? "none",
  camera: motion?.camera ?? "none",
});

export const hasMotion = (motion: Motion | undefined) => {
  const m = motionDefaults(motion);
  return m.in !== "none" || m.out !== "none" || m.loop !== "none" || m.camera !== "none" || m.delay > 0;
};

/**
 * Zustand eines Elements zur Szenenzeit `local`. `page` = Seitengröße in mm (für Wege der Bewegungen).
 */
export function motionAt(
  motion: Motion | undefined,
  local: number,
  sceneLength: number,
  page: { width: number; height: number },
): MotionState {
  const m = motionDefaults(motion);
  const state: MotionState = { ...STILL, clip: { ...STILL.clip } };
  const shortSide = Math.min(page.width, page.height);
  // Erscheinen
  if (m.in !== "none" || m.delay > 0) {
    const p = (local - m.delay) / m.duration;
    if (local < m.delay && (m.in !== "none" || m.delay > 0)) {
      state.visible = false;
      state.opacity = 0;
      return state;
    }
    if (p < 1) applyEnter(state, m.in, p, shortSide, page);
  }
  // Verschwinden – endet genau am Szenenende.
  if (m.out !== "none") {
    const begin = sceneLength - m.outDuration;
    if (local > begin) applyExit(state, m.out, (local - begin) / m.outDuration, shortSide, page);
  }
  // Dauerbewegung
  if (m.loop !== "none") {
    const t = Math.max(0, local - m.delay);
    if (m.loop === "float") state.dy += Math.sin((t / 3) * Math.PI * 2) * shortSide * 0.008;
    if (m.loop === "pulse") state.scale *= 1 + 0.04 * Math.sin((t / 1.6) * Math.PI * 2);
    if (m.loop === "wiggle") state.rotate += 3 * Math.sin((t / 0.9) * Math.PI * 2);
    if (m.loop === "spin") state.rotate += (t / 6) * 360;
  }
  return state;
}

function applyEnter(
  state: MotionState,
  kind: EnterAnimation,
  p: number,
  shortSide: number,
  page: { width: number; height: number },
) {
  const e = easeOut(p);
  switch (kind) {
    case "fade":
      state.opacity *= e;
      break;
    case "rise":
      state.opacity *= e;
      state.dy += (1 - e) * shortSide * 0.08;
      break;
    case "drop":
      state.opacity *= e;
      state.dy -= (1 - e) * shortSide * 0.08;
      break;
    case "slide-left":
      state.opacity *= clamp01(p * 3);
      state.dx += (1 - e) * page.width * 0.35;
      break;
    case "slide-right":
      state.opacity *= clamp01(p * 3);
      state.dx -= (1 - e) * page.width * 0.35;
      break;
    case "zoom":
      state.opacity *= e;
      state.scale *= 0.6 + 0.4 * e;
      break;
    case "pop":
      state.opacity *= clamp01(p * 4);
      state.scale *= Math.max(0, 0.3 + 0.7 * easeBack(p));
      break;
    case "wipe":
      state.clip.r = Math.max(state.clip.r, 1 - easeInOut(p));
      break;
    case "blur":
      state.opacity *= e;
      state.blur += (1 - e) * shortSide * 0.03;
      break;
    case "none":
      break;
  }
}

function applyExit(
  state: MotionState,
  kind: ExitAnimation,
  p: number,
  shortSide: number,
  page: { width: number; height: number },
) {
  const e = easeIn(p);
  switch (kind) {
    case "fade":
      state.opacity *= 1 - e;
      break;
    case "sink":
      state.opacity *= 1 - e;
      state.dy += e * shortSide * 0.08;
      break;
    case "lift":
      state.opacity *= 1 - e;
      state.dy -= e * shortSide * 0.08;
      break;
    case "slide-left":
      state.opacity *= 1 - clamp01((p - 0.66) * 3);
      state.dx -= e * page.width * 0.35;
      break;
    case "slide-right":
      state.opacity *= 1 - clamp01((p - 0.66) * 3);
      state.dx += e * page.width * 0.35;
      break;
    case "zoom-out":
      state.opacity *= 1 - e;
      state.scale *= 1 - 0.4 * e;
      break;
    case "wipe":
      state.clip.l = Math.max(state.clip.l, easeInOut(p));
      break;
    case "blur":
      state.opacity *= 1 - e;
      state.blur += e * shortSide * 0.03;
      break;
    case "none":
      break;
  }
  if (p >= 1) state.visible = false;
}

/** Kamerafahrt im Bild/Video: Skalierung und Verschiebung (Anteil der Elementgröße) des Inhalts im Rahmen. */
export function cameraAt(camera: CameraMove | undefined, local: number, sceneLength: number) {
  const p = easeInOut(local / Math.max(0.1, sceneLength));
  const zoom = 0.15;
  switch (camera) {
    case "zoom-in":
      return { scale: 1 + zoom * p, x: 0, y: 0 };
    case "zoom-out":
      return { scale: 1 + zoom * (1 - p), x: 0, y: 0 };
    case "pan-left":
      return { scale: 1 + zoom, x: (zoom / 2) * (1 - 2 * p), y: 0 };
    case "pan-right":
      return { scale: 1 + zoom, x: -(zoom / 2) * (1 - 2 * p), y: 0 };
    case "pan-up":
      return { scale: 1 + zoom, x: 0, y: (zoom / 2) * (1 - 2 * p) };
    case "pan-down":
      return { scale: 1 + zoom, x: 0, y: -(zoom / 2) * (1 - 2 * p) };
    default:
      return { scale: 1, x: 0, y: 0 };
  }
}

/** Übergang in eine Szene: Zustand der NEUEN Szene (die alte bleibt darunter stehen). `p` 0 → 1. */
export function transitionAt(kind: Transition, p: number, page: { width: number; height: number }) {
  const e = easeInOut(p);
  const state = { opacity: 1, dx: 0, dy: 0, scale: 1, clipRight: 0, blur: 0, oldOpacity: 1, oldDx: 0, oldDy: 0 };
  switch (kind) {
    case "fade":
      state.opacity = e;
      break;
    case "slide-left":
      state.dx = (1 - e) * page.width;
      state.oldDx = -e * page.width * 0.3;
      break;
    case "slide-right":
      state.dx = -(1 - e) * page.width;
      state.oldDx = e * page.width * 0.3;
      break;
    case "slide-up":
      state.dy = (1 - e) * page.height;
      state.oldDy = -e * page.height * 0.3;
      break;
    case "zoom":
      state.opacity = e;
      state.scale = 1.25 - 0.25 * e;
      break;
    case "wipe":
      state.clipRight = 1 - e;
      break;
    case "blur":
      state.opacity = e;
      state.blur = (1 - e) * Math.min(page.width, page.height) * 0.04;
      break;
    case "none":
      break;
  }
  return state;
}

// ---- Videoclips -------------------------------------------------------------------------------------------------------
/** Sekunde in der Videodatei, die zur Szenenzeit `local` gezeigt wird (null = Clip ist vorbei und wird ausgeblendet). */
export function clipTime(clip: Clip, local: number): number {
  const start = clip.start ?? 0;
  const end = clip.end ?? clip.length ?? Number.POSITIVE_INFINITY;
  const span = Math.max(0.04, end - start);
  const t = Math.max(0, local) * (clip.speed ?? 1);
  if (clip.loop && Number.isFinite(span)) return start + (t % span);
  return Math.min(start + t, end - 0.02);
}
/** Wie lange der Clip (abgeschnitten, mit Tempo) läuft, in Sekunden – oder undefined, wenn unbekannt. */
export function clipLength(clip: Clip): number | undefined {
  const end = clip.end ?? clip.length;
  if (end === undefined) return undefined;
  return Math.max(0.1, (end - (clip.start ?? 0)) / (clip.speed ?? 1));
}

// ---- Untertitel ------------------------------------------------------------------------------------------------------
export function captionAt(captions: Captions | undefined, t: number) {
  if (!captions) return null;
  const item = captions.items.find(entry => t >= entry.start && t < entry.end);
  if (!item) return null;
  const words = item.text.split(/\s+/).filter(Boolean);
  const progress = clamp01((t - item.start) / Math.max(0.1, item.end - item.start));
  // Wörter nach Länge gewichtet: lange Wörter dauern länger.
  const weights = words.map(word => Math.max(2, word.length));
  const total = weights.reduce((sum, value) => sum + value, 0);
  let acc = 0;
  let word = words.length - 1;
  for (let index = 0; index < words.length; index++) {
    acc += weights[index] / total;
    if (progress < acc) {
      word = index;
      break;
    }
  }
  return { item, words, word, progress };
}

export const DEFAULT_CAPTIONS = (font: string, accent: string): Captions => ({
  style: "box",
  font,
  weight: 700,
  size: 34,
  color: "#ffffff",
  accent,
  y: 0.74,
  items: [],
});

const srtTime = (value: string) => {
  const match = /(?:(\d+):)?(\d+):(\d+)(?:[.,](\d{1,3}))?/.exec(value.trim());
  if (!match) return NaN;
  const [, h, m, s, ms] = match;
  return Number(h ?? 0) * 3600 + Number(m) * 60 + Number(s) + Number((ms ?? "0").padEnd(3, "0")) / 1000;
};
/** Liest SRT- oder WebVTT-Untertitel (z. B. aus CapCut, TikTok, YouTube oder Schnittprogrammen). */
export function parseSubtitles(text: string): CaptionItem[] {
  const blocks = text
    .replace(/\r\n?/g, "\n")
    .replace(/^﻿/, "")
    .replace(/^WEBVTT[^\n]*\n/, "")
    .split(/\n{2,}/);
  const items: CaptionItem[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter(line => line.trim());
    const timing = lines.findIndex(line => line.includes("-->"));
    if (timing < 0) continue;
    const [from, to] = lines[timing].split("-->");
    const start = srtTime(from);
    const end = srtTime(to.split(/\s+/).filter(Boolean)[0] ?? "");
    const words = lines
      .slice(timing + 1)
      .join(" ")
      .replace(/<[^>]+>/g, "")
      .replace(/\{[^}]+\}/g, "")
      .trim();
    if (Number.isFinite(start) && Number.isFinite(end) && end > start && words)
      items.push({ start: round(start), end: round(end), text: words.slice(0, 300) });
  }
  return items.sort((a, b) => a.start - b.start);
}
const pad = (value: number, length = 2) => String(value).padStart(length, "0");
export function toSrt(items: CaptionItem[]): string {
  const stamp = (value: number) => {
    const ms = Math.round(value * 1000);
    return `${pad(Math.floor(ms / 3600000))}:${pad(Math.floor(ms / 60000) % 60)}:${pad(Math.floor(ms / 1000) % 60)},${pad(ms % 1000, 3)}`;
  };
  return items
    .map((item, index) => `${index + 1}\n${stamp(item.start)} --> ${stamp(item.end)}\n${item.text}\n`)
    .join("\n");
}
/** Text in Untertitel teilen: höchstens `words` Wörter je Einblendung, gleichmäßig über die Zeit verteilt. */
export function captionsFromText(text: string, start: number, end: number, words = 5): CaptionItem[] {
  if (end <= start) return [];
  // Erst an Satzenden (und Zeilenumbrüchen) trennen, lange Sätze dann in gleich große Stücke mit höchstens
  // `words` + 2 Wörtern – so steht nie das Ende eines Satzes mit dem Anfang des nächsten zusammen.
  const sentences = text
    .split(/(?<=[.!?…])\s+|\n+/)
    .map(sentence => sentence.trim())
    .filter(Boolean);
  const chunks: string[] = [];
  for (const sentence of sentences) {
    const all = sentence.split(/\s+/).filter(Boolean);
    const parts = Math.max(1, Math.ceil(all.length / (words + 2)));
    const size = Math.ceil(all.length / parts);
    for (let index = 0; index < all.length; index += size) chunks.push(all.slice(index, index + size).join(" "));
  }
  if (!chunks.length) return [];
  const weights = chunks.map(chunk => chunk.length + 4);
  const total = weights.reduce((sum, value) => sum + value, 0);
  let at = start;
  return chunks.map((chunk, index) => {
    const length = ((end - start) * weights[index]) / total;
    const item = { start: round(at), end: round(at + length), text: chunk };
    at += length;
    return item;
  });
}

export const round = (value: number, digits = 2) => Math.round(value * 10 ** digits) / 10 ** digits;

/** 0:04,5 */
export function formatTime(value: number, tenths = true): string {
  const safe = Math.max(0, value);
  const minutes = Math.floor(safe / 60);
  const rest = safe - minutes * 60;
  const text = tenths ? rest.toFixed(1).replace(".", ",") : String(Math.floor(rest));
  const [whole, fraction] = text.split(",");
  return `${minutes}:${whole.padStart(2, "0")}${fraction !== undefined ? `,${fraction}` : ""}`;
}

/** Zeitangabe aus Text: „4“, „4,5“, „4.5s“, „0:12“, „1:02,5“. */
export function parseTime(value: string): number | null {
  const text = value
    .trim()
    .replace(",", ".")
    .replace(/s(ek(unden)?)?$/i, "")
    .trim();
  if (!text) return null;
  if (text.includes(":")) {
    const [m, s] = text.split(":");
    const result = Number(m) * 60 + Number(s);
    return Number.isFinite(result) ? result : null;
  }
  const result = Number(text);
  return Number.isFinite(result) ? result : null;
}

// ---- Automatisch animieren -----------------------------------------------------------------------------------------
export const ANIMATION_STYLES = ["dezent", "lebendig", "verspielt"] as const;
export type AnimationStyle = (typeof ANIMATION_STYLES)[number];
export const ANIMATION_STYLE_LABELS: Record<AnimationStyle, string> = {
  dezent: "Dezent – sanft einblenden",
  lebendig: "Lebendig – Bewegung und Tempo",
  verspielt: "Verspielt – Ploppen und Schweben",
};

/**
 * Sinnvolle Animationen für alle Szenen: Hintergründe bleiben stehen, Überschriften kommen zuerst, dann Text und
 * Bilder von oben nach unten, kleine Elemente ploppen. Übergänge passend zum Stil.
 */
export function autoAnimate<T extends DocLike>(
  doc: T,
  style: AnimationStyle,
  page: { width: number; height: number },
): T {
  const area = page.width * page.height;
  const transition: Transition = style === "dezent" ? "fade" : style === "lebendig" ? "slide-left" : "zoom";
  return {
    ...doc,
    panels: doc.panels.map((panel, index) => {
      const visible = panel.elements.filter(element => !element.hidden);
      const biggestText = Math.max(0, ...visible.map(element => element.style?.size ?? 0));
      const order = [...visible]
        .filter(element => element.w * element.h < area * 0.6)
        .sort((a, b) => a.y - b.y || a.x - b.x)
        .map(element => element.id);
      const step = style === "dezent" ? 0.18 : 0.14;
      const scene: Scene = {
        duration: panel.scene?.duration ?? DEFAULT_SCENE_SECONDS,
        ...(index > 0 ? { transition, transitionDuration: style === "dezent" ? 0.5 : 0.4 } : {}),
      };
      return {
        ...panel,
        scene,
        elements: panel.elements.map(element => {
          const big = element.w * element.h >= area * 0.6;
          const position = order.indexOf(element.id);
          const delay = round(0.15 + Math.max(0, position) * step);
          let motion: Motion;
          if (big) {
            motion = element.type === "image" ? { camera: "zoom-in" } : {};
          } else if (element.type === "text") {
            const headline = (element.style?.size ?? 0) >= biggestText * 0.85;
            motion = {
              in:
                style === "dezent"
                  ? headline
                    ? "rise"
                    : "fade"
                  : style === "lebendig"
                    ? headline
                      ? "slide-left"
                      : "rise"
                    : headline
                      ? "pop"
                      : "rise",
              delay,
              duration: headline ? 0.7 : 0.5,
            };
          } else if (element.type === "image") {
            motion = {
              in: style === "verspielt" ? "pop" : style === "lebendig" ? "zoom" : "fade",
              delay,
              duration: 0.7,
              camera: "zoom-in",
            };
          } else if (element.type === "icon" || element.type === "shape" || element.type === "graphic") {
            const small = element.w * element.h < area * 0.04;
            motion = {
              in: small ? "pop" : style === "dezent" ? "fade" : "zoom",
              delay,
              duration: 0.5,
              ...(style === "verspielt" && small ? { loop: "float" as const } : {}),
            };
          } else {
            motion = { in: "fade", delay, duration: 0.5 };
          }
          const next: ElementLike = { ...element };
          if (Object.keys(motion).length) next.motion = motion;
          else delete next.motion;
          return next;
        }),
      };
    }),
  } as T;
}

/** Alles, was im Video passiert, in Textform – für die Kommandozeile und die KI. */
export function describeVideo(doc: DocLike): string {
  const timeline = timelineOf(doc);
  const lines = [
    `Video: ${formatTime(timeline.total)} (${round(timeline.total, 1)} s), ${doc.video?.fps ?? 30} Bilder/s, ${timeline.scenes.length} Szene(n)`,
  ];
  for (const scene of timeline.scenes) {
    const panel = doc.panels[scene.index];
    lines.push(
      `  Szene ${scene.index + 1} (${panel.id}): ${formatTime(scene.start)}–${formatTime(scene.start + scene.duration)}, ${round(scene.duration, 2)} s` +
        (scene.index
          ? `, Übergang ${scene.transition}${scene.transition !== "none" ? ` ${scene.transitionDuration} s` : ""}`
          : ""),
    );
    for (const element of panel.elements) {
      const parts: string[] = [];
      if (element.video)
        parts.push(
          `Videoclip ${element.video.src} ab ${element.video.start ?? 0} s${element.video.muted ? " stumm" : ""}`,
        );
      if (hasMotion(element.motion)) {
        const m = motionDefaults(element.motion);
        if (m.in !== "none") parts.push(`rein: ${m.in} nach ${m.delay} s (${m.duration} s)`);
        else if (m.delay > 0) parts.push(`erscheint nach ${m.delay} s`);
        if (m.out !== "none") parts.push(`raus: ${m.out} (${m.outDuration} s)`);
        if (m.loop !== "none") parts.push(`Dauer: ${m.loop}`);
        if (m.camera !== "none") parts.push(`Kamera: ${m.camera}`);
      }
      if (parts.length) lines.push(`    ${element.id}: ${parts.join(", ")}`);
    }
  }
  if (doc.video?.music) lines.push(`  Musik: ${doc.video.music.src}, Lautstärke ${doc.video.music.volume ?? 0.8}`);
  if (doc.video?.captions)
    lines.push(`  Untertitel: ${doc.video.captions.items.length} Einblendung(en), Stil ${doc.video.captions.style}`);
  return lines.join("\n");
}

/** Dateiname aus dem Designnamen: „Sommer-Reel ÄÖ“ → sommer-reel-aeoe */
export const videoSlug = (value: string) =>
  value
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "video";

/**
 * Seconds typed into a time field. While typing only values within the limits apply ("1" on the way to "12" does not);
 * when the entry is done it is moved into the limits. Null: nothing to apply.
 */
export function enteredSeconds(text: string, min: number, max = Infinity, done = false): number | null {
  const parsed = Number(text.replace(",", ".").trim());
  if (!text.trim() || !Number.isFinite(parsed)) return null;
  if (!done && (parsed < min || parsed > max)) return null;
  return round(Math.max(min, Math.min(max, parsed)), 2);
}
