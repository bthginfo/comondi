// Ein Export für alle Wege: Button „Herunterladen“ und npm run export (automation.ts) nutzen dieselbe Funktion.
// Erst entsteht das PDF mit echten Schriften, daraus die Bilder (PNG, JPG, WebP) – so sehen alle Dateien gleich aus.

import { hasFreePages } from "@/lib/flyers/formats";
import type { AdminMessageValues } from "@/lib/admin-i18n/locale";
import type { FlyerDocument } from "@/lib/flyers/schema";
import type { ExportIssue } from "./pdf-export";
import { imageExtension, type ImageFormat, type ImageScale } from "./image-export";

/** Meldet den Fortschritt: deutscher Text mit Platzhaltern, übersetzt wird erst bei der Anzeige. */
export type ExportProgress = (text: string, values?: AdminMessageValues) => void;
export type ExportFormat = ImageFormat | "pdf";

export interface ExportOptions {
  format: ExportFormat;
  scale: ImageScale;
  /** Kleinere Datei (JPG/WebP mit etwas stärkerer Kompression). */
  small?: boolean;
  /** Nur diese Seiten (0-basiert); leer = alle. Nur bei Formaten mit freien Seiten. */
  pages?: number[];
  cropMarks?: boolean;
  nUp?: boolean;
}

export interface ExportOutput {
  files: { name: string; blob: Blob }[];
  issues: ExportIssue[];
}

export async function runExport(
  name: string,
  doc: FlyerDocument,
  options: ExportOptions,
  author: string,
  progress?: ExportProgress,
  text?: Parameters<typeof import("./pdf-export").exportFlyerPdf>[5],
): Promise<ExportOutput> {
  const { exportFlyerPdf } = await import("./pdf-export");
  const { pdfToImages, selectPdfPages } = await import("./image-export");
  const images = options.format !== "pdf";
  const result = await exportFlyerPdf(
    name,
    doc,
    images ? { cropMarks: false, nUp: false } : { cropMarks: Boolean(options.cropMarks), nUp: Boolean(options.nUp) },
    author,
    progress,
    text,
  );
  const only = hasFreePages(doc.type) && options.pages?.length ? [...options.pages].sort((a, b) => a - b) : undefined;
  const base = result.fileName.replace(/\.pdf$/, "");
  const pageSuffix = only && only.length === 1 ? `-seite-${only[0] + 1}` : "";
  if (!images) {
    const bytes = only ? await selectPdfPages(result.bytes, only) : result.bytes;
    return {
      files: [{ name: `${base}${pageSuffix}.pdf`, blob: new Blob([bytes as BlobPart], { type: "application/pdf" }) }],
      issues: result.issues,
    };
  }
  const format = options.format as ImageFormat;
  const blobs = await pdfToImages(
    result.bytes,
    doc,
    format,
    options.scale,
    (page, total) => progress?.("Bild {page} von {total} wird gerendert …", { page, total }),
    { quality: options.small ? 0.78 : 0.92, only },
  );
  const numbers = only ?? blobs.map((_, index) => index);
  const ending = imageExtension(format);
  const files = blobs.map((blob, index) => ({
    name:
      blobs.length > 1
        ? `${base}-${String(numbers[index] + 1).padStart(2, "0")}.${ending}`
        : `${base}${pageSuffix || (doc.panels.length > 1 ? `-${String(numbers[0] + 1).padStart(2, "0")}` : "")}.${ending}`,
    blob,
  }));
  return { files, issues: result.issues };
}
