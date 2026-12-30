// Bausteine: Erweiterungen, die Sie oder eine KI ohne Programmieren als Dateien anlegen.
//
//   bausteine/formen/<id>.json        eigene Form (SVG-Pfad + Name, Thema, Stichworte, Farbe)
//   bausteine/formen/<id>.svg         oder einfach eine SVG-Datei (Flächen ohne transform)
//   bausteine/paletten/<id>.json      eigene Farbpalette
//   bausteine/schriftpaare/<id>.json  eigenes Schriftpaar aus vorhandenen Schriften
//
// Das Studio zeigt sie sofort (Form-Menü „Eigene Formen“, Dialog „Stil“, Farbwähler), die Kommandozeile kennt sie
// (formen, paletten, schriftpaare, bausteine). Kaputte Dateien werden mit Grund gemeldet, nie still ignoriert.
// Anleitung: docs/ERWEITERN.md. Gelesen werden die Dateien in server/bausteine.ts.

import { z } from "zod";
import { normalizePath, pathProblem } from "./custom-path";
import { FLYER_FONT_IDS, type FlyerFontId } from "./fonts";
import type { FontPair, Palette } from "./palettes";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Farbe als sechsstelliger Hexwert, z. B. #1f4d45.");
const fontId = z.string().refine(value => (FLYER_FONT_IDS as readonly string[]).includes(value), {
  message: "Unbekannte Schrift. Gültige IDs: npm run studio -- schriften",
});

export const shapeFileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  /** Überschrift im Form-Menü, z. B. "Essen & Trinken". */
  group: z.string().trim().min(1).max(40).default("Eigene Formen"),
  tags: z.array(z.string().trim().max(40)).max(30).default([]),
  description: z.string().trim().max(300).optional(),
  /** SVG-Pfad (alle Befehle erlaubt). Gefüllt wird nach der Nonzero-Regel: Löcher gegenläufig zeichnen. */
  path: z
    .string()
    .max(60000)
    .superRefine((value, context) => {
      const problem = pathProblem(value);
      if (problem) context.addIssue({ code: "custom", message: problem });
    }),
  /** "evenodd", wenn Löcher (wie bei vielen Icons) einfach in gleicher Richtung gezeichnet sind. Standard: "nonzero". */
  fillRule: z.enum(["nonzero", "evenodd"]).default("nonzero"),
  /** Füllfarbe; null = nur Kontur. Ohne Angabe: Standard (wird im Studio zur hellen Markenfarbe). */
  fill: hex.nullable().optional(),
  stroke: hex.nullable().optional(),
  /** Konturstärke in pt. */
  strokeWidth: z.number().min(0).max(60).optional(),
  /** Startgröße in mm (Breite). Die Höhe ergibt sich aus dem Seitenverhältnis des Pfads. */
  width: z.number().min(2).max(1000).optional(),
});
export type ShapeFile = z.infer<typeof shapeFileSchema>;

export const paletteFileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  colors: z.array(hex).min(2, "Mindestens 2 Farben.").max(8, "Höchstens 8 Farben."),
  description: z.string().trim().max(300).optional(),
});

export const fontPairFileSchema = z.object({
  name: z.string().trim().min(1).max(60),
  mood: z.string().trim().max(80).default(""),
  heading: fontId,
  body: fontId,
});

/** Eine eigene Form, fertig zum Einfügen. */
export interface CustomShape {
  id: string;
  name: string;
  group: string;
  tags: string[];
  description?: string;
  /** Aufgeräumter Pfad, links oben bei 0 0. */
  path: string;
  /** Breite / Höhe des Pfads. */
  aspect: number;
  fill?: string | null;
  stroke?: string | null;
  strokeWidth?: number;
  width?: number;
  /** "json" oder "svg" – woher die Form stammt. */
  source: "json" | "svg";
}

export interface BrokenFile {
  file: string;
  error: string;
}

export interface Bausteine {
  shapes: CustomShape[];
  palettes: Palette[];
  fontPairs: FontPair[];
  broken: BrokenFile[];
}

export const EMPTY_BAUSTEINE: Bausteine = { shapes: [], palettes: [], fontPairs: [], broken: [] };

/** Zod-Fehler kurz und lesbar. */
export const issuesText = (error: z.ZodError) =>
  error.issues
    .slice(0, 3)
    .map(issue => `${issue.path.join(".") || "Datei"}: ${issue.message}`)
    .join("; ");

export function customShapeFrom(id: string, data: ShapeFile, source: "json" | "svg"): CustomShape {
  const { path, box } = normalizePath(data.path, data.fillRule === "evenodd");
  return {
    id,
    name: data.name,
    group: data.group,
    tags: data.tags,
    description: data.description,
    path,
    aspect: box.w / box.h,
    fill: data.fill,
    stroke: data.stroke,
    strokeWidth: data.strokeWidth,
    width: data.width,
    source,
  };
}

export const paletteFrom = (id: string, data: z.infer<typeof paletteFileSchema>): Palette => ({
  id,
  name: data.name,
  group: "Eigene",
  colors: data.colors.map(color => color.toLowerCase()),
});

export const fontPairFrom = (id: string, data: z.infer<typeof fontPairFileSchema>): FontPair => ({
  id,
  name: data.name,
  mood: data.mood || "eigenes Paar",
  heading: data.heading as FlyerFontId,
  body: data.body as FlyerFontId,
});

/** Name aus einem Dateinamen: "kaffee-tasse" → "Kaffee tasse". */
export const nameFromId = (id: string) => {
  const text = id.replace(/-/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
};

/** Suche ohne Rücksicht auf Groß-/Kleinschreibung und Umlaute. */
export const foldText = (value: string) =>
  value
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "");
