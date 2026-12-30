// Bild-Export (PNG/JPG): Das Studio erzeugt zuerst das PDF mit echten Schriften und rendert dessen Seiten dann mit
// pdf.js in der gewünschten Pixelgröße. So sehen PDF, PNG und JPG garantiert gleich aus.

import { MM_PER_PX, imposition, isDigital } from "@/lib/flyers/formats";
import type { FlyerDocument } from "@/lib/flyers/schema";
import { MM_PER_INCH } from "@/lib/flyers/units";

/** pdf.js on demand, with the worker the CMS ships in public/ (same version as the package). */
export async function pdfjs() {
  const pdf = await import("pdfjs-dist");
  pdf.GlobalWorkerOptions.workerSrc = "/pdf-worker.mjs";
  return pdf;
}

export type ImageFormat = "png" | "jpeg" | "webp";
/** "0.5x" … "3x": Vielfache der Pixelmaße digitaler Formate; "72"/"150"/"300": dpi bei Druckformaten. */
export type ImageScale = "0.5x" | "1x" | "2x" | "3x" | "72" | "150" | "300";
export const DIGITAL_SCALES: ImageScale[] = ["0.5x", "1x", "2x", "3x"];
export const PRINT_SCALES: ImageScale[] = ["72", "150", "300"];
/** Größte Bildkante; darüber wird verkleinert (Browser-Grenze für Canvas). */
export const MAX_IMAGE_EDGE = 12000;

export const imageExtension = (format: ImageFormat) => (format === "jpeg" ? "jpg" : format);

/** Pixelbreite einer Seite in der gewählten Größe. */
export function pixelWidth(widthMm: number, scale: ImageScale): number {
  if (scale.endsWith("x")) return Math.max(1, Math.round((widthMm / MM_PER_PX) * parseFloat(scale)));
  return Math.max(1, Math.round((widthMm / MM_PER_INCH) * Number(scale)));
}

/** Pixelmaße einer Seite, auf MAX_IMAGE_EDGE begrenzt. */
export function pixelSize(widthMm: number, heightMm: number, scale: ImageScale): { width: number; height: number } {
  let width = pixelWidth(widthMm, scale);
  let height = Math.round(width * (heightMm / widthMm));
  const factor = Math.min(1, MAX_IMAGE_EDGE / Math.max(width, height));
  width = Math.round(width * factor);
  height = Math.round(height * factor);
  return { width, height };
}

/** Die Seiten des PDFs, aus dem die Bilder entstehen, in mm. Gefaltete Formate: ein Bogen mit mehreren Seiten je Bild. */
export function imagePages(doc: FlyerDocument): { width: number; height: number }[] {
  return imposition(doc.type, {
    orientation: doc.orientation,
    ids: doc.panels.map(panel => panel.id),
    size: doc.size,
  }).map(page => ({ width: page.width, height: page.height }));
}

/** Nur bestimmte Seiten (0-basiert) eines PDFs behalten. */
export async function selectPdfPages(bytes: Uint8Array, indices: number[]): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const source = await PDFDocument.load(bytes);
  const target = await PDFDocument.create();
  target.setTitle(source.getTitle() ?? "");
  target.setAuthor(source.getAuthor() ?? "");
  const pages = await target.copyPages(
    source,
    indices.filter(index => index < source.getPageCount()),
  );
  for (const page of pages) target.addPage(page);
  return target.save();
}

export function defaultScale(doc: FlyerDocument): ImageScale {
  return isDigital(doc.type, doc.size) ? "1x" : "150";
}

/** Rendert jede PDF-Seite als Bild. Reihenfolge = Seitenreihenfolge des Designs. */
export async function pdfToImages(
  pdfBytes: Uint8Array,
  doc: FlyerDocument,
  format: ImageFormat,
  scale: ImageScale,
  progress?: (page: number, total: number) => void,
  /** quality: 0–1 für JPG/WebP; only: nur diese Seiten (0-basiert). */
  extra: { quality?: number; only?: number[] } = {},
): Promise<Blob[]> {
  const sizes = imagePages(doc);
  const pdf = await (await pdfjs()).getDocument({ data: pdfBytes.slice() }).promise;
  const blobs: Blob[] = [];
  const wanted = extra.only?.length
    ? extra.only.map(index => index + 1)
    : Array.from({ length: pdf.numPages }, (_, i) => i + 1);
  for (const [position, index] of wanted.filter(page => page <= pdf.numPages).entries()) {
    progress?.(position + 1, wanted.length);
    const page = await pdf.getPage(index);
    const base = page.getViewport({ scale: 1 });
    const size = sizes[index - 1] ?? sizes[0];
    const target = pixelSize(size.width, size.height, scale).width;
    const viewport = page.getViewport({ scale: target / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    blobs.push(
      await new Promise<Blob>((resolve, reject) =>
        canvas.toBlob(
          blob => (blob ? resolve(blob) : reject(new Error("Das Bild konnte nicht erzeugt werden."))),
          format === "png" ? "image/png" : format === "webp" ? "image/webp" : "image/jpeg",
          extra.quality ?? 0.92,
        ),
      ),
    );
  }
  await pdf.cleanup();
  return blobs;
}

export function downloadBlob(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

export async function zipFiles(files: { name: string; blob: Blob }[]): Promise<Blob> {
  const { zipSync } = await import("fflate");
  const entries: Record<string, Uint8Array> = {};
  for (const file of files) entries[file.name] = new Uint8Array(await file.blob.arrayBuffer());
  return new Blob([zipSync(entries, { level: 0 })], { type: "application/zip" });
}
