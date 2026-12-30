"use client";

// Video herunterladen: die Szenen auf dem Leuchttisch, Wofür? (Reel, scharf, WhatsApp, Website, GIF) und ein Knopf.
// Format, Größe, Qualität und Ton liegen dahinter; dazu Fortschritt, Abbrechen und die Länge für die Plattform.

import {
  ChevronRight,
  CircleAlert,
  Clapperboard,
  Film,
  Globe,
  MessageCircle,
  Repeat,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { MM_PER_PX, specsOf } from "@/lib/flyers/formats";
import { PLATFORM_BY_ID, presetFor } from "@/lib/flyers/format-catalog";
import type { FlyerDocument } from "@/lib/flyers/schema";
import { formatTime, timelineOf } from "@/lib/flyers/video";
import { Toggle, errorMessage } from "../../admin-ui";
import { ExportSheet, type ExportDone, type ExportRun } from "../../studio/export-sheet";
import { PanelView } from "../element-view";
import { LightTable } from "../light-table";
import { useFlyerText } from "../i18n";
import type { VideoFormat, VideoQuality } from "./encode";
import { videoSlug } from "@/lib/flyers/video";
import fs from "../flyers.module.css";
import styles from "./video.module.css";

const FORMATS: Record<VideoFormat, string> = { mp4: "MP4", webm: "WebM", gif: "GIF" };
type Purpose = "reel" | "scharf" | "klein" | "web" | "gif";
const PURPOSES: {
  id: Purpose;
  label: string;
  hint: string;
  format: VideoFormat;
  scale: number;
  quality: VideoQuality;
  audio: boolean;
  icon: LucideIcon;
}[] = [
  {
    id: "reel",
    label: "Reel, TikTok, Shorts",
    hint: "MP4 in Originalgröße, mit Ton",
    format: "mp4",
    scale: 1,
    quality: "standard",
    audio: true,
    icon: Clapperboard,
  },
  {
    id: "scharf",
    label: "Extra scharf",
    hint: "MP4 in höchster Qualität",
    format: "mp4",
    scale: 1,
    quality: "hoch",
    audio: true,
    icon: Film,
  },
  {
    id: "klein",
    label: "WhatsApp & E-Mail",
    hint: "MP4 in halber Größe, kleine Datei",
    format: "mp4",
    scale: 0.5,
    quality: "klein",
    audio: true,
    icon: MessageCircle,
  },
  {
    id: "web",
    label: "Website",
    hint: "WebM ohne Ton, klein",
    format: "webm",
    scale: 1,
    quality: "standard",
    audio: false,
    icon: Globe,
  },
  {
    id: "gif",
    label: "GIF",
    hint: "Animiert, ohne Ton, max. 720 px",
    format: "gif",
    scale: 1,
    quality: "standard",
    audio: false,
    icon: Repeat,
  },
];

export function VideoExportDialog({
  name,
  doc,
  onClose,
  onStill,
}: {
  name: string;
  doc: FlyerDocument;
  onClose: () => void;
  /** Statt Video ein Standbild (PNG/JPG/PDF) – öffnet den normalen Export. */
  onStill: () => void;
}) {
  const { t, dims } = useFlyerText();
  const preset = presetFor(doc);
  const hint = preset?.video;
  const { scenes, total } = timelineOf(doc);
  const specs = specsOf(doc);
  const spec = specs[0];
  const [purpose, setPurpose] = useState<Purpose>(preset?.exportAs === "gif" ? "gif" : "reel");
  const chosen = PURPOSES.find(entry => entry.id === purpose)!;
  const [format, setFormat] = useState<VideoFormat>(chosen.format);
  const [scale, setScale] = useState(chosen.scale);
  const [quality, setQuality] = useState<VideoQuality>(chosen.quality);
  const [audio, setAudio] = useState(chosen.audio);
  const [fps, setFps] = useState<number>(doc.video?.fps ?? 30);
  const [run, setRun] = useState<ExportRun | null>(null);
  const [error, setError] = useState("");
  const [done, setDone] = useState<ExportDone | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const hasSound =
    Boolean(doc.video?.music) ||
    doc.panels.some(panel =>
      panel.elements.some(element => element.type === "image" && element.video && !element.video.muted),
    );
  const basePx = { w: Math.round(spec.width / MM_PER_PX), h: Math.round(spec.height / MM_PER_PX) };
  let outW = Math.round((basePx.w * scale) / 2) * 2;
  let outH = Math.round((basePx.h * scale) / 2) * 2;
  if (format === "gif") {
    const factor = Math.min(1, 720 / Math.max(outW, outH));
    outW = Math.round((outW * factor) / 2) * 2;
    outH = Math.round((outH * factor) / 2) * 2;
  }

  function applyPurpose(id: Purpose) {
    const entry = PURPOSES.find(item => item.id === id)!;
    setPurpose(id);
    setFormat(entry.format);
    setScale(entry.scale);
    setQuality(entry.quality);
    setAudio(entry.audio);
    if (entry.format === "gif") setFps(12);
    else setFps(doc.video?.fps ?? 30);
  }

  async function create() {
    if (run) return;
    setError("");
    const controller = new AbortController();
    abort.current = controller;
    setRun({ fraction: 0, label: t("Wird vorbereitet …") });
    try {
      const { renderVideo } = await import("./encode");
      const result = await renderVideo(name, doc, {
        format,
        scale,
        fps,
        quality,
        audio,
        signal: controller.signal,
        onProgress: (text, fraction, values) =>
          setRun(previous => ({ label: t(text, values), fraction: fraction ?? previous?.fraction ?? 0 })),
      });
      const file = `${videoSlug(name)}.${result.extension}`;
      const { downloadBlob } = await import("../image-export");
      downloadBlob(result.blob, file);
      setDone({ name: file, files: [new File([result.blob], file, { type: result.blob.type })] });
    } catch (problem) {
      if ((problem as Error)?.name !== "AbortError") setError(errorMessage(problem, t));
    } finally {
      setRun(null);
      abort.current = null;
    }
  }

  const tooLong = hint && total > hint.max;
  const outsideIdeal = hint && !tooLong && (total < hint.ideal[0] || total > hint.ideal[1]);
  const barMax = hint ? Math.max(hint.max, total) * 1.05 : 1;
  const busy = run !== null;

  return (
    <ExportSheet
      title={t("Video herunterladen")}
      description={t("{time}, {w} × {h} px. Alles wird auf Ihrem Rechner berechnet.", {
        time: formatTime(total),
        w: outW,
        h: outH,
      })}
      help="flyer-video-export"
      startData={{ "data-action": "video-export" }}
      previewLabel={t("Szenen")}
      preview={
        <LightTable
          sheets={doc.panels.map((panel, index) => {
            const size = specs.find(entry => entry.id === panel.id) ?? spec;
            const start = formatTime(scenes[index]?.start ?? 0);
            return {
              id: panel.id,
              width: size.width,
              height: size.height,
              caption: start,
              name: `${t("Szene {number}", { number: index + 1 })}, ${start}, ${dims(size.width, size.height)}`,
              draw: pixels => <PanelView panel={panel} width={size.width} height={size.height} scale={pixels / 8} />,
            };
          })}
        />
      }
      label={t("Wofür?")}
      choices={PURPOSES.map(entry => ({
        id: entry.id,
        label: t(entry.label),
        note: t(entry.hint),
        icon: entry.icon,
        data: { "data-video-purpose": entry.id },
      }))}
      value={purpose}
      onChoose={id => applyPurpose(id as Purpose)}
      note={busy ? t("Das Fenster offen lassen. Ein 30-Sekunden-Reel dauert meist unter einer Minute.") : undefined}
      action={
        format === "gif" ? t("GIF herunterladen") : t("Video als {format} herunterladen", { format: FORMATS[format] })
      }
      onStart={() => void create()}
      run={run}
      onStop={() => abort.current?.abort()}
      error={error || undefined}
      done={done}
      after={
        done && (
          <button type="button" className={styles.stillRow} onClick={onStill}>
            <span>
              <strong>{t("Titelbild dazu")}</strong>
              <small>{t("Eine Szene als PNG, JPG oder PDF")}</small>
            </span>
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        )
      }
      onAgain={() => setDone(null)}
      onClose={() => {
        abort.current?.abort();
        onClose();
      }}
    >
      {hint && preset && (
        <div className={styles.length}>
          <div className={styles.platformBar} aria-hidden="true">
            <span
              style={{
                left: `${(hint.ideal[0] / barMax) * 100}%`,
                width: `${((hint.ideal[1] - hint.ideal[0]) / barMax) * 100}%`,
              }}
            />
            <i style={{ left: `${(Math.min(total, barMax) / barMax) * 100}%` }} />
          </div>
          <p>
            <strong>{t("Länge für {platform}", { platform: t(PLATFORM_BY_ID[preset.platform].name) })}</strong>{" "}
            {t("Ihr Video dauert {time}. Ideal sind {from} bis {to} s, höchstens {max} s.", {
              time: formatTime(total),
              from: hint.ideal[0],
              to: hint.ideal[1],
              max: hint.max,
            })}
            {outsideIdeal && ` ${t(hint.note)}`}
          </p>
          {tooLong && (
            <p className={styles.warn}>
              <CircleAlert size={17} strokeWidth={1.75} aria-hidden="true" />
              <span>
                {t(
                  "Zu lang für {name}: Die Plattform schneidet ab oder lehnt das Video ab. Szenen kürzen (Zeitleiste: Rand ziehen).",
                  { name: t(preset.name) },
                )}
              </span>
            </p>
          )}
        </div>
      )}
      <div className={fs.exportMore} inert={busy}>
        <details className="cms-details">
          <summary>{t("Genauer einstellen")}</summary>
          <div className={fs.fine}>
            <div className={fs.fineRow}>
              <span>{t("Dateiformat")}</span>
              <div className={fs.segmented} role="radiogroup" aria-label={t("Dateiformat")}>
                {(["mp4", "webm", "gif"] as const).map(entry => (
                  <button
                    key={entry}
                    type="button"
                    role="radio"
                    aria-checked={format === entry}
                    data-video-format={entry}
                    disabled={busy}
                    onClick={() => {
                      setFormat(entry);
                      if (entry === "gif") {
                        setFps(12);
                        setAudio(false);
                      } else if (fps < 24) setFps(doc.video?.fps ?? 30);
                    }}
                  >
                    {FORMATS[entry]}
                    {entry === "mp4" && <span className={fs.recommended}>{t("empfohlen")}</span>}
                  </button>
                ))}
              </div>
              <p className={fs.hint}>
                {format === "mp4"
                  ? t("MP4 (H.264): läuft überall – Instagram, TikTok, YouTube, WhatsApp, iPhone, PowerPoint.")
                  : format === "webm"
                    ? t(
                        "WebM: klein und scharf für Websites. Nicht jede App spielt es ab – für Social Media lieber MP4.",
                      )
                    : t("GIF: läuft überall ohne Play-Taste, aber ohne Ton und mit höchstens 256 Farben. Kurz halten.")}
              </p>
            </div>
            {format !== "gif" && (
              <>
                <div className={fs.fineRow}>
                  <span>{t("Größe")}</span>
                  <div className={fs.segmented} role="radiogroup" aria-label={t("Größe")}>
                    {[0.5, 1, 2].map(entry => (
                      <button
                        key={entry}
                        type="button"
                        role="radio"
                        aria-checked={scale === entry}
                        disabled={busy}
                        onClick={() => setScale(entry)}
                      >
                        {entry === 0.5 ? t("Halb") : entry === 1 ? t("Original") : t("Doppelt (4K)")}
                      </button>
                    ))}
                  </div>
                </div>
                <div className={fs.fineRow}>
                  <span>{t("Qualität")}</span>
                  <div className={fs.segmented} role="radiogroup" aria-label={t("Qualität")}>
                    {(["klein", "standard", "hoch"] as const).map(entry => (
                      <button
                        key={entry}
                        type="button"
                        role="radio"
                        aria-checked={quality === entry}
                        disabled={busy}
                        onClick={() => setQuality(entry)}
                      >
                        {entry === "klein"
                          ? t("Kleine Datei")
                          : entry === "standard"
                            ? t("Standard")
                            : t("Höchste Qualität")}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
            <div className={fs.fineRow}>
              <span>{t("Bilder pro Sekunde")}</span>
              <div className={fs.segmented} role="radiogroup" aria-label={t("Bilder pro Sekunde")}>
                {(format === "gif" ? [10, 12, 15] : [24, 25, 30, 60]).map(entry => (
                  <button
                    key={entry}
                    type="button"
                    role="radio"
                    aria-checked={fps === entry}
                    disabled={busy}
                    onClick={() => setFps(entry)}
                  >
                    {entry}
                  </button>
                ))}
              </div>
            </div>
            {format !== "gif" && (
              <Toggle
                checked={audio && hasSound}
                disabled={!hasSound || busy}
                onChange={setAudio}
                label={t("Mit Ton (Musik und Clip-Ton)")}
                hint={hasSound ? undefined : t("Dieses Video hat keine Musik und keine Clips mit Ton.")}
              />
            )}
          </div>
        </details>
        <details className="cms-details">
          <summary>{t("Tipps")}</summary>
          <ul className={fs.steps}>
            <li>
              {t("Lizenzierte Musik der App nutzen? Dann hier ohne Ton exportieren und Musik in der App wählen.")}
            </li>
            <li>{t("Ruckelt die Vorschau? Der Export ist trotzdem flüssig – er rechnet Bild für Bild.")}</li>
            <li>{t("Am besten in Google Chrome exportieren; Safari kann manche Formate nicht erstellen.")}</li>
          </ul>
        </details>
        <button type="button" className={styles.stillRow} onClick={onStill} disabled={busy}>
          <span>
            <strong>{t("Lieber ein Standbild")}</strong>
            <small>{t("Titelbild für Reels und TikTok als PNG, JPG oder PDF")}</small>
          </span>
          <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
        </button>
      </div>
    </ExportSheet>
  );
}
