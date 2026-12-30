"use client";

// Download of a design from the Social Studio: as pictures, as a video, or as a file that can be opened again.

import { useEffect, useRef, useState } from "react";
import { FileJson, Film, Image as ImageIcon } from "lucide-react";
import { Button, Field, Select, Toggle } from "@/components/admin/admin-ui";
import { useAdminLanguage } from "@/components/admin/admin-language";
import { ExportSheet, type ExportDone } from "@/components/admin/studio/export-sheet";
import { fitInto } from "@/components/admin/studio/start";
import { PHONE_ROOM, useMedia } from "@/components/admin/studio/workroom";
import { clone } from "@/lib/social/editing";
import {
  downloadBlob,
  exportBundle,
  exportImages,
  exportProgressText,
  imageBlob,
  safeFilename,
  videoBlob,
  type ExportProgress,
} from "@/lib/social/export";
import {
  durationOf,
  formatOf,
  projectSchema,
  type SocialProject,
  type SocialProjectSummary,
  type SocialSnapshot,
} from "@/lib/social/model";
import { CanvasPreview } from "./canvas-preview";
import styles from "./social.module.css";

type Purpose = "png" | "jpeg" | "video" | "json";

export function ExportDesign({
  project,
  slideIndex,
  savedDesigns,
  request,
  message,
  onBusy,
  onClose,
}: {
  project: SocialProject;
  slideIndex: number;
  /** Only designs this website has saved: built-in templates (revision 0) are not part of a series. */
  savedDesigns: SocialProjectSummary[];
  request: <T>(path: string) => Promise<T>;
  message: (reason: unknown) => string;
  onBusy: (busy: boolean) => void;
  onClose: () => void;
}) {
  const { t, language } = useAdminLanguage();
  const format = formatOf(project);
  const [purpose, setPurpose] = useState<Purpose>(project.kind === "reel" ? "video" : "png");
  const [transparent, setTransparent] = useState(false);
  const [batchKind, setBatchKind] = useState<"post" | "reel">(project.kind);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [exportError, setExportError] = useState("");
  const [done, setDone] = useState<ExportDone | null>(null);
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  const pages = project.slides.length;
  const seconds = (durationOf(project) / 1000).toLocaleString(language === "en" ? "en-GB" : "de-DE", {
    maximumFractionDigits: 1,
  });

  async function start(scope: "current" | "batch" = "current") {
    if (exporting) return;
    setExporting(true);
    onBusy(true);
    setExportError("");
    const abort = new AbortController();
    controller.current = abort;
    setProgress({ fraction: 0, label: "Export vorbereiten" });
    const options = { signal: abort.signal, onProgress: setProgress };
    try {
      if (scope === "batch") {
        const selection = savedDesigns.filter(item => item.kind === batchKind);
        const docs: SocialProject[] = [];
        for (let index = 0; index < selection.length; index++) {
          if (abort.signal.aborted) throw new DOMException("Abgebrochen", "AbortError");
          setProgress({
            fraction: 0,
            label: t("Designs laden, {0} von {1}", { 0: index + 1, 1: selection.length }),
          });
          docs.push((await request<SocialSnapshot>(`/projects/${encodeURIComponent(selection[index].id)}`)).project);
        }
        if (!docs.length) throw new Error("Für diese Auswahl gibt es noch keine gespeicherten Entwürfe.");
        const filename = `Social-${batchKind === "reel" ? "Reels" : "Posts"}`;
        await exportBundle(docs, { ...options, includeVideo: batchKind === "reel", filename });
        setDone({ name: `${filename}.zip` });
        return;
      }
      const value = projectSchema.parse(clone(project));
      const name = safeFilename(value.title);
      if (purpose === "json") {
        const file = new File([JSON.stringify(value, null, 2)], `${name}.social.json`, { type: "application/json" });
        downloadBlob(file, file.name);
        setDone({ name: file.name, files: [file] });
      } else if (purpose === "video") {
        const result = await videoBlob(value, options);
        const file = new File([result.blob], `${name}.${result.extension}`, { type: result.blob.type });
        downloadBlob(file, file.name);
        setDone({ name: file.name, files: [file] });
      } else if (pages === 1) {
        const blob = await imageBlob(value, 0, purpose, purpose === "png" && transparent);
        const file = new File([blob], `${name}.${purpose === "png" ? "png" : "jpg"}`, { type: blob.type });
        downloadBlob(file, file.name);
        setDone({ name: file.name, files: [file] });
      } else {
        await exportImages(value, { ...options, format: purpose, transparent });
        setDone({ name: `${name}.zip` });
      }
    } catch (reason) {
      setExportError(
        reason instanceof DOMException && reason.name === "AbortError"
          ? "Abgebrochen. Ihr Design ist unverändert."
          : message(reason),
      );
    } finally {
      setExporting(false);
      onBusy(false);
      setProgress(null);
      controller.current = null;
    }
  }

  const posts = savedDesigns.filter(item => item.kind === "post").length;
  const reels = savedDesigns.filter(item => item.kind === "reel").length;
  // The floor of the sheet is lower on phones (admin/studio/export-sheet.module.css): the design has to fit on it whole.
  const phone = useMedia(PHONE_ROOM);
  const low = useMedia("(max-height: 500px) and (min-width: 600px)");
  const box = fitInto(
    low
      ? { width: 260, height: window.innerHeight * 0.9 - 154 }
      : phone
        ? { width: 300, height: Math.min(window.innerHeight * 0.34, 300) - 32 }
        : { width: 380, height: 400 },
    format.width,
    format.height,
  );
  return (
    <ExportSheet
      title={t("Herunterladen")}
      data={{ "data-social-export": "" }}
      startData={{ "data-action": "social-export" }}
      preview={
        <span className={styles.exportView} style={{ width: box.width }}>
          <CanvasPreview project={project} index={slideIndex} label="" width={box.width} />
        </span>
      }
      label={t("Wofür brauchen Sie die Datei?")}
      choices={[
        {
          id: "png",
          label: pages > 1 ? t("Bilder zum Posten") : t("Bild zum Posten"),
          note:
            pages > 1
              ? t("{count} PNG-Dateien mit {size} Pixeln, zusammen als ZIP", {
                  count: pages,
                  size: `${format.width} × ${format.height}`,
                })
              : t("PNG, {size} Pixel, gestochen scharf", { size: `${format.width} × ${format.height}` }),
          icon: ImageIcon,
          data: { "data-export-format": "png" },
        },
        {
          id: "jpeg",
          label: pages > 1 ? t("Kleine Bilder für E-Mail und Chat") : t("Kleines Bild für E-Mail und Chat"),
          note: t("JPEG, gleiche Größe, weniger Speicherplatz"),
          icon: ImageIcon,
          data: { "data-export-format": "jpeg" },
        },
        {
          id: "video",
          label: project.kind === "reel" ? t("Reel als Video") : t("Video mit Bewegung"),
          note: t("MP4, {seconds} Sekunden, ohne Ton", { seconds }),
          icon: Film,
          data: { "data-export-format": "video" },
        },
        {
          id: "json",
          label: t("Design zum Weiterbearbeiten"),
          note: t("Eine Datei, die sich im Social-Studio wieder öffnen lässt"),
          icon: FileJson,
          data: { "data-export-format": "json" },
        },
      ]}
      value={purpose}
      onChoose={id => setPurpose(id as Purpose)}
      note={
        purpose === "video"
          ? t("Kann Ihr Browser kein MP4 schreiben, erhalten Sie eine WebM-Datei.")
          : purpose === "json"
            ? t("Hochgeladene Bilder bleiben mit dieser Website verknüpft.")
            : pages > 1
              ? t("Der Begleittext liegt als Textdatei dabei.")
              : undefined
      }
      action={t("Herunterladen")}
      onStart={() => void start()}
      run={progress && { fraction: progress.fraction, label: exportProgressText(progress.label, t) }}
      onStop={() => controller.current?.abort()}
      error={exportError ? t(exportError) : undefined}
      done={done}
      onAgain={() => setDone(null)}
      onClose={() => {
        if (!exporting) onClose();
      }}
    >
      <details className="cms-details">
        <summary>{t("Genauer einstellen")}</summary>
        <div className={styles.stack}>
          {purpose === "png" && (
            <Toggle label={t("Ohne Hintergrund")} checked={transparent} onChange={setTransparent} />
          )}
          <Field label={t("Alle gesicherten Designs auf einmal")}>
            <Select
              value={batchKind}
              disabled={exporting}
              onChange={event => setBatchKind(event.target.value as "post" | "reel")}
            >
              <option value="post">{t("{count} Beiträge", { count: posts })}</option>
              <option value="reel">{t("{count} Reels", { count: reels })}</option>
            </Select>
          </Field>
          <Button
            disabled={exporting || !savedDesigns.some(item => item.kind === batchKind)}
            onClick={() => void start("batch")}
          >
            {t("Als ZIP herunterladen")}
          </Button>
        </div>
      </details>
    </ExportSheet>
  );
}
