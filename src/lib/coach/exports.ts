import { makeCoachHtml } from "./export-page";
import type { CoachExportOptions } from "./export-parts";
import type { CoachPlay } from "./model";

export { makeCoachHtml };
export type { CoachExportOptions };

function download(content: BlobPart, type: string, title: string, extension: "html" | "pdf") {
  const name = title
    .replaceAll("ß", "ss")
    .replace(/[äöüÄÖÜ]/gu, letter => letter + "e")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/gi, "-")
    .replace(/^-|-$/g, "")
    .toLowerCase();
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${name || "taktik"}.${extension}`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** The view for the team as a file: plays in every browser, also without a network. */
export function downloadCoachHtml(play: CoachPlay, options: CoachExportOptions = {}) {
  download(makeCoachHtml(play, options), "text/html;charset=utf-8", play.title, "html");
}

/** An overview and one sheet for every phase, as on the screen or as ink on white paper. */
export async function downloadCoachPdf(play: CoachPlay, options: CoachExportOptions = {}) {
  const { makeCoachPdf } = await import("./export-pdf");
  download(new Uint8Array(await makeCoachPdf(play, options)), "application/pdf", play.title, "pdf");
}
