import { LAYOUT_NAMES, extractScript, parseDeck, tidyScript, type DeckIssue } from "../presentation-studio/deck-format.mjs";
import { MAX_SCRIPT_BYTES, MAX_SLIDES } from "./model";

// Checks of a deck script before it is stored: the same rules as pruefen() in the AI guide (kit/guide/00-ki-anleitung.md),
// on top of the DOM-free parser. Errors stop a save from an AI or an import; warnings and hints are shown to the person
// or returned to the agent so it can fix its output.

export type DeckCheck = { severity: "error" | "warning" | "hint"; slide: number; code: string; message: string };
export type DeckValidation = { ok: boolean; script: string; tidied: boolean; title: string; slides: number; languages: string[]; issues: DeckCheck[] };

const LAYOUTS = new Set(LAYOUT_NAMES);
const TEXT_FIELDS = ["eyebrow", "title", "subtitle", "lead", "text", "quote"];

/** Splits like the parser: blocks between lines of three or more dashes. */
function blocks(script: string) {
  const result: string[][] = [[]];
  for (const line of script.split("\n")) {
    if (/^\s*-{3,}\s*$/.test(line)) result.push([]);
    else result[result.length - 1].push(line);
  }
  return result.map(lines => lines.join("\n")).filter(block => block.trim());
}

/**
 * Validates a script. With `tidy` (default) typical AI answers are repaired first: code fences, prose around the
 * script, German field names, missing separators, numbering. The returned `script` is what would be stored.
 */
export function validateDeck(input: string, options: { tidy?: boolean } = {}): DeckValidation {
  const raw = String(input ?? "").replace(/\r\n?/g, "\n");
  const source = options.tidy === false ? raw : tidyScript(extractScript(raw));
  const issues: DeckCheck[] = [];
  const add = (severity: DeckCheck["severity"], slide: number, code: string, message: string) => { if (issues.length < 200) issues.push({ severity, slide, code, message }); };
  if (new TextEncoder().encode(source).length > MAX_SCRIPT_BYTES) add("error", 0, "too-large", `Das Skript ist größer als ${Math.round(MAX_SCRIPT_BYTES / 1000)} KB. Bitte kürzen oder aufteilen.`);
  const parsed: DeckIssue[] = [];
  const deck = parseDeck(source, parsed);
  if (!source.trimStart().startsWith("---")) add("warning", 0, "head-missing", "Kopfblock fehlt: Das Skript beginnt mit ---, title:, lang:, ---.");
  if (!deck.slides.length) add("error", 0, "no-slides", "Keine Folien: Jede Folie beginnt mit „layout: …“.");
  if (deck.slides.length > MAX_SLIDES) add("error", 0, "too-many", `Höchstens ${MAX_SLIDES} Folien je Präsentation.`);
  for (const issue of parsed) add("warning", issue.slide, "unknown-layout", `Folie ${issue.slide}: unbekanntes Layout „${issue.layout}“, verwendet wird „${issue.used}“.`);
  const languages = String(deck.meta.languages ?? "").toLowerCase().match(/[a-z]{2}/g) ?? [];
  const slideBlocks = blocks(source).filter(block => /^\s*layout\s*:/m.test(block));
  slideBlocks.forEach((block, index) => {
    const n = index + 1;
    const layout = (block.match(/^\s*layout\s*:\s*(\S+)/m)?.[1] ?? "").toLowerCase();
    if (layout && !LAYOUTS.has(layout) && !parsed.some(issue => issue.slide === n)) add("hint", n, "layout-alias", `Folie ${n}: „${layout}“ ist ein Alias; im Studio heißt das Layout „${deck.slides[index]?.layout ?? "bullets"}“.`);
    if (!/^\s*notes\s*:/m.test(block)) add("hint", n, "notes-missing", `Folie ${n}: keine Sprechernotizen (notes).`);
    if (/<script|\son[a-z]+\s*=|javascript:/i.test(block)) add("error", n, "script-in-html", `Folie ${n}: <script>, on…-Attribut oder javascript: – eigenes JavaScript gehört in „js: |“ und läuft erst nach Zustimmung.`);
    if (/(src|href)\s*=\s*["']?https?:|url\(\s*["']?https?:|^\s*image\s*:\s*https?:/im.test(block)) add("warning", n, "external-file", `Folie ${n}: externe Datei oder URL – das Studio lädt nichts von außen. Bilder im Studio einsetzen (asset:name).`);
    if (block.includes("\t")) add("warning", n, "tab", `Folie ${n}: Tabulator – bitte mit Leerzeichen einrücken.`);
    for (const second of languages.slice(1)) {
      for (const field of TEXT_FIELDS) {
        if (new RegExp(`^\\s*${field}\\s*:`, "m").test(block) && !new RegExp(`^\\s*${field}@${second}\\s*:`, "m").test(block)) add("warning", n, "translation-missing", `Folie ${n}: ${field}@${second} fehlt.`);
      }
    }
    if (/^\s*js\s*:/m.test(block)) add("hint", n, "slide-js", `Folie ${n}: eigenes JavaScript läuft erst, wenn jemand es beim Öffnen erlaubt.`);
  });
  const title = typeof deck.meta.title === "string" ? deck.meta.title.trim() : "";
  if (!title) add("hint", 0, "title-missing", "Kein Titel im Kopfblock (title: …).");
  return { ok: !issues.some(issue => issue.severity === "error"), script: source.trim() + "\n", tidied: source !== raw, title, slides: deck.slides.length, languages, issues };
}
