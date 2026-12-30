// Untertitel auf eine Zeichenfläche malen. Vorschau im Editor und Export nutzen genau diese Funktion.

import { FLYER_FONTS, isFlyerFont } from "@/lib/flyers/fonts";
import { captionAt, clamp01, easeOut, type Captions } from "@/lib/flyers/video";

const PT_TO_MM = 25.4 / 72;

export function captionFont(captions: Captions): string {
  return isFlyerFont(captions.font) ? FLYER_FONTS[captions.font].css : "sans-serif";
}

/** Lädt die Schrift der Untertitel, damit die Zeichenfläche sie sofort benutzen kann. */
export async function loadCaptionFont(captions: Captions | undefined) {
  if (!captions || typeof document === "undefined") return;
  try {
    await document.fonts.load(`${captions.weight} 40px "${captionFont(captions)}"`);
  } catch {
    /* Ersatzschrift */
  }
}

function roundRect(context: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + w, y, x + w, y + h, r);
  context.arcTo(x + w, y + h, x, y + h, r);
  context.arcTo(x, y + h, x, y, r);
  context.arcTo(x, y, x + w, y, r);
  context.closePath();
}

/**
 * Malt den Untertitel zur Zeit `t` (Sekunden). `pxPerMm` = Pixel je Millimeter der Seite.
 */
export function drawCaptions(
  context: CanvasRenderingContext2D,
  captions: Captions | undefined,
  t: number,
  width: number,
  height: number,
  pxPerMm: number,
) {
  const current = captionAt(captions, t);
  if (!captions || !current) return;
  const style = captions.style;
  const words = current.words.map(word =>
    captions.uppercase || style === "wort" ? word.toLocaleUpperCase("de-DE") : word,
  );
  let size = captions.size * PT_TO_MM * pxPerMm;
  if (style === "kino") size *= 0.75;
  if (style === "wort") size *= 1.6;
  const family = captionFont(captions);
  context.save();
  context.font = `${captions.weight} ${size}px "${family}", sans-serif`;
  context.textBaseline = "middle";
  context.textAlign = "left";
  context.lineJoin = "round";

  // „Wort für Wort“: nur das aktuelle Wort, groß und mit kleinem Plopp.
  if (style === "wort") {
    const word = words[current.word] ?? "";
    const share = 1 / Math.max(1, words.length);
    const local = clamp01((current.progress - current.word * share) / share);
    const pop = 0.82 + 0.18 * easeOut(local * 4);
    const x = width / 2;
    const y = captions.y * height;
    context.translate(x, y);
    context.scale(pop, pop);
    context.textAlign = "center";
    context.lineWidth = size * 0.16;
    context.strokeStyle = "rgba(0,0,0,0.85)";
    context.strokeText(word, 0, 0);
    context.fillStyle = captions.accent;
    context.fillText(word, 0, 0);
    context.restore();
    return;
  }

  // Zeilen umbrechen (höchstens 84 % der Breite).
  const max = width * 0.84;
  const space = context.measureText(" ").width;
  const lines: { words: { text: string; index: number; w: number }[]; w: number }[] = [];
  let line: (typeof lines)[number] = { words: [], w: 0 };
  words.forEach((text, index) => {
    const w = context.measureText(text).width;
    const next = line.words.length ? line.w + space + w : w;
    if (line.words.length && next > max) {
      lines.push(line);
      line = { words: [], w: 0 };
    }
    line.words.push({ text, index, w });
    line.w = line.words.length > 1 ? line.w + space + w : w;
  });
  if (line.words.length) lines.push(line);
  const lineHeight = size * 1.22;
  const block = lines.length * lineHeight;
  const top = captions.y * height - block / 2;

  if (style === "box") {
    const padX = size * 0.45;
    const padY = size * 0.18;
    context.fillStyle = captions.accent;
    lines.forEach((entry, row) => {
      const x = (width - entry.w) / 2 - padX;
      const y = top + row * lineHeight - padY + (lineHeight - size) / 2 - size * 0.08;
      roundRect(context, x, y, entry.w + 2 * padX, size + 2 * padY, size * 0.25);
      context.fill();
    });
  }
  lines.forEach((entry, row) => {
    let x = (width - entry.w) / 2;
    const y = top + row * lineHeight + lineHeight / 2;
    for (const word of entry.words) {
      if (style === "klar" || style === "karaoke") {
        context.lineWidth = size * 0.16;
        context.strokeStyle = "rgba(0,0,0,0.85)";
        context.strokeText(word.text, x, y);
      }
      if (style === "kino") {
        context.shadowColor = "rgba(0,0,0,0.8)";
        context.shadowBlur = size * 0.25;
        context.shadowOffsetY = size * 0.05;
      }
      context.fillStyle = style === "karaoke" && word.index === current.word ? captions.accent : captions.color;
      context.fillText(word.text, x, y);
      context.shadowColor = "transparent";
      x += word.w + space;
    }
  });
  context.restore();
}
