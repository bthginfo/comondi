"use client";

// Download sheet: the pages on a light table, what the file is for, one button. Format, size, crop marks and how to print
// open below; a PDF is checked for printing before it is made.

import { useEffect, useState } from "react";
import {
  CircleAlert,
  CircleCheck,
  FileText,
  Globe,
  Image as ImageIcon,
  Info,
  MessageCircle,
  Printer,
  Scissors,
  ZoomIn,
} from "lucide-react";
import { hasFreePages, formatInfo, imposition, isDigital, nUpGrid, printAdvice, specsOf } from "@/lib/flyers/formats";
import { PLATFORM_BY_ID, presetFor } from "@/lib/flyers/format-catalog";
import { DIGITAL_SCALES, PRINT_SCALES, defaultScale, imagePages, pixelSize, type ImageScale } from "./image-export";
import type { ExportFormat } from "./export-run";
import type { FlyerDocument } from "@/lib/flyers/schema";
import { LoaderCircle, Toggle, errorMessage } from "../admin-ui";
import { ExportSheet, type ExportChoice, type ExportDone, type ExportRun } from "../studio/export-sheet";
import { PanelView } from "./element-view";
import { LightTable, type TableSheet } from "./light-table";
import type { ExportIssue } from "./pdf-export";
import { useFlyerText } from "./i18n";
import styles from "./flyers.module.css";

interface Purpose {
  id: string;
  label: string;
  hint: string;
  icon: ExportChoice["icon"];
  apply: () => void;
  active: boolean;
}

/** What should be looked at before printing, page by page. */
function Issues({ issues, name }: { issues: ExportIssue[]; name: (panel: ExportIssue["panel"]) => string }) {
  return (
    <ul className={styles.issues}>
      {issues.map((issue, index) => (
        <li key={index} data-severity={issue.severity}>
          {issue.severity === "warning" ? (
            <CircleAlert size={17} strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Info size={17} strokeWidth={1.75} aria-hidden="true" />
          )}
          <span>
            <strong>{name(issue.panel)}:</strong> {issue.message}
          </span>
        </li>
      ))}
    </ul>
  );
}

export function ExportDialog({
  name,
  doc,
  author,
  onClose,
}: {
  name: string;
  doc: FlyerDocument;
  author: string;
  onClose: () => void;
}) {
  const { t, language, locale, dims } = useFlyerText();
  const info = formatInfo[doc.type];
  const digital = isDigital(doc.type, doc.size);
  const [cropMarks, setCropMarks] = useState(false);
  const [nUp, setNUp] = useState(false);
  const preset = presetFor(doc);
  const recommended: ExportFormat =
    preset && preset.exportAs !== "mp4" && preset.exportAs !== "gif" ? preset.exportAs : digital ? "png" : "pdf";
  const [mode, setMode] = useState<ExportFormat>(recommended);
  const [scale, setScale] = useState<ImageScale>(defaultScale(doc));
  const [small, setSmall] = useState(false);
  /** Seitenauswahl (0-basiert), leer = alle. Nur bei Formaten mit freien Seiten. */
  const [only, setOnly] = useState<number[]>([]);
  const freePages = hasFreePages(doc.type) && doc.panels.length > 1;
  const images = imagePages(doc);
  const imageCount = (freePages && only.length) || images.length;
  // Schnellwahl „Wofür?“: setzt Dateiformat, Größe und Druckoptionen auf einmal.
  const purposes: Purpose[] = digital
    ? [
        {
          id: "social",
          label: "Social Media",
          hint: "PNG, Originalgröße",
          icon: ImageIcon,
          apply: () => {
            setMode("png");
            setScale("1x");
            setSmall(false);
          },
          active: mode === "png" && scale === "1x",
        },
        {
          id: "scharf",
          label: "Extra scharf",
          hint: "PNG, doppelte Größe",
          icon: ZoomIn,
          apply: () => {
            setMode("png");
            setScale("2x");
            setSmall(false);
          },
          active: mode === "png" && scale === "2x",
        },
        {
          id: "messenger",
          label: "WhatsApp & E-Mail",
          hint: "JPG, klein",
          icon: MessageCircle,
          apply: () => {
            setMode("jpeg");
            setScale("1x");
            setSmall(true);
          },
          active: mode === "jpeg" && small,
        },
        {
          id: "web",
          label: "Website",
          hint: "WebP, klein und scharf",
          icon: Globe,
          apply: () => {
            setMode("webp");
            setScale("1x");
            setSmall(true);
          },
          active: mode === "webp",
        },
        {
          id: "pdf",
          label: "PDF zum Weitergeben",
          hint: "z. B. Präsentation, LinkedIn-Dokument",
          icon: FileText,
          apply: () => setMode("pdf"),
          active: mode === "pdf",
        },
      ]
    : [
        {
          id: "zuhause",
          label: "Zu Hause drucken",
          hint: "PDF ohne Schnittmarken",
          icon: Printer,
          apply: () => {
            setMode("pdf");
            setCropMarks(false);
          },
          active: mode === "pdf" && !cropMarks,
        },
        {
          id: "druckerei",
          label: "Für die Druckerei",
          hint: "PDF, 3 mm Beschnitt, Schnittmarken",
          icon: Scissors,
          apply: () => {
            setMode("pdf");
            setNUp(false);
            setCropMarks(true);
          },
          active: mode === "pdf" && cropMarks,
        },
        {
          id: "vorschau",
          label: "Vorschau verschicken",
          hint: "JPG, klein, 150 dpi",
          icon: MessageCircle,
          apply: () => {
            setMode("jpeg");
            setScale("150");
            setSmall(true);
          },
          active: mode === "jpeg",
        },
        {
          id: "bild",
          label: "Bild in hoher Qualität",
          hint: "PNG, 300 dpi",
          icon: ImageIcon,
          apply: () => {
            setMode("png");
            setScale("300");
            setSmall(false);
          },
          active: mode === "png",
        },
        {
          id: "web",
          label: "Website / Social",
          hint: "WebP, 150 dpi",
          icon: Globe,
          apply: () => {
            setMode("webp");
            setScale("150");
            setSmall(true);
          },
          active: mode === "webp",
        },
      ];
  const [run, setRun] = useState<ExportRun | null>(null);
  const [error, setError] = useState("");
  const [issues, setIssues] = useState<ExportIssue[] | null>(null);
  // "Druckfertig?": the check runs as soon as the dialog opens (it also loads the PDF code the download needs).
  const [check, setCheck] = useState<ExportIssue[] | null>(null);
  useEffect(() => {
    let active = true;
    void import("./pdf-export")
      .then(module => {
        if (active) setCheck(module.preflight(doc, {}, t));
      })
      .catch(() => {
        if (active) setCheck([]);
      });
    return () => {
      active = false;
    };
  }, [doc, t]);
  const shownIssues = issues ?? check;
  const warnings = (shownIssues ?? []).filter(issue => issue.severity === "warning").length;
  const [done, setDone] = useState<ExportDone | null>(null);
  const grid = nUpGrid(doc.type, doc.orientation);
  const options = {
    orientation: doc.orientation,
    ids: doc.panels.map(panel => panel.id),
    size: doc.size,
    nUp: nUp && Boolean(grid),
    cropMarks: cropMarks && !(nUp && grid),
  };
  const pages = imposition(doc.type, options);
  const advice = printAdvice(doc.type, { ...options, locale });
  const specs = specsOf(doc);
  async function create() {
    if (run) return;
    setError("");
    setRun({ fraction: 0.04, label: t("Wird vorbereitet …") });
    try {
      const { runExport } = await import("./export-run");
      const { downloadBlob, zipFiles } = await import("./image-export");
      const result = await runExport(
        name,
        doc,
        { format: mode, scale, small, pages: freePages ? only : [], cropMarks: options.cropMarks, nUp: options.nUp },
        author,
        // Pages are counted out loud; what comes before them has no number, so the bar only moves on a little.
        (text, values) =>
          setRun(current => ({
            label: t(text, values),
            fraction:
              values?.page && values.total
                ? 0.3 + 0.7 * (Number(values.page) / (Number(values.total) + 1))
                : Math.min(0.9, (current?.fraction ?? 0) + 0.08),
          })),
        { t, language },
      );
      setIssues(result.issues);
      const { files } = result;
      const base = files[0].name.replace(/(-\d{2})?\.[a-z]+$/, "");
      const output =
        files.length > 1
          ? { name: `${base}-${files[0].name.split(".").pop()}.zip`, blob: await zipFiles(files) }
          : files[0];
      downloadBlob(output.blob, output.name);
      setDone({ name: output.name, files: [new File([output.blob], output.name, { type: output.blob.type })] });
    } catch (problem) {
      setError(errorMessage(problem, t));
    } finally {
      setRun(null);
    }
  }

  const paper = advice.paper === "A4" ? t("A4-Papier") : t("Papier im Format {format}", { format: advice.paper });
  const pageName = (panel: ExportIssue["panel"]) => t(specs.find(spec => spec.id === panel)?.label ?? "");
  const folded = doc.type === "wickelfalz" || doc.type === "zickzack" || doc.type === "klappkarte";
  const table: TableSheet[] = pages.map((page, index) => {
    const label = page.copies
      ? t("{label} ({count}× auf A4)", { label: t(page.label), count: page.copies })
      : t(page.label);
    return {
      id: page.sheet + index,
      width: page.width,
      height: page.height,
      caption: freePages ? String(index + 1) : `${label}, ${dims(page.width, page.height)}`,
      name: `${t("Seite {number}: {label}", { number: index + 1, label })}, ${dims(page.width, page.height)}`,
      draw: pixels => (
        <>
          {page.placements.map((placement, position) => {
            const panel = doc.panels.find(entry => entry.id === placement.panel)!;
            const spec = specs.find(entry => entry.id === placement.panel)!;
            return (
              <span
                key={position}
                className={styles.sheetPlace}
                style={{ left: placement.x * pixels, top: placement.y * pixels }}
              >
                <PanelView panel={panel} width={spec.width} height={spec.height} scale={pixels / 8} />
                {page.placements.length > 1 && page.placements.length <= 3 && spec.width * pixels > 78 && (
                  <span className={styles.sheetName} style={{ left: (spec.width * pixels) / 2 }}>
                    {t(spec.label)}
                  </span>
                )}
              </span>
            );
          })}
          {folded &&
            page.placements
              .slice(1)
              .map(placement => (
                <span key={placement.panel} className={styles.sheetFold} style={{ left: placement.x * pixels }} />
              ))}
        </>
      ),
    };
  });

  const printing = (
    <details className="cms-details">
      <summary>{t("So drucken Sie")}</summary>
      <ol className={styles.steps}>
        <li>{t("{paper} einlegen.", { paper })}</li>
        <li>{t("Im Druckdialog „Tatsächliche Größe“ bzw. „100 %“ wählen, nicht „An Seite anpassen“.")}</li>
        {advice.duplex ? (
          <li>
            {advice.edge === "short"
              ? t("Beidseitig drucken und an der kurzen Kante spiegeln (bei Querformat üblich).")
              : t("Beidseitig drucken und an der langen Kante spiegeln.")}
          </li>
        ) : (
          <li>{t("Einseitig drucken.")}</li>
        )}
        {advice.fold && <li>{t(advice.fold)}</li>}
        {options.nUp && <li>{t("Entlang der kurzen Markierungen am Papierrand schneiden.")}</li>}
        <li>
          {t(
            "Bürodrucker lassen am Rand meist 3–5 mm frei; deshalb liegen wichtige Inhalte innerhalb des Sicherheitsabstands.",
          )}
        </li>
      </ol>
      {advice.duplex && (
        <p className={styles.hint}>
          {t(
            "Tipp: Drucken Sie zuerst ein Probeexemplar und halten Sie es gegen das Licht, um Vorder- und Rückseite zu prüfen.",
          )}
        </p>
      )}
    </details>
  );
  const tips = preset ? [...preset.tips, ...PLATFORM_BY_ID[preset.platform].tips] : [];
  const pixels = pixelSize(images[0].width, images[0].height, scale);

  return (
    <ExportSheet
      title={t("Herunterladen")}
      description={`${name}, ${t(info.label)}`}
      help="flyer-export"
      startData={{ "data-help": "flyer-export-create" }}
      previewLabel={freePages ? t("Seiten") : t("Vorschau")}
      preview={
        <LightTable
          sheets={table}
          picked={freePages ? only : undefined}
          onPick={freePages && !run && !done ? setOnly : undefined}
        />
      }
      label={t("Wofür?")}
      choices={purposes.map(entry => ({
        id: entry.id,
        label: t(entry.label),
        note: t(entry.hint),
        icon: entry.icon,
        data: { "data-export-purpose": entry.id },
      }))}
      value={purposes.find(entry => entry.active)?.id ?? ""}
      onChoose={id => purposes.find(entry => entry.id === id)?.apply()}
      note={
        mode === "pdf"
          ? undefined
          : `${t("{width} × {height} px je Seite", { width: pixels.width, height: pixels.height })}${
              imageCount > 1 ? `, ${t("{count} Seiten als ZIP", { count: imageCount })}` : ""
            }`
      }
      action={
        mode === "pdf"
          ? t("PDF herunterladen")
          : imageCount > 1
            ? t("{count} Bilder herunterladen", { count: imageCount })
            : t("Bild herunterladen")
      }
      onStart={() => void create()}
      run={run}
      error={error || undefined}
      done={done}
      after={
        done && (
          <div className={styles.exportAfter}>
            <p className={styles.hint}>
              {t("Nichts angekommen? Dann hält Ihr Browser den Download zurück, meist oben rechts neben der Adresse.")}
            </p>
            {Boolean(issues?.length) && <Issues issues={issues!} name={pageName} />}
            {mode === "pdf" && !digital && printing}
          </div>
        )
      }
      onAgain={() => setDone(null)}
      onClose={() => {
        if (!run) onClose();
      }}
    >
      {mode === "pdf" && (
        <div className={styles.check} aria-live="polite">
          {!shownIssues ? (
            <p data-state="busy">
              <LoaderCircle className="cms-spin" size={18} aria-hidden="true" />
              {t("Wird geprüft …")}
            </p>
          ) : !shownIssues.length ? (
            <p data-state="ready">
              <CircleCheck size={18} strokeWidth={1.75} aria-hidden="true" />
              {t("Alles in Ordnung: Texte liegen im Sicherheitsabstand, Bilder sind scharf genug, QR-Codes lesbar.")}
            </p>
          ) : (
            <>
              <p data-state={warnings ? "look" : "note"}>
                {warnings ? (
                  <CircleAlert size={18} strokeWidth={1.75} aria-hidden="true" />
                ) : (
                  <Info size={18} strokeWidth={1.75} aria-hidden="true" />
                )}
                <span>
                  {warnings
                    ? warnings === 1
                      ? t("Ein Punkt sollte vor dem Drucken geprüft werden.")
                      : t("{count} Punkte sollten vor dem Drucken geprüft werden.", { count: warnings })
                    : t("Hinweise zum Druck:")}{" "}
                  {t("Sie können das PDF trotzdem erstellen.")}
                </span>
              </p>
              <Issues issues={shownIssues} name={pageName} />
            </>
          )}
        </div>
      )}
      <div className={styles.exportMore} inert={Boolean(run)}>
        <details className="cms-details">
          <summary>{t("Genauer einstellen")}</summary>
          <div className={styles.fine}>
            <div className={styles.fineRow}>
              <span>{t("Dateiformat")}</span>
              <div className={styles.segmented} role="radiogroup" aria-label={t("Dateiformat")}>
                {(["png", "jpeg", "webp", "pdf"] as const).map(entry => (
                  <button
                    key={entry}
                    type="button"
                    role="radio"
                    aria-checked={mode === entry}
                    data-export-format={entry}
                    onClick={() => setMode(entry)}
                  >
                    {entry === "jpeg" ? "JPG" : entry === "webp" ? "WebP" : entry.toUpperCase()}
                    {entry === recommended && <span className={styles.recommended}>{t("empfohlen")}</span>}
                  </button>
                ))}
              </div>
              <p className={styles.hint}>
                {mode === "png"
                  ? t("PNG: verlustfrei und gestochen scharf – ideal für Social Media mit Text und Grafiken.")
                  : mode === "jpeg"
                    ? t("JPG: kleinere Datei, gut für Fotos, WhatsApp und E-Mail. Funktioniert überall.")
                    : mode === "webp"
                      ? t(
                          "WebP: sehr klein bei guter Qualität – ideal für Websites. Manche Mailprogramme und ältere Programme zeigen es nicht.",
                        )
                      : t(
                          "PDF: echte Schriften und Vektorgrafik – zum Drucken, für Präsentationen und LinkedIn-Dokumente.",
                        )}
              </p>
            </div>
            {mode !== "pdf" && (
              <div className={styles.fineRow}>
                <span>{t("Größe")}</span>
                <div className={styles.segmented} role="radiogroup" aria-label={t("Größe")}>
                  {(digital ? DIGITAL_SCALES : PRINT_SCALES).map(entry => (
                    <button
                      key={entry}
                      type="button"
                      role="radio"
                      aria-checked={scale === entry}
                      data-export-scale={entry}
                      onClick={() => setScale(entry)}
                    >
                      {entry === "0.5x"
                        ? t("Halb")
                        : entry === "1x"
                          ? t("Original")
                          : entry === "2x"
                            ? t("Doppelt")
                            : entry === "3x"
                              ? t("Dreifach")
                              : `${entry} dpi`}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {(mode === "jpeg" || mode === "webp") && (
              <Toggle
                checked={small}
                onChange={setSmall}
                label={t("Kleinere Datei")}
                hint={t("Etwas stärker komprimiert – kaum sichtbar, lädt schneller.")}
              />
            )}
            {mode === "pdf" && grid && (
              <Toggle
                checked={nUp}
                onChange={setNUp}
                label={t("{count} Stück auf einem A4-Bogen", { count: grid.columns * grid.rows })}
                hint={t("Spart Papier; die Exemplare werden danach ausgeschnitten.")}
              />
            )}
            {mode === "pdf" && (
              <Toggle
                checked={cropMarks}
                onChange={setCropMarks}
                disabled={Boolean(grid && nUp)}
                label={t("Schnittmarken und 3 mm Beschnitt")}
                hint={t("Nur für eine Druckerei. Für den eigenen Drucker ausgeschaltet lassen.")}
              />
            )}
          </div>
        </details>
        {mode === "pdf" && printing}
        {preset && tips.length > 0 && (
          <details className="cms-details">
            <summary>{t("Tipps für {name}", { name: t(preset.name) })}</summary>
            <ul className={styles.steps}>
              {tips.map(tip => (
                <li key={tip}>{t(tip)}</li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </ExportSheet>
  );
}
