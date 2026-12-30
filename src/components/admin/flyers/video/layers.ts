// Ebenen für den Videoexport. Jede Szene wird einmal über den PDF-Weg gerendert (echte Schriften, exakt wie die
// Bild-Exporte): Hintergrund + alles Unbewegte bis zum ersten bewegten Element ist eine Ebene, jedes bewegte Element
// bekommt eine eigene, durchsichtige Ebene. Videoclips werden nicht gerendert – die zeichnet der Export Bild für Bild.

import type { ExportProgress } from "../export-run";
import { pdfjs } from "../image-export";
import type { FlyerDocument, FlyerElement, FlyerPanel } from "@/lib/flyers/schema";
import { hasMotion } from "@/lib/flyers/video";

export type LayerItem =
  | { kind: "bitmap"; bitmap: ImageBitmap; x: number; y: number; w: number; h: number; element?: FlyerElement }
  | { kind: "clip"; element: Extract<FlyerElement, { type: "image" }>; poster?: ImageBitmap };

export interface SceneLayers {
  panelId: string;
  items: LayerItem[];
}

const isClip = (element: FlyerElement): element is Extract<FlyerElement, { type: "image" }> =>
  element.type === "image" && Boolean(element.video);
const isDynamic = (element: FlyerElement) => isClip(element) || hasMotion(element.motion);

interface Plan {
  panel: FlyerPanel;
  parts: (
    | { kind: "layer"; id: string; elements: FlyerElement[]; base: boolean; element?: FlyerElement }
    | { kind: "clip"; element: Extract<FlyerElement, { type: "image" }> }
  )[];
}

function plan(doc: FlyerDocument): Plan[] {
  return doc.panels.map(panel => {
    const parts: Plan["parts"] = [];
    let group: FlyerElement[] = [];
    let index = 0;
    const flush = (base: boolean) => {
      if (!group.length && !base) return;
      parts.push({ kind: "layer", id: `${panel.id}--l${index++}`, elements: group, base });
      group = [];
    };
    let started = false;
    for (const element of panel.elements) {
      if (element.hidden) continue;
      if (!isDynamic(element)) {
        group.push(element);
        continue;
      }
      flush(!started);
      started = true;
      if (isClip(element)) parts.push({ kind: "clip", element });
      else parts.push({ kind: "layer", id: `${panel.id}--l${index++}`, elements: [element], base: false, element });
    }
    flush(!started);
    return { panel, parts };
  });
}

/** Rechteck der sichtbaren (nicht durchsichtigen) Pixel. */
function alphaBounds(context: CanvasRenderingContext2D, width: number, height: number) {
  const data = context.getImageData(0, 0, width, height).data;
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      if (data[row + x * 4 + 3] > 2) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < 0) return null;
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

async function loadBitmap(src: string): Promise<ImageBitmap | undefined> {
  try {
    const response = await fetch(src);
    if (!response.ok) return undefined;
    return await createImageBitmap(await response.blob());
  } catch {
    return undefined;
  }
}

/**
 * Rendert alle Ebenen in der Zielgröße `width` × `height` (Pixel). `progress` meldet Text für die Anzeige.
 */
export async function prepareLayers(
  name: string,
  doc: FlyerDocument,
  width: number,
  height: number,
  progress?: ExportProgress,
): Promise<SceneLayers[]> {
  const plans = plan(doc);
  const layerPanels: FlyerPanel[] = [];
  const transparent: string[] = [];
  for (const entry of plans)
    for (const part of entry.parts)
      if (part.kind === "layer") {
        layerPanels.push({
          id: part.id,
          background: part.base ? entry.panel.background : { color: "#ffffff" },
          elements: part.elements,
        });
        if (!part.base) transparent.push(part.id);
      }
  const layerDoc = { ...doc, video: undefined, panels: layerPanels } as FlyerDocument;
  const { exportFlyerPdf } = await import("../pdf-export");
  progress?.("Szenen werden vorbereitet …");
  const result = await exportFlyerPdf(name, layerDoc, { transparent }, name, progress);
  const pdf = await (await pdfjs()).getDocument({ data: result.bytes.slice() }).promise;
  const bitmaps = new Map<string, { bitmap: ImageBitmap; x: number; y: number; w: number; h: number }>();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  for (let index = 0; index < layerPanels.length; index++) {
    progress?.("Ebene {number} von {total} wird gerendert …", { number: index + 1, total: layerPanels.length });
    const page = await pdf.getPage(index + 1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, width, height);
    await page.render({ canvas, canvasContext: context, viewport, background: "rgba(0,0,0,0)" }).promise;
    const id = layerPanels[index].id;
    if (!transparent.includes(id)) {
      bitmaps.set(id, { bitmap: await createImageBitmap(canvas), x: 0, y: 0, w: width, h: height });
      continue;
    }
    const box = alphaBounds(context, width, height);
    if (!box) continue;
    bitmaps.set(id, { bitmap: await createImageBitmap(canvas, box.x, box.y, box.w, box.h), ...box });
  }
  await pdf.cleanup();
  await pdf.loadingTask?.destroy?.();
  const posters = new Map<string, ImageBitmap | undefined>();
  const scenes: SceneLayers[] = [];
  for (const entry of plans) {
    const items: LayerItem[] = [];
    for (const part of entry.parts) {
      if (part.kind === "clip") {
        if (!posters.has(part.element.src)) posters.set(part.element.src, await loadBitmap(part.element.src));
        items.push({ kind: "clip", element: part.element, poster: posters.get(part.element.src) });
        continue;
      }
      const bitmap = bitmaps.get(part.id);
      if (bitmap) items.push({ kind: "bitmap", ...bitmap, element: part.element });
    }
    scenes.push({ panelId: entry.panel.id, items });
  }
  return scenes;
}

export function releaseLayers(scenes: SceneLayers[]) {
  const done = new Set<ImageBitmap>();
  for (const scene of scenes)
    for (const item of scene.items) {
      const bitmap = item.kind === "bitmap" ? item.bitmap : item.poster;
      if (bitmap && !done.has(bitmap)) {
        done.add(bitmap);
        bitmap.close();
      }
    }
}
