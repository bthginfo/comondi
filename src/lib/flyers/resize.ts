// „Format ändern“ (wie Magic Resize): überträgt ein Design auf ein anderes Format. Das Original bleibt unverändert;
// das Ergebnis wird als neues Design gespeichert. Reine Funktion ohne Browser-APIs, auch vom Kommandozeilen-Werkzeug
// (scripts/studio.mjs resize) nutzbar.
//
// Regeln: Elemente, die die ganze Seite bedecken (Hintergrundbilder, Farbflächen), füllen auch die neue Seite.
// Alle anderen behalten ihre relative Lage (Mittelpunkt proportional) und werden gleichmäßig skaliert, so dass sich
// nichts verzerrt. Schriftgrößen und Linienstärken wachsen mit. Was vorher auf der Seite lag, bleibt auf der Seite.

import { hasFreePages, panelsFor, type CustomSize, type FlyerType, type Orientation, isDigital } from "./formats";
import { scaleTextSizes } from "./rich-text";
import type { FlyerDocument, FlyerElement, FlyerPanel } from "./schema";

const r = (value: number) => Math.round(value * 100) / 100;

function scaleElement(element: FlyerElement, sw: number, sh: number, tw: number, th: number): FlyerElement {
  const sx = tw / sw;
  const sy = th / sh;
  const covers =
    !element.rotation &&
    element.x <= 0.5 &&
    element.y <= 0.5 &&
    element.x + element.w >= sw - 0.5 &&
    element.y + element.h >= sh - 0.5;
  if (covers) {
    return {
      ...element,
      x: r(element.x * sx),
      y: r(element.y * sy),
      w: r(element.w * sx),
      h: r(element.h * sy),
    };
  }
  const s = Math.min(sx, sy);
  const cx = (element.x + element.w / 2) * sx;
  const cy = (element.y + element.h / 2) * sy;
  const w = element.w * s;
  const h = element.h * s;
  let x = cx - w / 2;
  let y = cy - h / 2;
  const wasInside =
    element.x >= -0.01 &&
    element.y >= -0.01 &&
    element.x + element.w <= sw + 0.01 &&
    element.y + element.h <= sh + 0.01;
  if (wasInside) {
    x = Math.min(Math.max(0, x), Math.max(0, tw - w));
    y = Math.min(Math.max(0, y), Math.max(0, th - h));
  }
  let next: FlyerElement = { ...element, x: r(x), y: r(y), w: r(Math.max(0.5, w)), h: r(h) };
  if (next.type === "text") next = scaleTextSizes(next, s);
  if (next.type === "shape")
    next = { ...next, strokeWidth: Math.min(60, r(next.strokeWidth * s)), radius: r(next.radius * s) };
  if (next.type === "image") next = { ...next, radius: r(next.radius * s) };
  if (next.type === "graphic" && next.strokeWidth)
    next = { ...next, strokeWidth: Math.min(20, Math.max(0.1, r(next.strokeWidth * s))) };
  return next;
}

/** Ein Design im neuen Format. Seiten werden der Reihe nach übertragen; fehlende Seiten bleiben leer. */
export function resizeDocument(
  source: FlyerDocument,
  type: FlyerType,
  orientation: Orientation = "portrait",
  size?: CustomSize,
): FlyerDocument {
  const sourceSpecs = panelsFor(source.type, source.orientation, {
    ids: source.panels.map(panel => panel.id),
    size: source.size,
  });
  const ids = hasFreePages(type) ? source.panels.map((_, index) => `seite-${index + 1}`) : undefined;
  const targetSpecs = panelsFor(type, orientation, { ids, size });
  const panels: FlyerPanel[] = targetSpecs.map((spec, index) => {
    const from = source.panels[index];
    const fromSpec = sourceSpecs[index];
    if (!from || !fromSpec)
      return { id: spec.id, background: { color: source.panels[0].background.color }, elements: [] };
    return {
      id: spec.id,
      background: from.background,
      elements: from.elements.map(element =>
        scaleElement(element, fromSpec.width, fromSpec.height, spec.width, spec.height),
      ),
      ...(from.scene ? { scene: from.scene } : {}),
    };
  });
  // Video bleibt Video, solange das Ziel ein Bildschirmformat ist (Druckformate haben keinen Videomodus).
  const video = source.video && isDigital(type, size) ? { video: source.video } : {};
  return { version: 1, type, orientation, ...(size ? { size } : {}), ...video, panels };
}
